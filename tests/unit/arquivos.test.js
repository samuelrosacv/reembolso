import { describe, expect, it } from "vitest";
import {
  LIMITE_BYTES,
  detectarTipo,
  validarArquivo,
} from "@/lib/dominio/arquivos";

const bytes = (...valores) => Uint8Array.from(valores);
const PDF = new TextEncoder().encode("%PDF-1.7\n...");
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10);
// .docx é um zip: começa com "PK\x03\x04".
const DOCX = bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00);

describe("detectarTipo", () => {
  it.each([
    [PDF, "application/pdf"],
    [PNG, "image/png"],
    [JPEG, "image/jpeg"],
  ])("reconhece pela assinatura dos bytes", (conteudo, mime) => {
    expect(detectarTipo(conteudo)).toBe(mime);
  });

  it("não reconhece .docx, mesmo renomeado para .pdf (CA19)", () => {
    expect(detectarTipo(DOCX)).toBeNull();
  });

  it("não reconhece arquivo vazio ou curto", () => {
    expect(detectarTipo(bytes())).toBeNull();
    expect(detectarTipo(bytes(0xff, 0xd8))).toBeNull();
  });
});

describe("validarArquivo", () => {
  it("aceita PDF dentro do limite", () => {
    expect(validarArquivo({ tamanho: 2_000_000, inicio: PDF })).toEqual({
      ok: true,
      mime: "application/pdf",
    });
  });

  it("aceita exatamente 10 MB", () => {
    expect(validarArquivo({ tamanho: LIMITE_BYTES, inicio: PNG }).ok).toBe(
      true,
    );
  });

  it("rejeita arquivo acima de 10 MB (CA19)", () => {
    expect(validarArquivo({ tamanho: 15 * 1024 * 1024, inicio: PDF })).toEqual({
      ok: false,
      erro: "O arquivo passa de 10 MB.",
    });
  });

  it("rejeita formato não aceito (CA19)", () => {
    expect(validarArquivo({ tamanho: 1000, inicio: DOCX })).toEqual({
      ok: false,
      erro: "Formato não aceito. Envie PDF, JPG ou PNG.",
    });
  });

  it("rejeita arquivo vazio", () => {
    expect(validarArquivo({ tamanho: 0, inicio: bytes() })).toEqual({
      ok: false,
      erro: "O arquivo está vazio.",
    });
  });
});
