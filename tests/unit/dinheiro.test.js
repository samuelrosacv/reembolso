import { describe, expect, it } from "vitest";
import {
  formatarReais,
  parseReais,
  resumoReembolso,
} from "@/lib/dominio/dinheiro";

// O Intl separa "R$" do número com um espaço não separável (U+00A0).
const NBSP = " ";

describe("parseReais", () => {
  it.each([
    ["1.234,56", 123456],
    ["1234,56", 123456],
    ["R$ 1.234,56", 123456],
    [`R$${NBSP}1.234,56`, 123456],
    ["  250  ", 25000],
    ["250,5", 25050],
    ["0,30", 30],
    ["0,01", 1],
    ["1.000.000,00", 100000000],
    ["0", 0],
  ])("converte %j em %i centavos", (texto, centavos) => {
    expect(parseReais(texto)).toBe(centavos);
  });

  it("não usa ponto flutuante: 0,10 + 0,20 somam exatamente 30 centavos", () => {
    expect(parseReais("0,10") + parseReais("0,20")).toBe(30);
  });

  it.each([
    "",
    "   ",
    "abc",
    "1,234",
    "12,3,4",
    "1.23,45",
    "-10,00",
    "10.5",
    null,
    undefined,
  ])("rejeita %j", (texto) => {
    expect(parseReais(texto)).toBeNull();
  });
});

describe("formatarReais", () => {
  it.each([
    [123456, `R$${NBSP}1.234,56`],
    [30, `R$${NBSP}0,30`],
    [25000, `R$${NBSP}250,00`],
    [0, `R$${NBSP}0,00`],
    [100000000, `R$${NBSP}1.000.000,00`],
  ])("formata %i centavos como %j", (centavos, texto) => {
    expect(formatarReais(centavos)).toBe(texto);
  });

  it("ida e volta preserva o valor", () => {
    for (const centavos of [1, 99, 100, 3080, 123456, 987654321]) {
      expect(parseReais(formatarReais(centavos))).toBe(centavos);
    }
  });

  it("rejeita valores que não são inteiros", () => {
    expect(() => formatarReais(10.5)).toThrow();
  });
});

describe("resumoReembolso (RF27)", () => {
  it("R$ 300,00 pago e R$ 180,00 reembolsado (CA12)", () => {
    expect(resumoReembolso(30000, 18000)).toEqual({
      diferencaCentavos: 12000,
      percentual: 60,
    });
  });
  it("reembolso total", () => {
    expect(resumoReembolso(25000, 25000)).toEqual({
      diferencaCentavos: 0,
      percentual: 100,
    });
  });
  it("arredonda o percentual", () => {
    expect(resumoReembolso(30000, 10000).percentual).toBe(33);
  });
});
