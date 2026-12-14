import { randomUUID } from "node:crypto";

// Chaves só com letras minúsculas, números, hífen e barras entre segmentos.
// Impede "..", barras duplas e caminhos absolutos (path traversal).
const CHAVE = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/;

export function validarChave(chave) {
  if (typeof chave !== "string" || !CHAVE.test(chave)) {
    throw new Error("Chave de armazenamento inválida.");
  }
  return chave;
}

export function validarPrefixo(prefixo) {
  if (typeof prefixo !== "string" || !prefixo.endsWith("/")) {
    throw new Error("Prefixo de armazenamento inválido.");
  }
  validarChave(prefixo.slice(0, -1));
  return prefixo;
}

/** Prefixo de todos os arquivos de um usuário (usado na exclusão de conta). */
export const prefixoDoUsuario = (usuarioId) =>
  validarPrefixo(`usuarios/${usuarioId}/`);

/** Nova chave para um arquivo do usuário. O nome original nunca entra na chave. */
export const novaChave = (usuarioId) =>
  validarChave(`usuarios/${usuarioId}/${randomUUID()}`);
