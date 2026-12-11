"use client";

import Link from "next/link";
import { useActionState } from "react";
import { entrar } from "@/actions/conta";
import { Campo } from "@/components/Campo";
import estilos from "./publico.module.css";

export function FormularioLogin() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? {};

  return (
    <form action={acao} className={estilos.formulario} noValidate>
      {estado.mensagem && (
        <p className="alerta-erro" role="alert">
          {estado.mensagem}
        </p>
      )}
      <Campo
        id="email"
        rotulo="E-mail"
        type="email"
        autoComplete="email"
        required
        defaultValue={valores.email}
        erro={erros.email}
      />
      <Campo
        id="senha"
        rotulo="Senha"
        type="password"
        autoComplete="current-password"
        required
        erro={erros.senha}
      />
      <button className="botao" type="submit" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
      <p className={estilos.rodape}>
        Ainda não tem conta? <Link href="/cadastro">Criar conta</Link>
      </p>
    </form>
  );
}
