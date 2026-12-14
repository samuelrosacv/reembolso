import { eq, like, sql } from "drizzle-orm";
import { arquivos } from "@/lib/db/schema";
import { validarChave, validarPrefixo } from "./chaves.js";

// Chaves de arquivo sempre começam por usuarios/{uuid}/ (chaves.js).
const DONO = /^usuarios\/([0-9a-f-]{36})\//;

/**
 * Driver que guarda os arquivos na tabela `arquivos` do próprio Postgres (plano, seção 14).
 * Mesma interface dos drivers local e S3.
 * @param db instância do Drizzle
 */
export function criarStorageBanco(db) {
  const dono = (chave) => {
    const encontrado = DONO.exec(validarChave(chave));
    if (!encontrado) throw new Error("Chave de armazenamento inválida.");
    return encontrado[1];
  };

  return {
    /** Nunca sobrescreve: a chave é a chave primária. */
    async salvar(chave, conteudo, { mime } = {}) {
      await db.insert(arquivos).values({
        chave,
        usuarioId: dono(chave),
        conteudo,
        mime: mime ?? null,
        bytes: conteudo.byteLength,
      });
    },

    /** @returns {Promise<{ corpo: ReadableStream, tamanho: number } | null>} */
    async ler(chave) {
      const [registro] = await db
        .select({ conteudo: arquivos.conteudo, bytes: arquivos.bytes })
        .from(arquivos)
        .where(eq(arquivos.chave, validarChave(chave)));
      if (!registro) return null;
      return {
        corpo: new Blob([registro.conteudo]).stream(),
        tamanho: registro.bytes,
      };
    },

    async apagar(chave) {
      await db.delete(arquivos).where(eq(arquivos.chave, validarChave(chave)));
    },

    async apagarPrefixo(prefixo) {
      // O prefixo só tem letras, números, hífen e barras (chaves.js): sem curingas do LIKE.
      await db
        .delete(arquivos)
        .where(like(arquivos.chave, `${validarPrefixo(prefixo)}%`));
    },

    async listarUsuarios() {
      const linhas = await db
        .selectDistinct({ id: sql`${arquivos.usuarioId}::text` })
        .from(arquivos);
      return linhas.map((l) => l.id);
    },
  };
}
