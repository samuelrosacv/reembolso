import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  atualizarProfissional,
  criarProfissional,
  excluirProfissional,
  listarProfissionais,
  obterProfissional,
} from "@/lib/dal/profissionais";
import { esquemaProfissional } from "@/lib/validacao/profissionais";
import { limparBanco } from "../support/banco";
import { entrarComo } from "../support/sessao-falsa";
import { criarUsuario } from "../support/usuarios";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

const dados = (extra = {}) => ({
  nome: "Dra. Paula Reis",
  especialidade: "Psicologia",
  conselho: "CRP",
  registro: "06/123456",
  telefone: "11987654321",
  valorPadraoCentavos: 25000,
  ativo: true,
  ...extra,
});

let ana;
let bruno;

beforeEach(async () => {
  await limparBanco();
  ana = await criarUsuario("Ana");
  bruno = await criarUsuario("Bruno");
  entrarComo(ana);
});

describe("profissionais", () => {
  it("cria e lê com todos os campos (RF08)", async () => {
    const criado = await criarProfissional(dados());
    expect(await obterProfissional(criado.id)).toMatchObject(dados());
  });

  it("lista por nome e filtra só os ativos para novos atendimentos (RF10)", async () => {
    await criarProfissional(dados({ nome: "Zélia", ativo: true }));
    await criarProfissional(dados({ nome: "Bia", ativo: false }));
    await criarProfissional(dados({ nome: "Caio", ativo: true }));

    expect((await listarProfissionais()).map((p) => p.nome)).toEqual([
      "Bia",
      "Caio",
      "Zélia",
    ]);
    expect(
      (await listarProfissionais({ somenteAtivos: true })).map((p) => p.nome),
    ).toEqual(["Caio", "Zélia"]);
  });

  it("inativa um profissional", async () => {
    const criado = await criarProfissional(dados());
    const editado = await atualizarProfissional(
      criado.id,
      dados({ ativo: false }),
    );
    expect(editado.ativo).toBe(false);
  });

  it("exclui um profissional sem atendimentos", async () => {
    const criado = await criarProfissional(dados());
    expect(await excluirProfissional(criado.id)).toBe(true);
    expect(await obterProfissional(criado.id)).toBeNull();
  });

  it("o banco rejeita valor padrão zero ou negativo", async () => {
    await expect(
      criarProfissional(dados({ valorPadraoCentavos: 0 })),
    ).rejects.toThrow();
  });

  it("isolamento: Bruno não vê nem altera os profissionais de Ana (RNF01)", async () => {
    const criado = await criarProfissional(dados());
    entrarComo(bruno);
    expect(await listarProfissionais()).toEqual([]);
    expect(await obterProfissional(criado.id)).toBeNull();
    expect(
      await atualizarProfissional(criado.id, dados({ nome: "X" })),
    ).toBeNull();
    expect(await excluirProfissional(criado.id)).toBe(false);
  });
});

describe("esquemaProfissional", () => {
  it("converte o formulário: valor em centavos, telefone em dígitos, checkbox", () => {
    const r = esquemaProfissional.parse({
      nome: " Paula ",
      especialidade: "Psicologia",
      conselho: "",
      registro: "",
      telefone: "(11) 98765-4321",
      valorPadraoCentavos: "250,00",
      ativo: "on",
    });
    expect(r).toEqual({
      nome: "Paula",
      especialidade: "Psicologia",
      conselho: null,
      registro: null,
      telefone: "11987654321",
      valorPadraoCentavos: 25000,
      ativo: true,
    });
  });

  it("checkbox ausente = inativo; campos opcionais vazios = null", () => {
    const r = esquemaProfissional.parse({ nome: "P", especialidade: "E" });
    expect(r).toMatchObject({
      telefone: null,
      valorPadraoCentavos: null,
      ativo: false,
    });
  });

  it("rejeita telefone sem DDD e valor zero", () => {
    const r = esquemaProfissional.safeParse({
      nome: "P",
      especialidade: "E",
      telefone: "98765-4321",
      valorPadraoCentavos: "0,00",
    });
    expect(r.success).toBe(false);
    const campos = r.error.issues.map((i) => i.path[0]);
    expect(campos).toEqual(
      expect.arrayContaining(["telefone", "valorPadraoCentavos"]),
    );
  });
});
