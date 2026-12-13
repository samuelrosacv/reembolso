import { describe, expect, it } from "vitest";
import {
  ROTULOS_STATUS,
  TRANSICOES,
  acoesPossiveis,
  aplicarTransicao,
  dadosEditaveis,
  desfazer,
  pendenciasDaAcao,
  documentosExigidos,
  podeExcluir,
  statusInicial,
  verificarTransicao,
} from "@/lib/dominio/status";

describe("statusInicial (RF17)", () => {
  const agora = new Date("2026-03-10T15:00:00Z");
  it("sessão amanhã fica Agendada (CA04)", () => {
    expect(statusInicial(new Date("2026-03-11T13:00:00Z"), agora)).toBe(
      "agendado",
    );
  });
  it("sessão ontem fica Aguardando pagamento (CA05)", () => {
    expect(statusInicial(new Date("2026-03-09T13:00:00Z"), agora)).toBe(
      "aguardando_pagamento",
    );
  });
});

describe("dadosEditaveis (RF23)", () => {
  it.each([
    ["agendado", true],
    ["pronto_para_solicitar", true],
    ["aguardando_reembolso", false],
    ["reembolsado", false],
    ["negado", false],
    ["cancelado", false],
  ])("%s → %s", (status, esperado) => {
    expect(dadosEditaveis(status)).toBe(esperado);
  });
});

describe("podeExcluir", () => {
  it("só antes das etapas financeiras ou se cancelado", () => {
    expect(podeExcluir("agendado")).toBe(true);
    expect(podeExcluir("cancelado")).toBe(true);
    expect(podeExcluir("aguardando_recibo")).toBe(false);
  });
});

describe("documentosExigidos (RF22)", () => {
  it.each([
    ["agendado", []],
    ["aguardando_pagamento", []],
    ["aguardando_recibo", ["comprovante_pagamento"]],
    ["pronto_para_solicitar", ["comprovante_pagamento", "recibo"]],
    ["aguardando_reembolso", ["comprovante_pagamento", "recibo"]],
    ["reembolsado", ["comprovante_pagamento", "recibo"]],
    ["negado", ["comprovante_pagamento", "recibo"]],
    ["cancelado", []],
  ])("%s", (status, esperado) => {
    expect(documentosExigidos(status)).toEqual(esperado);
  });
});

// ---------------------------------------------------------------------------
// Fase 4: máquina de estados (T045). Plano, seções 5.1 e 5.2.
// ---------------------------------------------------------------------------

const AGORA = new Date("2026-03-10T15:00:00Z");

/** Atendimento mínimo, como a DAL e a tela o entregam. */
const atendimento = (extra = {}) => ({
  status: "aguardando_pagamento",
  sessaoEm: new Date("2026-03-09T13:00:00Z"),
  valorPagoCentavos: 30000,
  pagoEm: null,
  protocolo: null,
  solicitadoEm: null,
  creditadoEm: null,
  valorReembolsadoCentavos: null,
  motivoNegativa: null,
  desfazer: null,
  documentos: [],
  ...extra,
});

const comprovante = { tipo: "comprovante_pagamento" };
const recibo = { tipo: "recibo" };

const verificar = (a, acao, dados = {}) =>
  verificarTransicao(a, acao, dados, AGORA);

/** Aplica uma transição e devolve o atendimento resultante. */
const aplicar = (a, acao, dados = {}) => ({
  ...a,
  ...aplicarTransicao(a, acao, dados, AGORA),
});

