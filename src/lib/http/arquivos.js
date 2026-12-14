import "server-only";
import {
  BYTES_ASSINATURA,
  LIMITE_BYTES,
  MENSAGEM_LIMITE,
  validarArquivo,
} from "@/lib/dominio/arquivos";

// Folga para os outros campos e o envelope do multipart.
const FOLGA_BYTES = 256 * 1024;

/** Rejeita antes de ler o corpo quando o Content-Length já passa do limite. */
export function corpoGrandeDemais(request) {
  const tamanho = Number(request.headers.get("content-length"));
  return Number.isFinite(tamanho) && tamanho > LIMITE_BYTES + FOLGA_BYTES;
}

/**
 * Lê e valida o arquivo de um campo do formulário (RF20, CA19).
 * @returns {Promise<{ ok: true, arquivo: { conteudo: Uint8Array, nome: string, mime: string } } | { ok: false, erro: string }>}
 */
export async function lerArquivo(formData, campo) {
  const arquivo = formData.get(campo);
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { ok: false, erro: "Escolha um arquivo." };
  }
  if (arquivo.size > LIMITE_BYTES) return { ok: false, erro: MENSAGEM_LIMITE };

  const conteudo = new Uint8Array(await arquivo.arrayBuffer());
  const validacao = validarArquivo({
    tamanho: conteudo.byteLength,
    inicio: conteudo.subarray(0, BYTES_ASSINATURA),
  });
  if (!validacao.ok) return validacao;

  const nome = arquivo.name?.trim().slice(0, 200) || "arquivo";
  return { ok: true, arquivo: { conteudo, nome, mime: validacao.mime } };
}

/** Resposta de download autenticado: nunca vai para cache compartilhado (RNF01). */
export function respostaDeArquivo({ corpo, tamanho, nome, mime }) {
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (tamanho != null) headers.set("Content-Length", String(tamanho));
  return new Response(corpo, { headers });
}

export const json = (dados, status = 200) => Response.json(dados, { status });
export const naoAutenticado = () =>
  json({ erro: "Sessão expirada. Entre novamente." }, 401);
export const naoEncontrado = () => json({ erro: "Não encontrado." }, 404);
