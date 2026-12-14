import "server-only";
import { criarStorage } from "./driver";

export { novaChave, prefixoDoUsuario } from "./chaves";

let instancia;

/** Driver do app, escolhido por STORAGE_DRIVER ("local" ou "s3"). */
export function storage() {
  instancia ??= criarStorage();
  return instancia;
}
