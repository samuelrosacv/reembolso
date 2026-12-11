import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";

// Rotas acessíveis sem sessão.
const PUBLICAS = ["/entrar", "/cadastro"];

/**
 * Checagem otimista: só olha se existe o cookie de sessão, sem consultar o banco.
 * A verificação real acontece na DAL (verificarSessao), como recomenda a doc do Next.
 *
 * Não redireciona quem tem cookie para fora de /entrar: um cookie vencido criaria um laço
 * (/entrar → / → /entrar). As páginas públicas checam a sessão de verdade e redirecionam.
 */
export function proxy(request) {
  const { pathname } = request.nextUrl;
  const temSessao = Boolean(getSessionCookie(request));
  const publica = PUBLICAS.includes(pathname);

  if (!temSessao && !publica) {
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Fora do proxy: API de autenticação, arquivos do Next e arquivos estáticos.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
