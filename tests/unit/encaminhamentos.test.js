import { describe, expect, it } from "vitest";
import {
  rotuloSituacao,
  situacaoEncaminhamento,
  sugerirEncaminhamentos,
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

describe("sugerirEncaminhamentos (RF14, CA08, CA21)", () => {
  const e = (id, extra) => ({
    id,
    pacienteId: "ana",
    especialidade: "Psicologia",
    emitidoEm: "2026-01-01",
    validoAte: "2026-06-30",
    ...extra,
  });
  const lista = [
    e("valido"),
    e("vencido", { validoAte: "2026-03-01" }),
    e("acentos", { especialidade: "  PSICOLOGÍA ", validoAte: "2026-12-31" }),
    e("outra-especialidade", { especialidade: "Fisioterapia" }),
    e("emitido-depois", { emitidoEm: "2026-04-01" }),
    e("de-outro-paciente", { pacienteId: "bia" }),
  ];

  it("sugere só os da mesma especialidade, válidos na data, do mesmo paciente", () => {
    const r = sugerirEncaminhamentos(lista, {
      pacienteId: "ana",
      especialidade: "psicologia",
      dataSessao: "2026-03-10",
    });
    expect(r.sugeridos.map((x) => x.id)).toEqual(["acentos", "valido"]);
    expect(r.outros.map((x) => x.id).sort()).toEqual(
      ["emitido-depois", "outra-especialidade", "vencido"].sort(),
    );
  });

  it("encaminhamento vencido em 01/03 não é sugerido para sessão de 10/03 (CA08)", () => {
    const r = sugerirEncaminhamentos([e("v", { validoAte: "2026-03-01" })], {
      pacienteId: "ana",
      especialidade: "Psicologia",
      dataSessao: "2026-03-10",
    });
    expect(r.sugeridos).toEqual([]);
    expect(r.outros.map((x) => x.id)).toEqual(["v"]);
  });

  it("nunca mostra encaminhamentos de outro paciente (CA21)", () => {
    const r = sugerirEncaminhamentos(lista, {
      pacienteId: "bia",
      especialidade: "Psicologia",
      dataSessao: "2026-03-10",
    });
    expect([...r.sugeridos, ...r.outros].map((x) => x.id)).toEqual([
      "de-outro-paciente",
    ]);
  });
});
