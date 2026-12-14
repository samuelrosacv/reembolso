import "server-only";
import { db } from "@/lib/db";
import { criarStorageBanco } from "./banco";
import { criarStorage } from "./driver";

export { novaChave, prefixoDoUsuario } from "./chaves";

let instancia;

/**
 * Driver do app, escolhido por STORAGE_DRIVER: "local", "banco" (produção) ou "s3".
 * O "banco" fica aqui, e não em driver.js, porque depende da conexão do app.
 */
export function storage() {
  instancia ??=
    process.env.STORAGE_DRIVER === "banco"
      ? criarStorageBanco(db)
      : criarStorage();
  return instancia;
}
