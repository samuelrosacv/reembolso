import { createReadStream } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { validarChave, validarPrefixo } from "./chaves.js";

/**
 * Driver de armazenamento em disco, para desenvolvimento e testes.
 * Os arquivos ficam fora de public/ e só saem pelas rotas autenticadas.
 */
export function criarStorageLocal(diretorio) {
  const raiz = path.resolve(diretorio);

  const caminho = (chave) => {
    const destino = path.resolve(raiz, validarChave(chave));
    if (!destino.startsWith(raiz + path.sep))
      throw new Error("Chave fora do diretório.");
    return destino;
  };

  return {
    async salvar(chave, conteudo) {
      const destino = caminho(chave);
      await mkdir(path.dirname(destino), { recursive: true });
      await writeFile(destino, conteudo, { flag: "wx" }); // nunca sobrescreve
    },

    /** @returns {Promise<{ corpo: ReadableStream, tamanho: number } | null>} */
    async ler(chave) {
      const origem = caminho(chave);
      try {
        const { size } = await stat(origem);
        return {
          corpo: Readable.toWeb(createReadStream(origem)),
          tamanho: size,
        };
      } catch (erro) {
        if (erro.code === "ENOENT") return null;
        throw erro;
      }
    },

    async apagar(chave) {
      await rm(caminho(chave), { force: true });
    },

    async apagarPrefixo(prefixo) {
      const pasta = caminho(validarPrefixo(prefixo).slice(0, -1));
      await rm(pasta, { recursive: true, force: true });
    },

    /** Ids que têm pasta em `usuarios/` (usado pela limpeza de órfãos). */
    async listarUsuarios() {
      try {
        const itens = await readdir(path.join(raiz, "usuarios"), {
          withFileTypes: true,
        });
        return itens.filter((i) => i.isDirectory()).map((i) => i.name);
      } catch (erro) {
        if (erro.code === "ENOENT") return [];
        throw erro;
      }
    },
  };
}
