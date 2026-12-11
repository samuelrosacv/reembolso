import Link from "next/link";
import { CampoSelecao } from "@/components/Campo";
import { SeloEncaminhamento } from "@/components/SeloEncaminhamento";
import { listarEncaminhamentos } from "@/lib/dal/encaminhamentos";
import { listarPacientes } from "@/lib/dal/pacientes";
import { formatarData } from "@/lib/dominio/datas";

export const metadata = { title: "Encaminhamentos" };

export default async function PaginaEncaminhamentos({ searchParams }) {
  const { paciente = "" } = await searchParams;
  const [pacientes, lista] = await Promise.all([
    listarPacientes(),
    listarEncaminhamentos({ pacienteId: paciente || undefined }),
  ]);

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Encaminhamentos</h1>
        <Link
          className="botao"
          href={
            paciente
              ? `/encaminhamentos/novo?paciente=${paciente}`
              : "/encaminhamentos/novo"
          }
        >
          Novo encaminhamento
        </Link>
      </div>

      {pacientes.length > 1 && (
        <form className="filtros" method="get">
          <CampoSelecao
            id="paciente"
            rotulo="Paciente"
            vazio="Todos"
            opcoes={pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))}
            defaultValue={paciente}
          />
          <button className="botao botao-secundario" type="submit">
            Filtrar
          </button>
        </form>
      )}

      {lista.length === 0 ? (
        <p className="vazio">Nenhum encaminhamento cadastrado.</p>
      ) : (
        <ul className="lista">
          {lista.map((e) => (
            <li key={e.id} className="item">
              <div>
                <p className="item-titulo">
                  {e.especialidade} · {e.pacienteNome}
                </p>
                <p className="item-detalhe">
                  Emitido em {formatarData(e.emitidoEm)} · válido até{" "}
                  {formatarData(e.validoAte)}
                </p>
              </div>
              <div className="acoes">
                <SeloEncaminhamento situacao={e.situacao} />
                <Link
                  href={`/encaminhamentos/${e.id}`}
                  aria-label={`Abrir encaminhamento de ${e.especialidade} de ${e.pacienteNome}`}
                >
                  Abrir
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
