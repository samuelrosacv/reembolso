import Link from "next/link";
import { Suspense } from "react";
import { MenuUsuario } from "./MenuUsuario";
import estilos from "./app.module.css";

// A verificação de sessão NÃO fica aqui: layouts não renderizam de novo a cada navegação.
// Cada página chama a DAL, que verifica a sessão (ver plan.md, seção 7).
export default function LayoutApp({ children }) {
  return (
    <>
      <header className={estilos.topo}>
        <div className={estilos.barra}>
          <Link href="/" className={estilos.marca}>
            🩺 Reembolso
          </Link>
          <nav className={estilos.navegacao} aria-label="Principal">
            <Link href="/">Painel</Link>
            <Link href="/atendimentos">Atendimentos</Link>
            <Link href="/encaminhamentos">Encaminhamentos</Link>
            <Link href="/profissionais">Profissionais</Link>
            <Link href="/pacientes">Pacientes</Link>
          </nav>
          <Suspense fallback={null}>
            <MenuUsuario />
          </Suspense>
        </div>
      </header>
      <main className={estilos.conteudo}>{children}</main>
    </>
  );
}
