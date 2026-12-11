import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { atendimentos } from "@/lib/db/schema";
import {
  atualizarAtendimento,
  excluirAtendimento,
  listarAtendimentos,
  listarSessoesIrmas,
  obterAtendimento,
} from "@/lib/dal/atendimentos";
import { anexarDocumento } from "@/lib/dal/documentos";
import { excluirEncaminhamento } from "@/lib/dal/encaminhamentos";
import { criarDependente } from "@/lib/dal/pacientes";
import {
  atualizarProfissional,
  criarProfissional,
  excluirProfissional,
} from "@/lib/dal/profissionais";
import { esquemaAtendimento } from "@/lib/validacao/atendimentos";
import { arquivoPdf } from "../support/arquivos";
import {
  amanha,
  cenarioBase,
  novoAtendimento,
  novoEncaminhamento,
  ontem,
} from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let c;
beforeEach(async () => {
  c = await cenarioBase();
});

const dadosDe = (a) => ({
  pacienteId: a.pacienteId,
  profissionalId: a.profissionalId,
  encaminhamentoId: a.encaminhamentoId,
  sessaoEm: a.sessaoEm,
  valorPagoCentavos: a.valorPagoCentavos,
  observacoes: a.observacoes,
});

const mudarStatus = (id, status) =>
  db.update(atendimentos).set({ status }).where(eq(atendimentos.id, id));

describe("criar atendimento (RF17)", () => {
  it("sessão amanhã fica Agendada (CA04)", async () => {
    expect((await novoAtendimento(c, { sessaoEm: amanha() })).status).toBe(
      "agendado",
    );
  });

  it("sessão ontem fica Aguardando pagamento (CA05)", async () => {
    expect((await novoAtendimento(c, { sessaoEm: ontem() })).status).toBe(
      "aguardando_pagamento",
    );
  });

  it("guarda paciente, profissional, encaminhamento e valor", async () => {
    const enc = await novoEncaminhamento(c);
    const { id } = await novoAtendimento(c, {
      encaminhamentoId: enc.id,
      observacoes: "Primeira",
    });
    expect(await obterAtendimento(id)).toMatchObject({
      valorPagoCentavos: 30000,
      observacoes: "Primeira",
      paciente: { nome: "Ana" },
      profissional: { nome: "Dra. Paula", especialidade: "Psicologia" },
      encaminhamento: { id: enc.id, especialidade: "Psicologia" },
      documentos: [],
    });
  });

  it("não aceita profissional inativo (RF10)", async () => {
    await atualizarProfissional(c.psicologa.id, {
      ...c.psicologa,
      ativo: false,
    });
    await expect(novoAtendimento(c)).rejects.toThrow(
      "Escolha um profissional ativo.",
    );
  });

  it("encaminhamento precisa ser do mesmo paciente (RF19)", async () => {
    const filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
    const encDaFilha = await novoEncaminhamento(c, { pacienteId: filha.id });
    await expect(
      novoAtendimento(c, { encaminhamentoId: encDaFilha.id }),
    ).rejects.toThrow("Escolha um encaminhamento deste paciente.");
  });

  it("não aceita paciente ou profissional de outro usuário", async () => {
    entrarComo(c.bruno);
    await expect(novoAtendimento(c)).rejects.toThrow("Escolha o paciente.");
  });
});

describe("editar atendimento (RF23)", () => {
  it("até Pronto para solicitar, todos os dados mudam", async () => {
    const { id } = await novoAtendimento(c);
    const outra = await criarProfissional({ ...c.psicologa, nome: "Dr. Caio" });
    const a = await obterAtendimento(id);
    await atualizarAtendimento(id, {
      ...dadosDe(a),
      profissionalId: outra.id,
      valorPagoCentavos: 28000,
    });
    expect(await obterAtendimento(id)).toMatchObject({
      valorPagoCentavos: 28000,
      profissional: { nome: "Dr. Caio" },
    });
  });

  it("em Aguardando reembolso, só as observações mudam", async () => {
    const { id } = await novoAtendimento(c);
    await mudarStatus(id, "aguardando_reembolso");
    const a = await obterAtendimento(id);
    await atualizarAtendimento(id, {
      ...dadosDe(a),
      valorPagoCentavos: 1,
      observacoes: "Ligar",
    });
    expect(await obterAtendimento(id)).toMatchObject({
      valorPagoCentavos: 30000,
      observacoes: "Ligar",
    });
  });

  it("mantém um profissional que ficou inativo depois", async () => {
    const { id } = await novoAtendimento(c);
    await atualizarProfissional(c.psicologa.id, {
      ...c.psicologa,
      ativo: false,
    });
    const a = await obterAtendimento(id);
    await expect(
      atualizarAtendimento(id, { ...dadosDe(a), observacoes: "ok" }),
    ).resolves.toEqual({ id });
  });

  it("sessão já realizada não pode ir para o futuro", async () => {
    const { id } = await novoAtendimento(c);
    const a = await obterAtendimento(id);
    await expect(
      atualizarAtendimento(id, { ...dadosDe(a), sessaoEm: amanha() }),
    ).rejects.toThrow(/futuro/);
  });
});

