"use client";

import { useActionState } from "react";
import { removerDocumento } from "@/actions/atendimentos";

export function BotaoRemoverDocumento({ atendimentoId, documento }) {
  const [estado, acao, enviando] = useActionState(
    removerDocumento.bind(null, atendimentoId, documento.id),
    {},
  );
  const aviso =
    documento.outrasSessoes > 0
      ? `Remover "${documento.nomeOriginal}" desta sessão? Ele continua em ${documento.outrasSessoes} outra(s).`
      : `Remover "${documento.nomeOriginal}"? O arquivo será apagado.`;

  return (
    <form
      action={acao}
      onSubmit={(e) => {
        if (!window.confirm(aviso)) e.preventDefault();
      }}
    >
      <button
        className="botao botao-perigo"
        type="submit"
        disabled={enviando}
        aria-label={`Remover ${documento.nomeOriginal}`}
      >
        Remover
      </button>
      {estado.mensagem && (
        <p className="erro" role="alert">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
