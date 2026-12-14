import { rotuloSituacao } from "@/lib/dominio/encaminhamentos";

const CLASSES = {
  vencido: "selo selo-erro",
  "vence-em-breve": "selo selo-alerta",
  valido: "selo",
};

export function SeloEncaminhamento({ situacao }) {
  return (
    <span className={CLASSES[situacao.tipo]}>{rotuloSituacao(situacao)}</span>
  );
}
