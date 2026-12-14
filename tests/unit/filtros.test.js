import { describe, expect, it } from "vitest";
import { lerFiltros } from "@/lib/validacao/filtros";

const UUID = "0b5d6a3e-2f1c-4c8e-9a7b-1d2e3f4a5b6c";

describe("lerFiltros (RF36)", () => {
  it("sem parâmetros, sem filtros", () => {
    expect(lerFiltros({})).toEqual({});
  });

  it("aceita os filtros válidos", () => {
    expect(
      lerFiltros({
        status: "aguardando_reembolso",
        paciente: UUID,
        profissional: UUID,
        de: "2026-03-01",
        ate: "2026-03-31",
      }),
    ).toEqual({
      status: "aguardando_reembolso",
      pacienteId: UUID,
      profissionalId: UUID,
      de: "2026-03-01",
      ate: "2026-03-31",
    });
  });

  it("ignora valores inválidos e vazios", () => {
    expect(
      lerFiltros({
        status: "inventado",
        paciente: "abc",
        profissional: "",
        de: "2026-02-30",
        ate: "31/03/2026",
      }),
    ).toEqual({});
  });

  it("usa o primeiro valor quando o parâmetro se repete", () => {
    expect(lerFiltros({ status: ["negado", "reembolsado"] })).toEqual({
      status: "negado",
    });
  });
});
