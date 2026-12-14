import Link from "next/link";
import { listarPacientes } from "@/lib/dal/pacientes";
import { PARENTESCOS } from "@/lib/validacao/pacientes";

export const metadata = { title: "Pacientes" };

export default async function PaginaPacientes() {
  const pacientes = await listarPacientes();

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Pacientes</h1>
        <Link className="botao" href="/pacientes/novo">
          Adicionar dependente
        </Link>
      </div>
      <ul className="lista">
        {pacientes.map((p) => (
          <li key={p.id} className="item">
            <div>
              <p className="item-titulo">{p.nome}</p>
              <p className="item-detalhe">{PARENTESCOS[p.parentesco]}</p>
            </div>
            <Link href={`/pacientes/${p.id}`} aria-label={`Editar ${p.nome}`}>
              Editar
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
