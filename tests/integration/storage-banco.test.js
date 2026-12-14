import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { arquivos, user } from "@/lib/db/schema";
import { criarStorageBanco } from "@/lib/storage/banco";
import { novaChave, prefixoDoUsuario } from "@/lib/storage/chaves";
import { limparBanco } from "../support/banco";
import { criarUsuario } from "../support/usuarios";

// Driver de produção: os arquivos ficam no próprio Postgres (plano, seção 14).
const storage = criarStorageBanco(db);
const bytes = (texto) => new TextEncoder().encode(texto);
const ler = async (chave) => {
  const lido = await storage.ler(chave);
  return lido && { ...lido, texto: await new Response(lido.corpo).text() };
};

let ana;
let bruno;
beforeEach(async () => {
  await limparBanco();
  ana = await criarUsuario("Ana");
  bruno = await criarUsuario("Bruno");
});

describe("storage no banco", () => {
  it("salva e lê por streaming, com o tamanho", async () => {
    const chave = novaChave(ana.id);
    await storage.salvar(chave, bytes("conteúdo"), { mime: "application/pdf" });
    const lido = await ler(chave);
    expect(lido.texto).toBe("conteúdo");
    expect(lido.tamanho).toBe(bytes("conteúdo").byteLength);
  });

  it("preserva bytes binários", async () => {
    const chave = novaChave(ana.id);
    const binario = Uint8Array.from([0, 255, 0x89, 0x50, 10, 13, 0]);
    await storage.salvar(chave, binario, { mime: "image/png" });
    const lido = await storage.ler(chave);
    expect(
      new Uint8Array(await new Response(lido.corpo).arrayBuffer()),
    ).toEqual(binario);
  });

  it("chave inexistente: null", async () => {
    expect(await storage.ler(novaChave(ana.id))).toBeNull();
  });

  it("nunca sobrescreve", async () => {
    const chave = novaChave(ana.id);
    await storage.salvar(chave, bytes("a"), {});
    await expect(storage.salvar(chave, bytes("b"), {})).rejects.toThrow();
    expect((await ler(chave)).texto).toBe("a");
  });

  it("recusa chave fora do padrão", async () => {
    await expect(storage.salvar("../x", bytes("a"), {})).rejects.toThrow();
    await expect(
      storage.salvar("outra/coisa", bytes("a"), {}),
    ).rejects.toThrow();
  });

  it("apaga um arquivo", async () => {
    const chave = novaChave(ana.id);
    await storage.salvar(chave, bytes("a"), {});
    await storage.apagar(chave);
    expect(await storage.ler(chave)).toBeNull();
    await storage.apagar(chave); // apagar de novo não falha
  });

  it("apaga por prefixo só os arquivos daquele usuário", async () => {
    const deAna = novaChave(ana.id);
    const deBruno = novaChave(bruno.id);
    await storage.salvar(deAna, bytes("a"), {});
    await storage.salvar(deBruno, bytes("b"), {});
    await storage.apagarPrefixo(prefixoDoUsuario(ana.id));
    expect(await storage.ler(deAna)).toBeNull();
    expect((await ler(deBruno)).texto).toBe("b");
  });

  it("lista os usuários que têm arquivos", async () => {
    await storage.salvar(novaChave(ana.id), bytes("a"), {});
    await storage.salvar(novaChave(ana.id), bytes("b"), {});
    expect(await storage.listarUsuarios()).toEqual([ana.id]);
  });

  it("excluir o usuário apaga os arquivos dele em cascata (RF04)", async () => {
    await storage.salvar(novaChave(ana.id), bytes("a"), {});
    await storage.salvar(novaChave(bruno.id), bytes("b"), {});
    await db.delete(user).where(eq(user.id, ana.id));
    const restantes = await db
      .select({ usuarioId: arquivos.usuarioId })
      .from(arquivos);
    expect(restantes).toEqual([{ usuarioId: bruno.id }]);
  });
});
