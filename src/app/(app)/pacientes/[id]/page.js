import Link from "next/link";
import { notFound } from "next/navigation";
import { removerPaciente } from "@/actions/pacientes";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { obterPaciente } from "@/lib/dal/pacientes";
import { FormularioPaciente } from "../FormularioPaciente";

export const metadata = { title: "Editar paciente" };

export default async function PaginaPaciente({ params }) {
  const { id } = await params;
  const paciente = await obterPaciente(id);
  if (!paciente) notFound();

  return (
    <>
      <Link className="voltar" href="/pacientes">
        ← Pacientes
      </Link>
      <div className="cabecalho-pagina">
        <h1>{paciente.nome}</h1>
      </div>
      <div className="painel">
        <FormularioPaciente paciente={paciente} />
      </div>
      {paciente.parentesco !== "titular" && (
        <div className="painel">
          <BotaoExcluir
            acao={removerPaciente.bind(null, paciente.id)}
            confirmacao={`Excluir ${paciente.nome}?`}
          >
            Excluir dependente
          </BotaoExcluir>
        </div>
      )}
    </>
  );
}
