// Valores monetários são sempre inteiros em centavos (Constituição III).

const formatador = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

// Aceita "1.234,56", "1234,56", "250", "R$ 1.234,56". Milhares só com ponto em grupos de 3.
const FORMATO = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;

/**
 * Converte um texto em reais (formato pt-BR) para centavos.
 * @returns {number | null} centavos, ou null se o texto não for um valor válido e não negativo.
 */
export function parseReais(texto) {
  if (typeof texto !== "string") return null;
  const limpo = texto
    .replace(/^\s*R\$/, "")
    .replace(/\s/g, "")
    .trim();
  const partes = FORMATO.exec(limpo);
  if (!partes) return null;

  const inteiros = Number(partes[1].replaceAll(".", ""));
  const decimais = Number((partes[2] ?? "").padEnd(2, "0"));
  const centavos = inteiros * 100 + decimais;
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Formata centavos como "R$ 1.234,56" (com espaço não separável, como o Intl gera). */
export function formatarReais(centavos) {
  if (!Number.isInteger(centavos)) {
    throw new TypeError(`Valor em centavos precisa ser inteiro: ${centavos}`);
  }
  // Divisão só para exibição; o valor guardado continua inteiro.
  return formatador.format(centavos / 100);
}

/**
 * RF27: quanto ficou sem reembolso e o percentual reembolsado (inteiro, arredondado).
 * Ex.: pago 30000, reembolsado 18000 → { diferencaCentavos: 12000, percentual: 60 } (CA12).
 */
export function resumoReembolso(valorPagoCentavos, valorReembolsadoCentavos) {
  return {
    diferencaCentavos: valorPagoCentavos - valorReembolsadoCentavos,
    percentual: Math.round(
      (valorReembolsadoCentavos * 100) / valorPagoCentavos,
    ),
  };
}
