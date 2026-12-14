// Escolha do driver por variáveis de ambiente. Sem "server-only" para que o script
// storage:limpar-orfaos possa usar este módulo direto no Node.
import { criarStorageLocal } from "./local.js";
import { criarStorageS3 } from "./s3.js";

/** Driver escolhido por STORAGE_DRIVER ("local" ou "s3"). */
export function criarStorage(env = process.env) {
  const driver = env.STORAGE_DRIVER ?? "local";
  if (driver === "local")
    return criarStorageLocal(env.STORAGE_DIR ?? "./.storage");
  if (driver === "s3") {
    return criarStorageS3({
      bucket: env.S3_BUCKET,
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    });
  }
  throw new Error(`STORAGE_DRIVER desconhecido: ${driver}`);
}
