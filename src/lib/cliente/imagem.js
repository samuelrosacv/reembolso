// Redução de fotos no navegador antes do envio (RF20, plano, seção 6).
// Só roda no cliente: usa createImageBitmap e <canvas>, sem biblioteca.

const LADO_MAXIMO = 2000;
const LIMIAR_BYTES = 1.5 * 1024 * 1024;
const QUALIDADE = 0.85;

/**
 * Devolve uma versão menor de uma foto JPG ou PNG grande (lado maior de até 2000 px,
 * JPEG 0,85, fundo branco no lugar da transparência). PDFs, imagens pequenas e casos em
 * que a redução não ajuda voltam como estão; o servidor valida tipo e tamanho de todo jeito.
 * @param {File} arquivo
 * @returns {Promise<File>}
 */
export async function reduzirFoto(arquivo) {
  if (!["image/jpeg", "image/png"].includes(arquivo.type)) return arquivo;

  let bitmap;
  try {
    // Respeita a orientação EXIF das fotos de celular.
    bitmap = await createImageBitmap(arquivo, {
      imageOrientation: "from-image",
    });
  } catch {
    return arquivo;
  }
  const { width, height } = bitmap;
  const maior = Math.max(width, height);
  if (maior <= LADO_MAXIMO && arquivo.size <= LIMIAR_BYTES) {
    bitmap.close();
    return arquivo;
  }

  const escala = Math.min(1, LADO_MAXIMO / maior);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * escala);
  canvas.height = Math.round(height * escala);
  const contexto = canvas.getContext("2d");
  contexto.fillStyle = "#fff";
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise((resolver) =>
    canvas.toBlob(resolver, "image/jpeg", QUALIDADE),
  );
  if (!blob || blob.size >= arquivo.size) return arquivo;

  const nome = `${arquivo.name.replace(/\.(png|jpe?g)$/i, "")}.jpg`;
  return new File([blob], nome, {
    type: "image/jpeg",
    lastModified: arquivo.lastModified,
  });
}
