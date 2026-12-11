"use client";

import Link from "next/link";
import { useActionState } from "react";
import { cadastrar } from "@/actions/conta";
import { Campo } from "@/components/Campo";
import estilos from "./publico.module.css";

export function FormularioCadastro() {
  const [estado, acao, enviando] = useActionState(cadastrar, {});
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? {};

  return (
    <form action={acao} className={estilos.formulario} noValidate>
      <Campo
        id="nome"
        rotulo="Nome"
        autoComplete="name"
        required
        defaultValue={valores.nome}
        erro={erros.nome}
      />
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
        autoComplete="new-password"
        required
        minLength={8}
        ajuda="Pelo menos 8 caracteres."
        erro={erros.senha}
      />
      <button className="botao" type="submit" disabled={enviando}>
        {enviando ? "Criando conta…" : "Criar conta"}
      </button>
      <p className={estilos.rodape}>
        Já tem conta? <Link href="/entrar">Entrar</Link>
      </p>
    </form>
  );
}
