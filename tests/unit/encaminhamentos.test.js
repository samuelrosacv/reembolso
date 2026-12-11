import { describe, expect, it } from "vitest";
import {
  rotuloSituacao,
  situacaoEncaminhamento,
} from "@/lib/dominio/encaminhamentos";

const agora = new Date("2026-03-10T15:00:00Z"); // 10/03 12:00 em SP

describe("situacaoEncaminhamento (RF15)", () => {
  it.each([
    ["2026-03-09", { tipo: "vencido" }, "Vencido"],
    ["2026-03-10", { tipo: "vence-em-breve", dias: 0 }, "Vence hoje"],
    ["2026-03-11", { tipo: "vence-em-breve", dias: 1 }, "Vence amanhã"],
    ["2026-03-25", { tipo: "vence-em-breve", dias: 15 }, "Vence em 15 dias"],
    ["2026-03-26", { tipo: "valido" }, "Válido"],
  ])("validade %s", (validoAte, situacao, rotulo) => {
    expect(situacaoEncaminhamento(validoAte, agora)).toEqual(situacao);
    expect(rotuloSituacao(situacao)).toBe(rotulo);
  });
});
