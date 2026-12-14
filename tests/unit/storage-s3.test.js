import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";
import { criarStorageS3 } from "@/lib/storage/s3";

const CHAVE = "usuarios/11111111-1111-4111-8111-111111111111/arquivo";

/** Salva um arquivo e devolve o input do PutObject que iria para o S3. */
async function putEnviado(opcoes) {
  const envio = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({});
  await criarStorageS3({ bucket: "b", region: "us-east-1", ...opcoes }).salvar(
    CHAVE,
    new Uint8Array([1]),
    { mime: "application/pdf" },
  );
  const [comando] = envio.mock.calls[0];
  expect(comando).toBeInstanceOf(PutObjectCommand);
  return comando.input;
}

afterEach(() => vi.restoreAllMocks());

describe("driver S3 (plano, seções 6 e 14)", () => {
  it("na AWS, pede criptografia e nunca sobrescreve", async () => {
    expect(await putEnviado({})).toMatchObject({
      Bucket: "b",
      Key: CHAVE,
      ContentType: "application/pdf",
      ServerSideEncryption: "AES256",
      IfNoneMatch: "*",
    });
  });

  it("num provedor compatível (Supabase, R2), não envia os cabeçalhos que ele não aceita", async () => {
    const input = await putEnviado({
      endpoint: "https://abc.storage.supabase.co/storage/v1/s3",
    });
    expect(input).toMatchObject({ Bucket: "b", Key: CHAVE });
    expect(input).not.toHaveProperty("ServerSideEncryption");
    expect(input).not.toHaveProperty("IfNoneMatch");
  });
});
