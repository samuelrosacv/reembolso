// Validação de arquivos enviados (RF20): PDF, JPG ou PNG, até 4 MB.
// O tipo é decidido pelos primeiros bytes do conteúdo, nunca pela extensão ou pelo navegador.

// 4 MB: com a folga do multipart, a requisição fica abaixo dos 4,5 MB da Vercel (plano, 14).
export const LIMITE_BYTES = 4 * 1024 * 1024;

export const MENSAGEM_LIMITE = "O arquivo passa de 4 MB.";

/** Texto de ajuda dos campos de arquivo. */
export const AJUDA_ARQUIVO =
  "PDF, JPG ou PNG, até 4 MB. Fotos são reduzidas antes do envio.";

/** Valor para o atributo `accept` dos campos de arquivo. */
export const ACCEPT = "application/pdf,image/jpeg,image/png";

// Quantos bytes iniciais bastam para reconhecer todos os tipos aceitos.
export const BYTES_ASSINATURA = 8;

const ASSINATURAS = [
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  {
    mime: "image/png",
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
];

/** @param {Uint8Array} inicio primeiros bytes do arquivo */
export function detectarTipo(inicio) {
  const tipo = ASSINATURAS.find(
    (a) =>
      inicio.length >= a.bytes.length &&
      a.bytes.every((b, i) => inicio[i] === b),
  );
  return tipo?.mime ?? null;
}

/**
 * @param {{ tamanho: number, inicio: Uint8Array }} arquivo
 * @returns {{ ok: true, mime: string } | { ok: false, erro: string }}
 */
export function validarArquivo({ tamanho, inicio }) {
  if (!tamanho) return { ok: false, erro: "O arquivo está vazio." };
  if (tamanho > LIMITE_BYTES) return { ok: false, erro: MENSAGEM_LIMITE };
  const mime = detectarTipo(inicio);
  if (!mime)
    return { ok: false, erro: "Formato não aceito. Envie PDF, JPG ou PNG." };
  return { ok: true, mime };
}
