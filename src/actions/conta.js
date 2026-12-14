"use server";

import { APIError } from "better-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { excluirConta } from "@/lib/dal/conta";
import { ErroDeNegocio } from "@/lib/dal/erros";
import {
  errosPorCampo,
  esquemaCadastro,
  esquemaLogin,
} from "@/lib/validacao/conta";

// Valores devolvidos ao formulário em caso de erro (nunca a senha).
const valoresSeguros = (dados) => ({
  nome: dados.nome ?? "",
  email: dados.email ?? "",
});

export async function cadastrar(_estado, formData) {
  const dados = Object.fromEntries(formData);
  const validacao = esquemaCadastro.safeParse(dados);
  if (!validacao.success) {
    return {
      erros: errosPorCampo(validacao.error),
      valores: valoresSeguros(dados),
    };
  }

  const { nome, email, senha } = validacao.data;
  try {
    await auth.api.signUpEmail({
      body: { name: nome, email, password: senha },
      headers: await headers(),
    });
  } catch (erro) {
    if (
      erro instanceof APIError &&
      erro.body?.code?.startsWith("USER_ALREADY_EXISTS")
    ) {
      return {
        erros: { email: "Já existe uma conta com este e-mail." },
        valores: valoresSeguros(dados),
      };
    }
    throw erro;
  }
  redirect("/");
}

export async function entrar(_estado, formData) {
  const dados = Object.fromEntries(formData);
  const validacao = esquemaLogin.safeParse(dados);
  if (!validacao.success) {
    return {
      erros: errosPorCampo(validacao.error),
      valores: valoresSeguros(dados),
    };
  }

  const { email, senha } = validacao.data;
  try {
    await auth.api.signInEmail({
      body: { email, password: senha },
      headers: await headers(),
    });
  } catch (erro) {
    if (erro instanceof APIError && erro.status === "UNAUTHORIZED") {
      return {
        mensagem: "E-mail ou senha incorretos.",
        valores: valoresSeguros(dados),
      };
    }
    throw erro;
  }
  redirect("/");
}

export async function sair() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/entrar");
}

/** RF04: exclui a conta depois de confirmar a senha. A senha nunca volta ao formulário. */
export async function excluirMinhaConta(_estado, formData) {
  try {
    await excluirConta({
      senha: String(formData.get("senha") ?? ""),
      cabecalhos: await headers(),
    });
  } catch (erro) {
    if (erro instanceof ErroDeNegocio)
      return { erros: { senha: erro.message } };
    throw erro;
  }
  redirect("/entrar?conta=excluida");
}
