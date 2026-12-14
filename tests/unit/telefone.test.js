import { describe, expect, it } from "vitest";
import {
  formatarTelefone,
  linkWhatsApp,
  soDigitos,
  telefoneValido,
} from "@/lib/dominio/telefone";

describe("telefone", () => {
  it("extrai os dígitos", () => {
    expect(soDigitos("(11) 98765-4321")).toBe("11987654321");
  });

  it.each(["11987654321", "1133334444", "21912345678"])("aceita %s", (t) => {
    expect(telefoneValido(t)).toBe(true);
  });

  it.each([
    "",
    "987654321",
    "01987654321",
    "11887654321",
    "119876543210",
    "1113334444",
  ])("rejeita %j", (t) => {
    expect(telefoneValido(t)).toBe(false);
  });

  it("formata celular e fixo", () => {
    expect(formatarTelefone("11987654321")).toBe("(11) 98765-4321");
    expect(formatarTelefone("1133334444")).toBe("(11) 3333-4444");
  });

  it("gera o link do WhatsApp com o código do Brasil (RF09)", () => {
    expect(linkWhatsApp("11987654321")).toBe("https://wa.me/5511987654321");
  });
});
