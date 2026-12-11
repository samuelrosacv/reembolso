import Link from "next/link";
import { verificarSessao } from "@/lib/dal/sessao";
import { FormularioProfissional } from "../FormularioProfissional";

export const metadata = { title: "Novo profissional" };

export default async function PaginaNovoProfissional() {
  await verificarSessao();
  return (
    <>
      <Link className="voltar" href="/profissionais">
        ← Profissionais
      </Link>
      <div className="cabecalho-pagina">
        <h1>Novo profissional</h1>
      </div>
      <FormularioProfissional />
    </>
  );
}
