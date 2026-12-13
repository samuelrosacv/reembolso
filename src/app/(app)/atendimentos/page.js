import Link from "next/link";
import { SelecaoLote } from "@/components/SelecaoLote";
import { listarAtendimentos } from "@/lib/dal/atendimentos";
import { formatarDataHora, hojeISO } from "@/lib/dominio/datas";
import { formatarReais } from "@/lib/dominio/dinheiro";

export const metadata = { title: "Atendimentos" };

// Lista com seleção em lote (RF31); filtros e totais chegam na fase 5.
export default async function PaginaAtendimentos() {
  const lista = await listarAtendimentos();
  const itens = lista.map((a) => ({
    id: a.id,
    status: a.status,
    titulo: formatarDataHora(a.sessaoEm),
    detalhe: [
      a.pacienteNome,
      a.profissionalNome,
      formatarReais(a.valorPagoCentavos),
      a.valorReembolsadoCentavos != null &&
        `reembolsado ${formatarReais(a.valorReembolsadoCentavos)}`,
    ]
      .filter(Boolean)
      .join(" · "),
  }));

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
        <>
          <p className="ajuda">
            Marque sessões no mesmo status para avançá-las juntas.
          </p>
          <SelecaoLote itens={itens} hoje={hojeISO()} />
        </>
      )}
    </>
  );
}
