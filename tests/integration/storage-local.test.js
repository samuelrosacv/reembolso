import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { novaChave, prefixoDoUsuario } from "@/lib/storage/chaves";
import { criarStorageLocal } from "@/lib/storage/local";
import { limparOrfaos } from "@/lib/storage/orfaos";

const USUARIO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";
let dir;
let storage;

const texto = async (lido) => new Response(lido.corpo).text();

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "storage-"));
  storage = criarStorageLocal(dir);
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("storage local", () => {
  it("salva, lê e apaga", async () => {
    const chave = novaChave(USUARIO);
    await storage.salvar(chave, Buffer.from("conteúdo"));

    const lido = await storage.ler(chave);
    expect(lido.tamanho).toBe(Buffer.byteLength("conteúdo"));
    expect(await texto(lido)).toBe("conteúdo");

    await storage.apagar(chave);
    expect(await storage.ler(chave)).toBeNull();
  });

  it("não sobrescreve um arquivo existente", async () => {
    const chave = novaChave(USUARIO);
    await storage.salvar(chave, Buffer.from("a"));
    await expect(storage.salvar(chave, Buffer.from("b"))).rejects.toThrow();
  });

  it("apaga só os arquivos do prefixo do usuário", async () => {
    const meu = novaChave(USUARIO);
    const deOutro = novaChave(OUTRO);
    await storage.salvar(meu, Buffer.from("1"));
    await storage.salvar(deOutro, Buffer.from("2"));

    await storage.apagarPrefixo(prefixoDoUsuario(USUARIO));

    expect(await storage.ler(meu)).toBeNull();
    expect(await storage.ler(deOutro)).not.toBeNull();
  });

  it.each(["../fora", "usuarios/../../etc/passwd", "/abs", "a//b", "A/B", ""])(
    "rejeita a chave %j",
    async (chave) => {
      await expect(storage.salvar(chave, Buffer.from("x"))).rejects.toThrow(
        /inválida/,
      );
    },
  );

  it("apagar uma chave inexistente não é erro", async () => {
    await expect(storage.apagar(novaChave(USUARIO))).resolves.toBeUndefined();
  });
});

describe("limpeza de órfãos", () => {
  it("lista os usuários com pasta e remove só os que não existem mais", async () => {
    await storage.salvar(novaChave(USUARIO), Buffer.from("a"));
    await storage.salvar(novaChave(OUTRO), Buffer.from("b"));
    expect((await storage.listarUsuarios()).toSorted()).toEqual(
      [USUARIO, OUTRO].toSorted(),
    );

    const removidos = await limparOrfaos(
      storage,
      async (ids) => new Set(ids.filter((id) => id === USUARIO)),
    );
    expect(removidos).toBe(1);
    expect(await storage.listarUsuarios()).toEqual([USUARIO]);
  });

  it("sem pasta de usuários, não há o que limpar", async () => {
    expect(await storage.listarUsuarios()).toEqual([]);
    expect(await limparOrfaos(storage, async () => new Set())).toBe(0);
  });
});
