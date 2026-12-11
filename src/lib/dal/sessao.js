import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";

/** Sessão atual, ou null. Memorizada por requisição. */
export const obterSessao = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

/**
 * Garante que há um usuário logado e devolve o id dele (RF03).
 * Toda função da DAL começa chamando esta. Sem sessão, redireciona para /entrar.
 */
export async function verificarSessao() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  return { usuarioId: sessao.user.id };
}

/** Dados do usuário logado que podem ir para a interface. */
export async function obterUsuario() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  const { id, name, email } = sessao.user;
  return { id, nome: name, email };
}
