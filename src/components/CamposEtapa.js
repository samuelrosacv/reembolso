import { Campo, CampoAreaTexto } from "./Campo";
import { CampoDinheiro, reaisParaCampo } from "./CamposMascarados";

/**
 * Campos que cada etapa pede (RF26–RF28). Usado no detalhe e no lote.
 * `prefixo` deixa os ids únicos na página; os `name` são os das colunas.
 */
export function CamposEtapa({
  acao,
  prefixo,
  hoje,
  valorSugerido,
  estado = {},
}) {
  const valores = estado.valores ?? {};
  const erros = estado.erros ?? {};
  const campo = (nome) => ({
    id: `${prefixo}-${nome}`,
    name: nome,
    erro: erros[nome],
  });

  switch (acao) {
    case "pagar":
      return (
        <Campo
          {...campo("pagoEm")}
          rotulo="Data do pagamento"
          type="date"
          max={hoje}
          defaultValue={valores.pagoEm ?? hoje}
          required
        />
      );
    case "solicitar":
      return (
        <>
          <Campo
            {...campo("protocolo")}
            rotulo="Número do protocolo"
            defaultValue={valores.protocolo ?? ""}
            autoComplete="off"
            required
          />
          <Campo
            {...campo("solicitadoEm")}
            rotulo="Data da solicitação"
            type="date"
            max={hoje}
            defaultValue={valores.solicitadoEm ?? hoje}
            required
          />
        </>
      );
    case "creditar":
      return (
        <>
          <Campo
            {...campo("creditadoEm")}
            rotulo="Data do crédito"
            type="date"
            max={hoje}
            defaultValue={valores.creditadoEm ?? hoje}
            required
          />
          <CampoDinheiro
            {...campo("valorReembolsadoCentavos")}
            rotulo="Valor reembolsado (R$)"
            defaultValue={
              valores.valorReembolsadoCentavos ?? reaisParaCampo(valorSugerido)
            }
            ajuda={
              valorSugerido != null
                ? "Sugerido pelo último reembolso deste profissional."
                : undefined
            }
            required
          />
        </>
      );
    case "negar":
      return (
        <CampoAreaTexto
          {...campo("motivoNegativa")}
          rotulo="Motivo (opcional)"
          defaultValue={valores.motivoNegativa ?? ""}
          maxLength={500}
        />
      );
    default:
      return null;
  }
}

/** Mensagens do servidor que não pertencem a um campo (ex.: documento faltando). */
export function FaltandoGeral({ estado }) {
  const deCampos = new Set(Object.values(estado.erros ?? {}));
  const gerais = (estado.faltando ?? []).filter((m) => !deCampos.has(m));
  if (!gerais.length) return null;
  return (
    <div className="alerta-erro" role="alert">
      <p>Não foi possível avançar:</p>
      <ul>
        {gerais.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  );
}
