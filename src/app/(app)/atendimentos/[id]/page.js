import Link from "next/link";
import { notFound } from "next/navigation";
import { AcoesStatus } from "@/components/AcoesStatus";
import { SeloStatus } from "@/components/SeloStatus";
import {
  listarSessoesIrmas,
  obterAtendimento,
  sugerirValorReembolsado,
} from "@/lib/dal/atendimentos";
import { cobreData } from "@/lib/dominio/encaminhamentos";
import {
  dataNoFuso,
  formatarData,
  formatarDataHora,
  hojeISO,
} from "@/lib/dominio/datas";
import { formatarReais } from "@/lib/dominio/dinheiro";
import {
  ROTULOS_DOCUMENTO,
  ROTULOS_STATUS,
  TRANSICOES,
  acoesPossiveis,
  pendenciasDaAcao,
} from "@/lib/dominio/status";
import { formatarTelefone, linkWhatsApp } from "@/lib/dominio/telefone";
import { AnexarDocumentos } from "./AnexarDocumentos";
import { BotaoRemoverDocumento } from "./BotaoRemoverDocumento";
import estilos from "./atendimento.module.css";

export const metadata = { title: "Atendimento" };

export default async function PaginaAtendimento({ params }) {
  const { id } = await params;
  const [a, irmas] = await Promise.all([
    obterAtendimento(id),
    listarSessoesIrmas(id),
  ]);
  if (!a) notFound();

  const dataSessao = dataNoFuso(a.sessaoEm);
  const encaminhamentoForaDaData =
    a.encaminhamento && !cobreData(a.encaminhamento, dataSessao);

  const acoes = acoesPossiveis(a.status).map((acao) => ({
    acao,
    rotulo: TRANSICOES[acao].rotulo,
    pendencias: pendenciasDaAcao(a, acao),
  }));
  const valorSugerido = acoes.some((x) => x.acao === "creditar")
    ? await sugerirValorReembolsado(a.id)
    : null;
  const etapas = [
    ["Pago em", a.pagoEm && formatarData(a.pagoEm)],
    ["Protocolo", a.protocolo],
    ["Solicitado em", a.solicitadoEm && formatarData(a.solicitadoEm)],
    ["Creditado em", a.creditadoEm && formatarData(a.creditadoEm)],
    ["Motivo da negativa", a.motivoNegativa],
  ].filter(([, valor]) => valor);

  return (
    <>
      <Link className="voltar" href="/atendimentos">
        ← Atendimentos
      </Link>
      <div className="cabecalho-pagina">
        <h1>Sessão de {formatarDataHora(a.sessaoEm)}</h1>
        <span role="status">
          <SeloStatus status={a.status} />
        </span>
      </div>

      <section className="painel" aria-labelledby="titulo-dados">
        <div className="cabecalho-pagina">
          <h2 id="titulo-dados">Dados</h2>
          <Link
            className="botao botao-secundario"
            href={`/atendimentos/${a.id}/editar`}
          >
            Editar
          </Link>
        </div>
        <dl className="dados">
          <div>
            <dt>Paciente</dt>
            <dd>{a.paciente.nome}</dd>
          </div>
          <div>
            <dt>Profissional</dt>
            <dd>
              {a.profissional.nome}
              <br />
              <small>{a.profissional.especialidade}</small>
              {a.profissional.telefone && (
                <>
                  <br />
                  <a
                    href={linkWhatsApp(a.profissional.telefone)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp {formatarTelefone(a.profissional.telefone)}
                  </a>
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>Valor pago</dt>
            <dd>{formatarReais(a.valorPagoCentavos)}</dd>
          </div>
          <div>
            <dt>Encaminhamento</dt>
            <dd>
              {a.encaminhamento ? (
                <Link href={`/encaminhamentos/${a.encaminhamento.id}`}>
                  {a.encaminhamento.especialidade} · até{" "}
                  {formatarData(a.encaminhamento.validoAte)}
                </Link>
              ) : (
                "Nenhum"
              )}
              {encaminhamentoForaDaData && (
                <p className="erro">
                  Este encaminhamento não cobre a data da sessão.
                </p>
              )}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{ROTULOS_STATUS[a.status]}</dd>
          </div>
          {etapas.map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt>{rotulo}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
          {a.reembolso && (
            <div>
              <dt>Valor reembolsado</dt>
              <dd>
                {formatarReais(a.valorReembolsadoCentavos)} (
                {a.reembolso.percentual}% reembolsado)
                {a.reembolso.diferencaCentavos > 0 && (
                  <>
                    <br />
                    <small>
                      Diferença não reembolsada:{" "}
                      {formatarReais(a.reembolso.diferencaCentavos)}
                    </small>
                  </>
                )}
              </dd>
            </div>
          )}
        </dl>
        {a.observacoes && (
          <p>
            <strong>Observações:</strong> {a.observacoes}
          </p>
        )}
      </section>

      <section
        className={`painel ${estilos.etapas}`}
        aria-labelledby="titulo-etapas"
      >
        <h2 id="titulo-etapas" tabIndex={-1}>
          Etapas do reembolso
        </h2>
        <AcoesStatus
          id={a.id}
          acoes={acoes}
          hoje={hojeISO()}
          valorSugerido={valorSugerido}
          desfazer={
            a.desfazer && { rotulo: TRANSICOES[a.desfazer.acao].rotulo }
          }
        />
      </section>

      <section
        className={`painel ${estilos.documentos}`}
        aria-labelledby="titulo-documentos"
      >
        <h2 id="titulo-documentos">Documentos</h2>
        {Object.entries(ROTULOS_DOCUMENTO).map(([tipo, rotulo]) => {
          const docs = a.documentos.filter((d) => d.tipo === tipo);
          return (
            <div key={tipo}>
              <h3>{rotulo}</h3>
              {docs.length === 0 ? (
                <p className="ajuda">Nenhum anexado.</p>
              ) : (
                <ul className="lista">
                  {docs.map((d) => (
                    <li key={d.id} className="item">
                      <div>
                        <a
                          href={`/api/documentos/${d.id}`}
                          target="_blank"
                          rel="noopener"
                        >
                          {d.nomeOriginal}
                        </a>
                        {d.outrasSessoes > 0 && (
                          <p className="item-detalhe">
                            Também em {d.outrasSessoes} outra(s) sessão(ões)
                          </p>
                        )}
                      </div>
                      <BotaoRemoverDocumento
                        atendimentoId={a.id}
                        documento={d}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        <AnexarDocumentos
          atendimentoId={a.id}
          sessoesIrmas={irmas.map((s) => ({
            id: s.id,
            rotulo: `${formatarDataHora(s.sessaoEm)} · ${ROTULOS_STATUS[s.status]}`,
          }))}
        />
      </section>
    </>
  );
}