describe("excluir atendimento", () => {
  it("exclui um agendado e apaga documentos que só ele usava", async () => {
    const { id } = await novoAtendimento(c, { sessaoEm: amanha() });
    await anexarDocumento({
      tipo: "recibo",
      atendimentoIds: [id],
      arquivo: arquivoPdf(),
    });
    expect(await excluirAtendimento(id)).toBe(true);
    expect(await obterAtendimento(id)).toBeNull();
  });

  it("não exclui depois do pagamento", async () => {
    const { id } = await novoAtendimento(c);
    await mudarStatus(id, "aguardando_recibo");
    await expect(excluirAtendimento(id)).rejects.toThrow(
      /Só é possível excluir/,
    );
  });
});

describe("bloqueios de exclusão com atendimentos", () => {
  it("profissional com atendimentos não pode ser excluído, só inativado (CA17)", async () => {
    await novoAtendimento(c);
    await expect(excluirProfissional(c.psicologa.id)).rejects.toThrow(
      /Você pode inativá-lo/,
    );
  });

  it("encaminhamento vinculado a sessões não pode ser excluído (CA09)", async () => {
    const enc = await novoEncaminhamento(c);
    for (let i = 0; i < 3; i++)
      await novoAtendimento(c, { encaminhamentoId: enc.id });
    await expect(excluirEncaminhamento(enc.id)).rejects.toThrow(
      /vinculado a atendimentos/,
    );
  });
});

describe("listas", () => {
  it("lista da sessão mais recente para a mais antiga", async () => {
    await novoAtendimento(c, { sessaoEm: new Date("2026-01-05T13:00:00Z") });
    await novoAtendimento(c, { sessaoEm: new Date("2026-02-05T13:00:00Z") });
    const lista = await listarAtendimentos();
    expect(lista.map((a) => a.sessaoEm.toISOString().slice(0, 10))).toEqual([
      "2026-02-05",
      "2026-01-05",
    ]);
    expect(lista[0]).toMatchObject({
      pacienteNome: "Ana",
      profissionalNome: "Dra. Paula",
    });
  });

  it("sessões irmãs: mesmo paciente e profissional, sem as canceladas", async () => {
    const base = await novoAtendimento(c);
    const irma = await novoAtendimento(c);
    const cancelada = await novoAtendimento(c);
    await mudarStatus(cancelada.id, "cancelado");
    const filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
    await novoAtendimento(c, { pacienteId: filha.id });

    expect((await listarSessoesIrmas(base.id)).map((a) => a.id)).toEqual([
      irma.id,
    ]);
  });
});

describe("isolamento (RNF01)", () => {
  it("Bruno não vê, não edita e não exclui os atendimentos de Ana", async () => {
    const { id } = await novoAtendimento(c, { sessaoEm: amanha() });
    const a = await obterAtendimento(id);
    entrarComo(c.bruno);
    expect(await listarAtendimentos()).toEqual([]);
    expect(await obterAtendimento(id)).toBeNull();
    expect(await atualizarAtendimento(id, dadosDe(a))).toBeNull();
    expect(await excluirAtendimento(id)).toBe(false);
    expect(await listarSessoesIrmas(id)).toEqual([]);
  });
});

describe("esquemaAtendimento", () => {
  it("converte data local de SP e valor em reais", () => {
    const r = esquemaAtendimento.parse({
      pacienteId: "11111111-1111-4111-8111-111111111111",
      profissionalId: "22222222-2222-4222-8222-222222222222",
      sessaoEm: "2026-03-10T14:30",
      valorPagoCentavos: "250,00",
      encaminhamentoId: "",
    });
    expect(r.sessaoEm.toISOString()).toBe("2026-03-10T17:30:00.000Z");
    expect(r).toMatchObject({
      valorPagoCentavos: 25000,
      encaminhamentoId: null,
      observacoes: null,
    });
  });
});
