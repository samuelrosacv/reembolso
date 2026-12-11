import "server-only";
import { criarStorageLocal } from "./local";
import { criarStorageS3 } from "./s3";

export { novaChave, prefixoDoUsuario } from "./chaves";

let instancia;

/** Driver escolhido por STORAGE_DRIVER ("local" ou "s3"). */
export function storage() {
  if (instancia) return instancia;

  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "local") {
    instancia = criarStorageLocal(process.env.STORAGE_DIR ?? "./.storage");
  } else if (driver === "s3") {
    instancia = criarStorageS3({
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION,
      endpoint: process.env.S3_ENDPOINT,
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    });
  } else {
    throw new Error(`STORAGE_DRIVER desconhecido: ${driver}`);
  }
  return instancia;
}
