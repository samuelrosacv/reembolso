"use client";

import { useActionState } from "react";
import { excluirMinhaConta } from "@/actions/conta";
import { Campo } from "@/components/Campo";

export function FormularioExcluirConta() {
  const [estado, acao, enviando] = useActionState(excluirMinhaConta, {});
  const erros = estado.erros ?? {};

  return (
    <form
      action={acao}
      className="formulario"
      noValidate
      onSubmit={(e) => {
        const aviso =
          "Excluir sua conta e todos os seus dados e arquivos? Isso não pode ser desfeito.";
        if (!window.confirm(aviso)) e.preventDefault();
      }}
    >
      <Campo
        id="senha"
        rotulo="Confirme com sua senha"
        type="password"
        autoComplete="current-password"
        required
        erro={erros.senha}
      />
      <div className="acoes">
        <button
          className="botao botao-perigo"
          type="submit"
          disabled={enviando}
        >
          Excluir minha conta
        </button>
      </div>
    </form>
  );
}
