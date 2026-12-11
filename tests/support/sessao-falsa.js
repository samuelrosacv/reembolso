// Substitui @/lib/dal/sessao nos testes de integração, que rodam sem requisição HTTP.
// Uso no arquivo de teste:
//   vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let atual = null;

/** Define o usuário "logado" nas próximas chamadas à DAL. */
export function entrarComo(usuario) {
  atual = usuario;
}

export async function obterSessao() {
  return atual
    ? { user: { id: atual.id, name: atual.nome, email: atual.email } }
    : null;
}

export async function verificarSessao() {
  if (!atual)
    throw new Error("NEXT_REDIRECT /entrar (teste sem usuário logado)");
  return { usuarioId: atual.id };
}

export async function obterUsuario() {
  if (!atual)
    throw new Error("NEXT_REDIRECT /entrar (teste sem usuário logado)");
  return { ...atual };
}
