import { ROTULOS_STATUS } from "@/lib/dominio/status";

const CLASSES = {
  agendado: "selo selo-neutro",
  aguardando_pagamento: "selo selo-alerta",
  aguardando_recibo: "selo selo-alerta",
  pronto_para_solicitar: "selo selo-alerta",
  aguardando_reembolso: "selo",
  reembolsado: "selo",
  cancelado: "selo selo-neutro",
  negado: "selo selo-erro",
};

export function SeloStatus({ status }) {
  return <span className={CLASSES[status]}>{ROTULOS_STATUS[status]}</span>;
}
