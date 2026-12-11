"use client";

import { useActionState } from "react";
import { AlertaErro } from "./Campo";

/**
 * Botão de exclusão com confirmação.
 * `acao` é uma Server Action que redireciona em caso de sucesso ou devolve { mensagem }.
 */
export function BotaoExcluir({ acao, confirmacao, children = "Excluir" }) {
  const [estado, executar, enviando] = useActionState(acao, {});

  return (
    <form
      action={executar}
      onSubmit={(evento) => {
        if (!window.confirm(confirmacao)) evento.preventDefault();
      }}
      className="acoes"
    >
      <button className="botao botao-perigo" type="submit" disabled={enviando}>
        {children}
      </button>
      <AlertaErro mensagem={estado.mensagem} />
    </form>
  );
}
