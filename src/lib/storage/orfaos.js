import { prefixoDoUsuario } from "./chaves.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Remove os arquivos de usuários que não existem mais (plano, seção 7): sobras de uma
 * exclusão de conta em que a limpeza de arquivos falhou.
 * @param storage driver de armazenamento
 * @param {(ids: string[]) => Promise<Set<string>>} existentes quais desses ids ainda existem
 * @returns {Promise<number>} quantos prefixos foram removidos
 */
export async function limparOrfaos(storage, existentes) {
  // Pastas com nome fora do padrão não são de usuários; ficam como estão.
  const ids = (await storage.listarUsuarios()).filter((id) => UUID.test(id));
  if (!ids.length) return 0;
  const vivos = await existentes(ids);
  const orfaos = ids.filter((id) => !vivos.has(id));
  for (const id of orfaos) {
    await storage.apagarPrefixo(prefixoDoUsuario(id));
  }
  return orfaos.length;
}
