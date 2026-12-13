import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { atendimentos } from "@/lib/db/schema";
import {
  desfazerUltimaMudanca,
  obterAtendimento,
  sugerirValorReembolsado,
  transicionarAtendimento,
  transicionarEmLote,
} from "@/lib/dal/atendimentos";
import { anexarDocumento } from "@/lib/dal/documentos";
import { criarProfissional } from "@/lib/dal/profissionais";
import { arquivoPdf } from "../support/arquivos";
import { cenarioBase, novoAtendimento } from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let c;
beforeEach(async () => {
  c = await cenarioBase();
});

const anexar = (tipo, ...atendimentoIds) =>
  anexarDocumento({ tipo, atendimentoIds, arquivo: arquivoPdf(`${tipo}.pdf`) });

const ler = async (id) => {
  const [linha] = await db
    .select()
    .from(atendimentos)
    .where(eq(atendimentos.id, id));
  return linha;
};

const HOJE = new Date().toISOString().slice(0, 10);

/** Atendimento Pronto para solicitar, com comprovante e recibo. */
async function prontoParaSolicitar(extra = {}) {
  const { id } = await novoAtendimento(c, extra);
  await anexar("comprovante_pagamento", id);
  await anexar("recibo", id);
  expect(
    await transicionarAtendimento(id, "pagar", { pagoEm: "2026-01-05" }),
  ).toEqual({ ok: true });
  expect(await transicionarAtendimento(id, "receberRecibo")).toEqual({
    ok: true,
  });
  return id;
}

async function aguardandoReembolso(extra = {}) {
  const id = await prontoParaSolicitar(extra);
  await transicionarAtendimento(id, "solicitar", {
    protocolo: "P-1",
    solicitadoEm: "2026-01-10",
  });
  return id;
}

describe("transição individual (RF25, RF26)", () => {
  it("bloqueia sem comprovante e não grava nada (CA06)", async () => {
    const { id } = await novoAtendimento(c);
    const r = await transicionarAtendimento(id, "pagar", {
      pagoEm: "2026-01-05",
    });
    expect(r).toMatchObject({
      ok: false,
      faltando: ["falta o comprovante de pagamento"],
    });
    expect(await ler(id)).toMatchObject({
      status: "aguardando_pagamento",
      pagoEm: null,
      desfazer: null,
    });
  });

  it("grava as colunas e o instantâneo de desfazer", async () => {
    const id = await prontoParaSolicitar();
    await transicionarAtendimento(id, "solicitar", {
      protocolo: "123",
      solicitadoEm: "2026-01-10",
    });
    expect(await ler(id)).toMatchObject({
      status: "aguardando_reembolso",
      protocolo: "123",
      solicitadoEm: "2026-01-10",
      desfazer: {
        acao: "solicitar",
        status: "pronto_para_solicitar",
        colunas: { protocolo: null, solicitadoEm: null },
      },
    });
  });

  it("recusa valor reembolsado acima do pago (CA13)", async () => {
    const id = await aguardandoReembolso();
    const r = await transicionarAtendimento(id, "creditar", {
      creditadoEm: "2026-01-20",
      valorReembolsadoCentavos: 35000,
    });
    expect(r.ok).toBe(false);
    expect(r.erros.valorReembolsadoCentavos).toBeTruthy();
    expect((await ler(id)).status).toBe("aguardando_reembolso");
  });

  it("devolve null para atendimento inexistente ou de outro usuário", async () => {
    const { id } = await novoAtendimento(c);
    await anexar("comprovante_pagamento", id);
    entrarComo(c.bruno);
    expect(
      await transicionarAtendimento(id, "pagar", { pagoEm: "2026-01-05" }),
    ).toBeNull();
    expect(await transicionarAtendimento("nao-e-uuid", "pagar")).toBeNull();
    entrarComo(c.ana);
    expect((await ler(id)).status).toBe("aguardando_pagamento");
  });
});

describe("desfazer (RF30)", () => {
  it("restaura o estado anterior e zera o instantâneo (CA16)", async () => {
    const id = await aguardandoReembolso();
    await transicionarAtendimento(id, "creditar", {
      creditadoEm: "2026-01-20",
      valorReembolsadoCentavos: 18000,
    });
    expect(await desfazerUltimaMudanca(id)).toBe(true);
    expect(await ler(id)).toMatchObject({
      status: "aguardando_reembolso",
      protocolo: "P-1",
      creditadoEm: null,
      valorReembolsadoCentavos: null,
      desfazer: null,
    });
  });

  it("não desfaz duas vezes", async () => {
    const id = await aguardandoReembolso();
    expect(await desfazerUltimaMudanca(id)).toBe(true);
    expect(await desfazerUltimaMudanca(id)).toBe(false);
    expect((await ler(id)).status).toBe("pronto_para_solicitar");
  });

  it("reenviar e desfazer devolve o protocolo antigo", async () => {
    const id = await aguardandoReembolso();
    await transicionarAtendimento(id, "negar", { motivoNegativa: "Sem laudo" });
    await transicionarAtendimento(id, "reenviar");
    expect(await ler(id)).toMatchObject({
      status: "pronto_para_solicitar",
      protocolo: null,
    });
    await desfazerUltimaMudanca(id);
    expect(await ler(id)).toMatchObject({
      status: "negado",
      protocolo: "P-1",
      motivoNegativa: "Sem laudo",
    });
  });

  it("editar as observações não apaga o instantâneo", async () => {
    const id = await aguardandoReembolso();
    await db
      .update(atendimentos)
      .set({ observacoes: "nova" })
      .where(eq(atendimentos.id, id));
    expect(await desfazerUltimaMudanca(id)).toBe(true);
  });

  it("não desfaz atendimento de outro usuário", async () => {
    const id = await aguardandoReembolso();
    entrarComo(c.bruno);
    expect(await desfazerUltimaMudanca(id)).toBeNull();
    entrarComo(c.ana);
    expect((await ler(id)).status).toBe("aguardando_reembolso");
  });
});

