import { describe, expect, it } from "vitest";
import {
  dadosEditaveis,
  documentosExigidos,
  podeExcluir,
  statusInicial,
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
