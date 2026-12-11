// Status do atendimento (spec, seção 5). As transições entram na fase 4 (T045, T046).

export const ROTULOS_STATUS = {
  agendado: "Agendado",
  aguardando_pagamento: "Aguardando pagamento",
  aguardando_recibo: "Aguardando recibo",
  pronto_para_solicitar: "Pronto para solicitar",
  aguardando_reembolso: "Aguardando reembolso",
  reembolsado: "Reembolsado",
  cancelado: "Cancelado",
  negado: "Negado",
};

export const ROTULOS_DOCUMENTO = {
  comprovante_pagamento: "Comprovante de pagamento",
  recibo: "Recibo / NF",
};

/** RF17: sessão no futuro começa Agendada; no passado, Aguardando pagamento (CA04, CA05). */
export function statusInicial(sessaoEm, agora = new Date()) {
  return sessaoEm.getTime() > agora.getTime()
    ? "agendado"
    : "aguardando_pagamento";
}

// RF23: data, valor, paciente, profissional e encaminhamento só mudam antes de pedir o reembolso.
const EDITAVEIS = new Set([
  "agendado",
  "aguardando_pagamento",
  "aguardando_recibo",
  "pronto_para_solicitar",
]);

export const dadosEditaveis = (status) => EDITAVEIS.has(status);

/** Exclusão do atendimento: só antes de qualquer etapa financeira, ou se cancelado. */
export const podeExcluir = (status) =>
  ["agendado", "aguardando_pagamento", "cancelado"].includes(status);

// Documentos que o status atual pressupõe (spec, seção 5). Usado pelo RF22.
const EXIGE_COMPROVANTE = new Set([
  "aguardando_recibo",
  "pronto_para_solicitar",
  "aguardando_reembolso",
  "reembolsado",
  "negado",
]);
const EXIGE_RECIBO = new Set([
  "pronto_para_solicitar",
  "aguardando_reembolso",
  "reembolsado",
  "negado",
]);

/** @returns {("comprovante_pagamento" | "recibo")[]} */
export function documentosExigidos(status) {
  return [
    EXIGE_COMPROVANTE.has(status) && "comprovante_pagamento",
    EXIGE_RECIBO.has(status) && "recibo",
  ].filter(Boolean);
}