describe("TRANSICOES (RF25)", () => {
  it("só o status de origem permite cada ação", () => {
    expect(acoesPossiveis("agendado")).toEqual(["realizar", "cancelar"]);
    expect(acoesPossiveis("aguardando_pagamento")).toEqual(["pagar"]);
    expect(acoesPossiveis("aguardando_recibo")).toEqual(["receberRecibo"]);
    expect(acoesPossiveis("pronto_para_solicitar")).toEqual(["solicitar"]);
    expect(acoesPossiveis("aguardando_reembolso")).toEqual([
      "creditar",
      "negar",
    ]);
    expect(acoesPossiveis("negado")).toEqual(["reenviar"]);
    expect(acoesPossiveis("reembolsado")).toEqual([]);
    expect(acoesPossiveis("cancelado")).toEqual([]);
  });

  it("todo destino é um status conhecido", () => {
    for (const t of Object.values(TRANSICOES)) {
      expect(ROTULOS_STATUS[t.para]).toBeDefined();
      expect(t.rotulo).toBeTruthy();
    }
  });

  it.each([
    ["agendado", "creditar"],
    ["aguardando_pagamento", "solicitar"],
    ["reembolsado", "negar"],
    ["cancelado", "realizar"],
    ["negado", "creditar"],
  ])("%s não aceita %s", (status, acao) => {
    const r = verificar(atendimento({ status }), acao);
    expect(r.ok).toBe(false);
    expect(r.faltando[0]).toMatch(/não é possível/i);
  });

  it("ação desconhecida é inválida", () => {
    expect(verificar(atendimento(), "teletransportar").ok).toBe(false);
  });

  it("aplicar uma transição inválida lança erro", () => {
    expect(() =>
      aplicarTransicao(atendimento({ status: "agendado" }), "creditar", {}),
    ).toThrow();
  });
});

describe("realizar e cancelar", () => {
  it("realizar exige sessão no passado", () => {
    const futura = atendimento({
      status: "agendado",
      sessaoEm: new Date("2026-03-11T13:00:00Z"),
    });
    expect(verificar(futura, "realizar")).toMatchObject({
      ok: false,
      faltando: ["a sessão ainda não aconteceu"],
    });
    const passada = atendimento({ status: "agendado" });
    expect(aplicar(passada, "realizar").status).toBe("aguardando_pagamento");
  });

  it("cancelar só a partir de Agendado (RF29)", () => {
    const a = atendimento({
      status: "agendado",
      sessaoEm: new Date("2026-03-11T13:00:00Z"),
    });
    expect(aplicar(a, "cancelar").status).toBe("cancelado");
    expect(verificar(atendimento(), "cancelar").ok).toBe(false);
  });
});

describe("pagar", () => {
  it("bloqueia sem comprovante e mostra o que falta (CA06)", () => {
    const r = verificar(atendimento(), "pagar", { pagoEm: "2026-03-09" });
    expect(r).toMatchObject({
      ok: false,
      faltando: ["falta o comprovante de pagamento"],
    });
  });

  it("exige a data do pagamento, que não pode estar no futuro", () => {
    const a = atendimento({ documentos: [comprovante] });
    expect(verificar(a, "pagar", {})).toMatchObject({
      ok: false,
      faltando: ["falta a data do pagamento"],
      erros: { pagoEm: "falta a data do pagamento" },
    });
    expect(verificar(a, "pagar", { pagoEm: "2026-03-11" }).ok).toBe(false);
  });

  it("lista tudo o que falta de uma vez", () => {
    expect(verificar(atendimento(), "pagar", {}).faltando).toEqual([
      "falta a data do pagamento",
      "falta o comprovante de pagamento",
    ]);
  });

  it("avança para Aguardando recibo e grava a data", () => {
    const a = aplicar(atendimento({ documentos: [comprovante] }), "pagar", {
      pagoEm: "2026-03-09",
    });
    expect(a).toMatchObject({
      status: "aguardando_recibo",
      pagoEm: "2026-03-09",
    });
  });
});

describe("receberRecibo", () => {
  const base = atendimento({
    status: "aguardando_recibo",
    pagoEm: "2026-03-09",
    documentos: [comprovante],
  });

  it("exige o recibo", () => {
    expect(verificar(base, "receberRecibo")).toMatchObject({
      ok: false,
      faltando: ["falta o recibo / NF"],
    });
  });

  it("não exige encaminhamento (CA07)", () => {
    const a = aplicar(
      { ...base, encaminhamentoId: null, documentos: [comprovante, recibo] },
      "receberRecibo",
    );
    expect(a.status).toBe("pronto_para_solicitar");
  });
});

