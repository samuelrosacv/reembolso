import Link from "next/link";
import { FiltrosAtendimentos } from "@/components/FiltrosAtendimentos";
import { SelecaoLote } from "@/components/SelecaoLote";
import { listarAtendimentos, totaisAtendimentos } from "@/lib/dal/atendimentos";
import { listarPacientes } from "@/lib/dal/pacientes";
import { listarProfissionais } from "@/lib/dal/profissionais";
import { formatarDataHora, hojeISO } from "@/lib/dominio/datas";
import { formatarReais, resumoReembolso } from "@/lib/dominio/dinheiro";
import { lerFiltros } from "@/lib/validacao/filtros";

export const metadata = { title: "Atendimentos" };

/** RF35, RF36: lista filtrada, com totais e seleção em lote (RF31). */
export default async function PaginaAtendimentos({ searchParams }) {
  const filtros = lerFiltros(await searchParams);
  const [lista, totais, pacientes, profissionais] = await Promise.all([
    listarAtendimentos(filtros),
    totaisAtendimentos(filtros),
    listarPacientes(),
    listarProfissionais(),
  ]);
  const filtrando = Object.keys(filtros).length > 0;

  const itens = lista.map((a) => {
    const reembolsado = a.valorReembolsadoCentavos;
    const { percentual } =
      reembolsado == null
        ? {}
        : resumoReembolso(a.valorPagoCentavos, reembolsado);
    return {
      id: a.id,
      status: a.status,
      titulo: formatarDataHora(a.sessaoEm),
      detalhe: [
        a.pacienteNome,
        a.profissionalNome,
        `pago ${formatarReais(a.valorPagoCentavos)}`,
        reembolsado != null && `reembolsado ${formatarReais(reembolsado)}`,
      ]
        .filter(Boolean)
        .join(" · "),
      parcial: percentual < 100 ? percentual : null,
    };
  });

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Atendimentos</h1>
        <Link className="botao" href="/atendimentos/novo">
          Novo atendimento
        </Link>
      </div>

      <FiltrosAtendimentos
        filtros={filtros}
        pacientes={pacientes}
        profissionais={profissionais}
      />

      {lista.length === 0 ? (
        <p className="vazio">
          {filtrando
            ? "Nenhum atendimento encontrado com esses filtros."
            : "Nenhum atendimento registrado."}
        </p>
      ) : (
        <>
          <p className="ajuda" aria-live="polite">
            {totais.quantidade === 1
              ? "1 atendimento"
              : `${totais.quantidade} atendimentos`}{" "}
            · pago {formatarReais(totais.totalPagoCentavos)} · reembolsado{" "}
            {formatarReais(totais.totalReembolsadoCentavos)}
          </p>
          <p className="ajuda">
            Marque sessões no mesmo status para avançá-las juntas.
          </p>
          <SelecaoLote itens={itens} hoje={hojeISO()} />
        </>
      )}
    </>
  );
}
