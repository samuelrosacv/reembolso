import { describe, expect, it } from "vitest";
import {
  dataFutura,
  diasDecorridos,
  formatarData,
  formatarDataHora,
  formatarHora,
  hojeISO,
  instanteDeEntradaLocal,
  paraEntradaLocal,
  somarDias,
} from "@/lib/dominio/datas";

// São Paulo está em UTC-3 (sem horário de verão desde 2019).
const utc = (iso) => new Date(iso);

describe("hojeISO", () => {
  it("usa o dia de São Paulo, não o de UTC", () => {
    // 02:30 UTC de 11/12 ainda é 23:30 de 10/12 em São Paulo.
    expect(hojeISO(utc("2026-12-11T02:30:00Z"))).toBe("2026-12-10");
    expect(hojeISO(utc("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
  });
});

describe("dataFutura", () => {
  const agora = utc("2026-12-11T02:30:00Z"); // 10/12 23:30 em SP

  it("hoje em SP não é futuro", () => {
    expect(dataFutura("2026-12-10", agora)).toBe(false);
  });

  it("amanhã em SP é futuro, mesmo já sendo esse dia em UTC", () => {
    expect(dataFutura("2026-12-11", agora)).toBe(true);
  });

  it("ontem não é futuro", () => {
    expect(dataFutura("2026-12-09", agora)).toBe(false);
  });
});

describe("diasDecorridos", () => {
  it("conta dias de calendário em SP (CA15)", () => {
    const agora = utc("2026-12-11T15:00:00Z");
    expect(diasDecorridos("2026-11-21", agora)).toBe(20);
    expect(diasDecorridos("2026-12-11", agora)).toBe(0);
  });

  it("atravessa a virada do ano", () => {
    expect(diasDecorridos("2026-12-31", utc("2027-01-02T12:00:00Z"))).toBe(2);
  });
});

describe("formatação", () => {
  it("formata datas sem depender de fuso", () => {
    expect(formatarData("2026-03-05")).toBe("05/03/2026");
  });

  it("formata data e hora no fuso de SP", () => {
    const instante = utc("2026-03-10T17:30:00Z");
    expect(formatarDataHora(instante)).toBe("10/03/2026 14:30");
    expect(formatarHora(instante)).toBe("14:30");
  });
});

describe("entrada datetime-local", () => {
  it("interpreta o valor do campo como horário de SP", () => {
    expect(instanteDeEntradaLocal("2026-03-10T14:30").toISOString()).toBe(
      "2026-03-10T17:30:00.000Z",
    );
  });

  it("ida e volta preserva o valor do campo", () => {
    expect(paraEntradaLocal(instanteDeEntradaLocal("2026-12-31T23:59"))).toBe(
      "2026-12-31T23:59",
    );
  });

  it("rejeita valores inválidos", () => {
    expect(instanteDeEntradaLocal("10/03/2026 14:30")).toBeNull();
    expect(instanteDeEntradaLocal("")).toBeNull();
    expect(instanteDeEntradaLocal("2026-02-30T10:00")).toBeNull();
  });
});

describe("somarDias", () => {
  it("soma e subtrai dias de calendário", () => {
    expect(somarDias("2026-02-27", 2)).toBe("2026-03-01");
    expect(somarDias("2026-01-01", -1)).toBe("2025-12-31");
    expect(somarDias("2024-02-28", 1)).toBe("2024-02-29");
  });
});
