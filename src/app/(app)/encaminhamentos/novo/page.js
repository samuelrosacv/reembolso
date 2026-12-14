import Link from "next/link";
import { listarPacientes } from "@/lib/dal/pacientes";
import { hojeISO } from "@/lib/dominio/datas";
import { FormularioNovoEncaminhamento } from "./FormularioNovoEncaminhamento";

export const metadata = { title: "Novo encaminhamento" };

export default async function PaginaNovoEncaminhamento({ searchParams }) {
  const [{ paciente }, pacientes] = await Promise.all([
    searchParams,
    listarPacientes(),
  ]);
  const inicial = pacientes.some((p) => p.id === paciente)
    ? paciente
    : pacientes[0].id;

  return (
    <>
      <Link className="voltar" href="/encaminhamentos">
        ← Encaminhamentos
      </Link>
      <div className="cabecalho-pagina">
        <h1>Novo encaminhamento</h1>
      </div>
      <FormularioNovoEncaminhamento
        pacientes={pacientes}
        pacienteInicial={inicial}
        hoje={hojeISO()}
      />
    </>
  );
}
