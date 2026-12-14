import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { validarChave, validarPrefixo } from "./chaves.js";

/**
 * Driver para buckets compatíveis com S3 (produção).
 * O bucket deve ser privado e com criptografia em repouso (plan.md, seção 6).
 */
export function criarStorageS3({
  bucket,
  region,
  endpoint,
  accessKeyId,
  secretAccessKey,
}) {
  const cliente = new S3Client({
    region,
    endpoint: endpoint || undefined,
    forcePathStyle: Boolean(endpoint),
    credentials: accessKeyId ? { accessKeyId, secretAccessKey } : undefined,
  });

  // Provedores compatíveis (Supabase Storage, R2, MinIO) usam S3_ENDPOINT. O Supabase não
  // aceita o cabeçalho de criptografia nem documenta If-None-Match no PutObject. Neles, a
  // criptografia em repouso é do provedor e a chave com UUID evita sobrescrever (plano, 14).
  const ehAws = !endpoint;

  return {
    async salvar(chave, conteudo, { mime } = {}) {
      await cliente.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: validarChave(chave),
          Body: conteudo,
          ContentType: mime,
          ...(ehAws && {
            ServerSideEncryption: "AES256",
            IfNoneMatch: "*", // nunca sobrescreve
          }),
        }),
      );
    },

    async ler(chave) {
      try {
        const resposta = await cliente.send(
          new GetObjectCommand({ Bucket: bucket, Key: validarChave(chave) }),
        );
        return {
          corpo: resposta.Body.transformToWebStream(),
          tamanho: resposta.ContentLength,
        };
      } catch (erro) {
        if (erro.name === "NoSuchKey") return null;
        throw erro;
      }
    },

    async apagar(chave) {
      await cliente.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: validarChave(chave) }),
      );
    },

    async apagarPrefixo(prefixo) {
      validarPrefixo(prefixo);
      let token;
      do {
        const lista = await cliente.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefixo,
            ContinuationToken: token,
          }),
        );
        const objetos = (lista.Contents ?? []).map(({ Key }) => ({ Key }));
        if (objetos.length) {
          await cliente.send(
            new DeleteObjectsCommand({
              Bucket: bucket,
              Delete: { Objects: objetos, Quiet: true },
            }),
          );
        }
        token = lista.IsTruncated ? lista.NextContinuationToken : undefined;
      } while (token);
    },

    /** Ids que têm objetos sob `usuarios/` (usado pela limpeza de órfãos). */
    async listarUsuarios() {
      const ids = [];
      let token;
      do {
        const lista = await cliente.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: "usuarios/",
            Delimiter: "/",
            ContinuationToken: token,
          }),
        );
        for (const { Prefix } of lista.CommonPrefixes ?? []) {
          ids.push(Prefix.slice("usuarios/".length, -1));
        }
        token = lista.IsTruncated ? lista.NextContinuationToken : undefined;
      } while (token);
      return ids;
    },
  };
}
