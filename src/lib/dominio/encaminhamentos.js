import { diasDecorridos } from "./datas";

export const DIAS_AVISO_VENCIMENTO = 15;

/**
 * Situação da validade de um encaminhamento (RF15).
 * @returns {{ tipo: "vencido" } | { tipo: "vence-em-breve", dias: number } | { tipo: "valido" }}
 */
export function situacaoEncaminhamento(validoAte, agora = new Date()) {
  // "0 - x" em vez de "-x": evita -0 quando vence hoje.
  const diasAteVencer = 0 - diasDecorridos(validoAte, agora);
  if (diasAteVencer < 0) return { tipo: "vencido" };
  if (diasAteVencer <= DIAS_AVISO_VENCIMENTO)
    return { tipo: "vence-em-breve", dias: diasAteVencer };
  return { tipo: "valido" };
}

/** Texto curto para o selo da lista. */
export function rotuloSituacao(situacao) {
  if (situacao.tipo === "vencido") return "Vencido";
  if (situacao.tipo === "vence-em-breve") {
    if (situacao.dias === 0) return "Vence hoje";
    return situacao.dias === 1
      ? "Vence amanhã"
      : `Vence em ${situacao.dias} dias`;
  }
  return "Válido";
}
