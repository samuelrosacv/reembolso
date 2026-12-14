import "server-only";
import { APIError } from "better-auth";
import { auth } from "@/lib/auth";
import { prefixoDoUsuario, storage } from "@/lib/storage";
import { ErroDeNegocio } from "./erros";
import { verificarSessao } from "./sessao";

/**
 * RF04: exclui a conta do usuário logado, confirmando a senha.
 * 1. O Better Auth apaga o usuário; as tabelas de domínio saem em cascata a partir de `user`.
 * 2. Depois, os arquivos sob `usuarios/{id}/`. Se isso falhar, a conta já foi excluída:
 *    o erro vai para o log sem dados pessoais e `npm run storage:limpar-orfaos` limpa depois.
 * @param {{ senha: string, cabecalhos: Headers }} dados `cabecalhos` traz o cookie da sessão.
 */
export async function excluirConta({ senha, cabecalhos }) {
  const { usuarioId } = await verificarSessao();
  // Sem senha, o Better Auth aceitaria qualquer sessão recente. Aqui ela é sempre exigida.
  if (!senha) {
    throw new ErroDeNegocio("Informe sua senha.", { campo: "senha" });
  }

  try {
    await auth.api.deleteUser({
      body: { password: senha },
      headers: cabecalhos,
    });
  } catch (erro) {
    if (erro instanceof APIError && erro.body?.code === "INVALID_PASSWORD") {
      throw new ErroDeNegocio("Senha incorreta.", { campo: "senha" });
    }
    throw erro;
  }

  try {
    await storage().apagarPrefixo(prefixoDoUsuario(usuarioId));
  } catch (erro) {
    // Só o tipo do erro: a mensagem pode conter a chave, que tem o id do usuário.
    console.error(
      "Conta excluída, mas a limpeza de arquivos falhou. Rode storage:limpar-orfaos.",
      { erro: erro?.name, codigo: erro?.code },
    );
  }
}