describe("solicitar (RF26)", () => {
  const base = atendimento({
    status: "pronto_para_solicitar",
    pagoEm: "2026-03-09",
    documentos: [comprovante, recibo],
  });

  it("bloqueia sem protocolo (CA10)", () => {
    const r = verificar(base, "solicitar", {
      protocolo: "  ",
      solicitadoEm: "2026-03-10",
    });
    expect(r).toMatchObject({
      ok: false,
      faltando: ["falta o número do protocolo"],
      erros: { protocolo: "falta o número do protocolo" },
    });
  });

  it("exige a data da solicitação", () => {
    expect(verificar(base, "solicitar", { protocolo: "123" }).faltando).toEqual(
      ["falta a data da solicitação"],
    );
  });

  it("grava protocolo (sem espaços nas pontas) e data", () => {
    const a = aplicar(base, "solicitar", {
      protocolo: " 123 ",
      solicitadoEm: "2026-03-10",
    });
    expect(a).toMatchObject({
      status: "aguardando_reembolso",
      protocolo: "123",
      solicitadoEm: "2026-03-10",
    });
  });
});

describe("creditar (RF27)", () => {
  const base = atendimento({
    status: "aguardando_reembolso",
    pagoEm: "2026-03-09",
    protocolo: "123",
    solicitadoEm: "2026-03-10",
    documentos: [comprovante, recibo],
  });
  const dados = (valor) => ({
    creditadoEm: "2026-03-10",
    valorReembolsadoCentavos: valor,
  });

  it("aceita valor entre 1 centavo e o valor pago", () => {
    expect(verificar(base, "creditar", dados(1)).ok).toBe(true);
    expect(verificar(base, "creditar", dados(30000)).ok).toBe(true);
  });

  it("recusa valor acima do pago (CA13)", () => {
    const r = verificar(base, "creditar", dados(35000));
    expect(r.ok).toBe(false);
    expect(r.erros.valorReembolsadoCentavos).toMatch(/R\$\s300,00/);
  });

  it.each([0, -100, null, 1.5])("recusa o valor %s", (valor) => {
    expect(verificar(base, "creditar", dados(valor)).ok).toBe(false);
  });

  it("exige a data do crédito", () => {
    const r = verificar(base, "creditar", { valorReembolsadoCentavos: 18000 });
    expect(r.faltando).toEqual(["falta a data do crédito"]);
  });

  it("grava data e valor", () => {
    expect(aplicar(base, "creditar", dados(18000))).toMatchObject({
      status: "reembolsado",
      creditadoEm: "2026-03-10",
      valorReembolsadoCentavos: 18000,
    });
  });
});

describe("negar e reenviar (RF28)", () => {
  const solicitado = atendimento({
    status: "aguardando_reembolso",
    pagoEm: "2026-03-09",
    protocolo: "123",
    solicitadoEm: "2026-03-10",
    documentos: [comprovante, recibo],
  });

  it("negar aceita motivo opcional", () => {
    expect(aplicar(solicitado, "negar").motivoNegativa).toBeNull();
    expect(
      aplicar(solicitado, "negar", { motivoNegativa: " Sem pedido médico " }),
    ).toMatchObject({ status: "negado", motivoNegativa: "Sem pedido médico" });
  });

  it("reenviar volta a Pronto para solicitar, sem protocolo (CA14)", () => {
    const negado = aplicar(solicitado, "negar", { motivoNegativa: "X" });
    expect(aplicar(negado, "reenviar")).toMatchObject({
      status: "pronto_para_solicitar",
      protocolo: null,
      solicitadoEm: null,
      motivoNegativa: null,
      pagoEm: "2026-03-09",
    });
  });
});

