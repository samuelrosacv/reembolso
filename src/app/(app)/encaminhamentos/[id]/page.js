import Link from "next/link";
import { notFound } from "next/navigation";
import { removerEncaminhamento } from "@/actions/encaminhamentos";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { SeloEncaminhamento } from "@/components/SeloEncaminhamento";
import { obterEncaminhamento } from "@/lib/dal/encaminhamentos";
import { formatarData, hojeISO } from "@/lib/dominio/datas";
import { FormularioEdicaoEncaminhamento } from "./FormularioEdicaoEncaminhamento";

export const metadata = { title: "Encaminhamento" };

export default async function PaginaEncaminhamento({ params }) {
  const { id } = await params;
  const e = await obterEncaminhamento(id);
  if (!e) notFound();

  return (
    <>
      <Link className="voltar" href="/encaminhamentos">
        ← Encaminhamentos
      </Link>
      <div className="cabecalho-pagina">
        <h1>
          {e.especialidade} · {e.pacienteNome}
        </h1>
        <SeloEncaminhamento situacao={e.situacao} />
      </div>

      <div className="painel">
        <dl className="dados">
          <div>
            <dt>Paciente</dt>
            <dd>{e.pacienteNome}</dd>
          </div>
          <div>
            <dt>Emitido em</dt>
            <dd>{formatarData(e.emitidoEm)}</dd>
          </div>
          <div>
            <dt>Válido até</dt>
            <dd>{formatarData(e.validoAte)}</dd>
          </div>
          <div>
            <dt>Arquivo</dt>
            <dd>
              <a
                href={`/api/encaminhamentos/${e.id}/arquivo`}
                target="_blank"
                rel="noopener"
              >
                {e.arquivoNome}
              </a>
            </dd>
          </div>
        </dl>
      </div>

      <div className="painel">
        <FormularioEdicaoEncaminhamento encaminhamento={e} hoje={hojeISO()} />
      </div>

      <div className="painel">
        <BotaoExcluir
          acao={removerEncaminhamento.bind(null, e.id)}
          confirmacao="Excluir este encaminhamento e o arquivo dele?"
        >
          Excluir encaminhamento
        </BotaoExcluir>
      </div>
    </>
  );
}
