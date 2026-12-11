import Link from "next/link";
import { verificarSessao } from "@/lib/dal/sessao";
import { FormularioPaciente } from "../FormularioPaciente";

export const metadata = { title: "Novo dependente" };

export default async function PaginaNovoPaciente() {
  await verificarSessao();
  return (
    <>
      <Link className="voltar" href="/pacientes">
        ← Pacientes
      </Link>
      <div className="cabecalho-pagina">
        <h1>Novo dependente</h1>
      </div>
      <FormularioPaciente />
    </>
  );
}