describe("lote (RF31)", () => {
  it("4 atendimentos com o mesmo protocolo (CA11)", async () => {
    const ids = [];
    for (let i = 0; i < 4; i++) ids.push(await prontoParaSolicitar());
    const r = await transicionarEmLote(ids, "solicitar", {
      protocolo: "123",
      solicitadoEm: "2026-01-10",
    });
    expect(r.avancados.toSorted()).toEqual(ids.toSorted());
    expect(r.pulados).toEqual([]);
    for (const id of ids) {
      expect(await ler(id)).toMatchObject({
        status: "aguardando_reembolso",
        protocolo: "123",
      });
    }
  });

  it("lote misto: os válidos avançam e os outros voltam com o motivo", async () => {
    const comComprovante = (await novoAtendimento(c)).id;
    await anexar("comprovante_pagamento", comComprovante);
    const semComprovante = (await novoAtendimento(c)).id;

    const r = await transicionarEmLote(
      [comComprovante, semComprovante],
      "pagar",
      { pagoEm: "2026-01-05" },
    );
    expect(r.avancados).toEqual([comComprovante]);
    expect(r.pulados).toEqual([
      { id: semComprovante, motivo: "falta o comprovante de pagamento" },
    ]);
    expect((await ler(comComprovante)).status).toBe("aguardando_recibo");
    expect((await ler(semComprovante)).status).toBe("aguardando_pagamento");
  });

  it("só aceita atendimentos no mesmo status", async () => {
    const a = (await novoAtendimento(c)).id;
    const b = await prontoParaSolicitar();
    await expect(
      transicionarEmLote([a, b], "solicitar", {
        protocolo: "1",
        solicitadoEm: "2026-01-10",
      }),
    ).rejects.toThrow(/mesmo status/);
    expect((await ler(b)).status).toBe("pronto_para_solicitar");
  });

  it("ignora atendimentos de outro usuário", async () => {
    const id = await prontoParaSolicitar();
    entrarComo(c.bruno);
    await expect(
      transicionarEmLote([id], "solicitar", {
        protocolo: "1",
        solicitadoEm: "2026-01-10",
      }),
    ).rejects.toThrow(/não encontrado/i);
    entrarComo(c.ana);
    expect((await ler(id)).status).toBe("pronto_para_solicitar");
  });
});

describe("valor reembolsado sugerido (RF27)", () => {
  it("sem histórico, sugere o valor pago", async () => {
    const id = await aguardandoReembolso();
    expect(await sugerirValorReembolsado(id)).toBe(30000);
  });

  it("sugere o último reembolso do mesmo profissional", async () => {
    const primeiro = await aguardandoReembolso();
    await transicionarAtendimento(primeiro, "creditar", {
      creditadoEm: "2026-01-20",
      valorReembolsadoCentavos: 15000,
    });
    const segundo = await aguardandoReembolso();
    await transicionarAtendimento(segundo, "creditar", {
      creditadoEm: "2026-02-20",
      valorReembolsadoCentavos: 18000,
    });

    const outro = await criarProfissional({
      nome: "Dr. Otto",
      especialidade: "Ortopedia",
      conselho: null,
      registro: null,
      telefone: null,
      valorPadraoCentavos: null,
      ativo: true,
    });
    const doOutro = await aguardandoReembolso({ profissionalId: outro.id });
    await transicionarAtendimento(doOutro, "creditar", {
      creditadoEm: "2026-03-20",
      valorReembolsadoCentavos: 1000,
    });

    const atual = await aguardandoReembolso();
    expect(await sugerirValorReembolsado(atual)).toBe(18000);
  });

  it("nunca sugere mais que o valor pago", async () => {
    const caro = await aguardandoReembolso({ valorPagoCentavos: 50000 });
    await transicionarAtendimento(caro, "creditar", {
      creditadoEm: HOJE,
      valorReembolsadoCentavos: 40000,
    });
    const barato = await aguardandoReembolso({ valorPagoCentavos: 20000 });
    expect(await sugerirValorReembolsado(barato)).toBe(20000);
  });
});

describe("reembolso parcial no detalhe (CA12)", () => {
  it("mostra diferença e percentual", async () => {
    const id = await aguardandoReembolso();
    await transicionarAtendimento(id, "creditar", {
      creditadoEm: "2026-01-20",
      valorReembolsadoCentavos: 18000,
    });
    expect((await obterAtendimento(id)).reembolso).toEqual({
      diferencaCentavos: 12000,
      percentual: 60,
    });
  });

  it("sem crédito, não há resumo", async () => {
    const id = await aguardandoReembolso();
    expect((await obterAtendimento(id)).reembolso).toBeNull();
  });
});