describe("desfazer (RF30)", () => {
  const pronto = atendimento({
    status: "pronto_para_solicitar",
    pagoEm: "2026-03-09",
    documentos: [comprovante, recibo],
  });

  it("sem instantâneo não há o que desfazer", () => {
    expect(desfazer(atendimento())).toBeNull();
  });

  it("cada transição guarda o status e as colunas anteriores", () => {
    const a = aplicar(pronto, "solicitar", {
      protocolo: "123",
      solicitadoEm: "2026-03-10",
    });
    expect(a.desfazer).toEqual({
      acao: "solicitar",
      status: "pronto_para_solicitar",
      colunas: { protocolo: null, solicitadoEm: null },
    });
  });

  it("o instantâneo é JSON puro (vai para jsonb)", () => {
    const a = aplicar(pronto, "solicitar", {
      protocolo: "123",
      solicitadoEm: "2026-03-10",
    });
    expect(JSON.parse(JSON.stringify(a.desfazer))).toEqual(a.desfazer);
  });

  it("desfazer creditar volta a Aguardando reembolso sem crédito (CA16)", () => {
    const solicitado = aplicar(pronto, "solicitar", {
      protocolo: "123",
      solicitadoEm: "2026-03-10",
    });
    const reembolsado = aplicar(solicitado, "creditar", {
      creditadoEm: "2026-03-10",
      valorReembolsadoCentavos: 18000,
    });
    const desfeito = { ...reembolsado, ...desfazer(reembolsado) };
    expect(desfeito).toMatchObject({
      status: "aguardando_reembolso",
      creditadoEm: null,
      valorReembolsadoCentavos: null,
      protocolo: "123",
      desfazer: null,
    });
  });

  it("desfazer reenviar devolve Negado com o protocolo antigo", () => {
    const negado = atendimento({
      status: "negado",
      pagoEm: "2026-03-09",
      protocolo: "123",
      solicitadoEm: "2026-03-10",
      motivoNegativa: "Falta laudo",
      documentos: [comprovante, recibo],
    });
    const reenviado = aplicar(negado, "reenviar");
    expect(reenviado.desfazer.colunas).toEqual({
      protocolo: "123",
      solicitadoEm: "2026-03-10",
      motivoNegativa: "Falta laudo",
    });
    expect({ ...reenviado, ...desfazer(reenviado) }).toMatchObject({
      status: "negado",
      protocolo: "123",
      solicitadoEm: "2026-03-10",
      motivoNegativa: "Falta laudo",
      desfazer: null,
    });
  });

  it("transições sem campos guardam só o status", () => {
    const a = aplicar(atendimento({ status: "agendado" }), "realizar");
    expect(a.desfazer).toEqual({
      acao: "realizar",
      status: "agendado",
      colunas: {},
    });
    expect(desfazer(a)).toEqual({ status: "agendado", desfazer: null });
  });

  it("só a última transição pode ser desfeita", () => {
    const pago = aplicar(atendimento({ documentos: [comprovante] }), "pagar", {
      pagoEm: "2026-03-09",
    });
    const comRecibo = aplicar(
      { ...pago, documentos: [comprovante, recibo] },
      "receberRecibo",
    );
    const desfeito = { ...comRecibo, ...desfazer(comRecibo) };
    expect(desfeito.status).toBe("aguardando_recibo");
    expect(desfeito.pagoEm).toBe("2026-03-09");
    expect(desfazer(desfeito)).toBeNull();
  });
});

describe("pendenciasDaAcao (RF25)", () => {
  it("lista só o que não é campo do formulário", () => {
    expect(pendenciasDaAcao(atendimento(), "pagar", AGORA)).toEqual([
      "falta o comprovante de pagamento",
    ]);
    expect(
      pendenciasDaAcao(
        atendimento({ status: "pronto_para_solicitar" }),
        "solicitar",
        AGORA,
      ),
    ).toEqual([]);
  });
});
