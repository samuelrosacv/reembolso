import Link from "next/link";
import { SeloStatus } from "@/components/SeloStatus";
import { listarAtendimentos } from "@/lib/dal/atendimentos";
import { formatarDataHora } from "@/lib/dominio/datas";
import { formatarReais } from "@/lib/dominio/dinheiro";

export const metadata = { title: "Atendimentos" };

// Lista simples; filtros, totais e seleção em lote chegam nas fases 4 e 5.
export default async function PaginaAtendimentos() {
  const lista = await listarAtendimentos();

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Atendimentos</h1>
        <Link className="botao" href="/atendimentos/novo">
          Novo atendimento
        </Link>
      </div>
      {lista.length === 0 ? (
        <p className="vazio">Nenhum atendimento registrado.</p>
      ) : (
        <ul className="lista">
          {lista.map((a) => (
            <li key={a.id} className="item">
              <div>
                <p className="item-titulo">
                  <Link href={`/atendimentos/${a.id}`}>
                    {formatarDataHora(a.sessaoEm)}
                  </Link>
                </p>
                <p className="item-detalhe">
                  {a.pacienteNome} · {a.profissionalNome} ·{" "}
                  {formatarReais(a.valorPagoCentavos)}
                </p>
              </div>
              <SeloStatus status={a.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
