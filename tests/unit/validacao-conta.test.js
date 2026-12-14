import { describe, expect, it } from "vitest";
import {
  errosPorCampo,
  esquemaCadastro,
  esquemaLogin,
} from "@/lib/validacao/conta";

describe("esquemaCadastro", () => {
  it("normaliza o e-mail e o nome", () => {
    const r = esquemaCadastro.parse({
      nome: "  Maria ",
      email: " Maria@Exemplo.COM ",
      senha: "12345678",
    });
    expect(r).toEqual({
      nome: "Maria",
      email: "maria@exemplo.com",
      senha: "12345678",
    });
  });

  it("devolve uma mensagem em português por campo", () => {
    const r = esquemaCadastro.safeParse({ nome: "", email: "x", senha: "123" });
    expect(errosPorCampo(r.error)).toEqual({
      nome: "Informe seu nome.",
      email: "Informe um e-mail válido.",
      senha: "A senha precisa ter pelo menos 8 caracteres.",
    });
  });
});

describe("esquemaLogin", () => {
  it("exige a senha", () => {
    const r = esquemaLogin.safeParse({ email: "a@b.com", senha: "" });
    expect(errosPorCampo(r.error)).toEqual({ senha: "Informe sua senha." });
  });
});
