import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { atendimentos } from "@/lib/db/schema";
import { obterPainel } from "@/lib/dal/painel";
import { criarDependente } from "@/lib/dal/pacientes";
import {
  cenarioBase,
  novoAtendimento,
  novoEncaminhamento,
} from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

// "Hoje" fixo: 15/06/2026, meio do dia em São Paulo.
const AGORA = new Date("2026-06-15T15:00:00Z");

let c;
beforeEach(async () => {
  c = await cenarioBase();
});

/** Cria um atendimento e põe direto no status e nas colunas dadas. */
async function emStatus(status, colunas = {}, extra = {}) {
  const { id } = await novoAtendimento(c, extra);
  await db
    .update(atendimentos)
    .set({ status, ...colunas })
    .where(eq(atendimentos.id, id));
  return id;
}

describe("grupos de pendência (RF32)", () => {
  it("quantidade e valor pago por grupo, sempre os 4 grupos", async () => {
    await emStatus("aguardando_pagamento", {}, { valorPagoCentavos: 10000 });
    await emStatus("aguardando_pagamento", {}, { valorPagoCentavos: 15000 });
    await emStatus("pronto_para_solicitar", {}, { valorPagoCentavos: 20000 });
    await emStatus("reembolsado", {
      creditadoEm: "2026-06-01",
      valorReembolsadoCentavos: 100,
    });
    await emStatus("agendado");

    const { grupos } = await obterPainel({ agora: AGORA });
    expect(grupos).toEqual([
      {
        status: "aguardando_pagamento",
        quantidade: 2,
        valorCentavos: 25000,
      },
      { status: "aguardando_recibo", quantidade: 0, valorCentavos: 0 },
      {
        status: "pronto_para_solicitar",
        quantidade: 1,
        valorCentavos: 20000,
      },
      { status: "aguardando_reembolso", quantidade: 0, valorCentavos: 0 },
    ]);
  });
});

describe("protocolos em aberto (RF33)", () => {
  it("mostra protocolo e dias, do mais antigo para o mais recente (CA15)", async () => {
    const recente = await emStatus("aguardando_reembolso", {
      protocolo: "B",
      solicitadoEm: "2026-06-10",
    });
    const antigo = await emStatus("aguardando_reembolso", {
      protocolo: "A",
      solicitadoEm: "2026-05-26",
    });

    const { protocolos } = await obterPainel({ agora: AGORA });
    expect(protocolos).toEqual([
      expect.objectContaining({
        id: antigo,
        protocolo: "A",
        solicitadoEm: "2026-05-26",
        dias: 20,
        pacienteNome: "Ana",
        profissionalNome: "Dra. Paula",
        valorPagoCentavos: 30000,
      }),
      expect.objectContaining({ id: recente, protocolo: "B", dias: 5 }),
    ]);
  });
});

describe("totais (RF34)", () => {
  it("a receber é o valor pago do que aguarda reembolso", async () => {
    await emStatus("aguardando_reembolso", {
      protocolo: "1",
      solicitadoEm: "2026-06-01",
    });
    await emStatus(
      "aguardando_reembolso",
      { protocolo: "2", solicitadoEm: "2026-06-01" },
      { valorPagoCentavos: 12345 },
    );
    expect((await obterPainel({ agora: AGORA })).aReceberCentavos).toBe(42345);
  });

  it("reembolsado no mês e no ano, pela data do crédito", async () => {
    const credito = (creditadoEm, valor) =>
      emStatus("reembolsado", { creditadoEm, valorReembolsadoCentavos: valor });
    await credito("2026-06-01", 1000); // mês e ano
    await credito("2026-06-15", 2000); // mês e ano
    await credito("2026-05-31", 4000); // só ano
    await credito("2025-12-31", 8000); // fora

    const painel = await obterPainel({ agora: AGORA });
    expect(painel.reembolsadoMesCentavos).toBe(3000);
    expect(painel.reembolsadoAnoCentavos).toBe(7000);
  });

  it("sem dados, tudo zero", async () => {
    expect(await obterPainel({ agora: AGORA })).toMatchObject({
      aReceberCentavos: 0,
      reembolsadoMesCentavos: 0,
      reembolsadoAnoCentavos: 0,
      protocolos: [],
      encaminhamentosAVencer: [],
    });
  });
});

describe("encaminhamentos a vencer (RF34)", () => {
  it("só os que vencem de hoje até daqui a 15 dias, o mais próximo primeiro", async () => {
    const filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
    const enc = (validoAte, extra) =>
      novoEncaminhamento(c, { emitidoEm: "2026-01-01", validoAte, ...extra });
    await enc("2026-06-14"); // vencido ontem
    const hoje = await enc("2026-06-15");
    const limite = await enc("2026-06-30", { pacienteId: filha.id });
    await enc("2026-07-01"); // 16 dias

    const { encaminhamentosAVencer } = await obterPainel({ agora: AGORA });
    expect(encaminhamentosAVencer).toEqual([
      expect.objectContaining({
        id: hoje.id,
        especialidade: "Psicologia",
        pacienteNome: "Ana",
        validoAte: "2026-06-15",
        dias: 0,
      }),
      expect.objectContaining({
        id: limite.id,
        pacienteNome: "Bia",
        dias: 15,
      }),
    ]);
  });
});

describe("isolamento (RNF01)", () => {
  it("Bruno não vê os números de Ana", async () => {
    await emStatus("aguardando_reembolso", {
      protocolo: "1",
      solicitadoEm: "2026-06-01",
    });
    await emStatus("reembolsado", {
      creditadoEm: "2026-06-01",
      valorReembolsadoCentavos: 100,
    });
    await novoEncaminhamento(c, { validoAte: "2026-06-20" });

    entrarComo(c.bruno);
    const painel = await obterPainel({ agora: AGORA });
    expect(painel.grupos.every((g) => g.quantidade === 0)).toBe(true);
    expect(painel).toMatchObject({
      protocolos: [],
      aReceberCentavos: 0,
      reembolsadoMesCentavos: 0,
      encaminhamentosAVencer: [],
    });
  });
});
