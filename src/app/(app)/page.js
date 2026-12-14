import Link from "next/link";
import { SeloEncaminhamento } from "@/components/SeloEncaminhamento";
import { obterPainel } from "@/lib/dal/painel";
import { obterUsuario } from "@/lib/dal/sessao";
import { formatarData } from "@/lib/dominio/datas";
import { formatarReais } from "@/lib/dominio/dinheiro";
import { situacaoEncaminhamento } from "@/lib/dominio/encaminhamentos";
import { ROTULOS_STATUS } from "@/lib/dominio/status";
import estilos from "./painel.module.css";

export const metadata = { title: "Painel" };

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** CA15: "20 dias", "1 dia", "hoje". */
const diasAberto = (dias) =>
  dias === 0 ? "hoje" : plural(dias, "dia", "dias");

export default async function PaginaPainel() {
  const [usuario, painel] = await Promise.all([obterUsuario(), obterPainel()]);

  return (
    <>
      <h1>Olá, {usuario.nome.split(" ")[0]}</h1>

      <section className={estilos.secao} aria-labelledby="titulo-pendencias">
        <h2 id="titulo-pendencias">Pendências</h2>
        <ul className={estilos.cartoes}>
          {painel.grupos.map((g) => (
            <li key={g.status}>
              <Link
                className={estilos.cartao}
                href={`/atendimentos?status=${g.status}`}
              >
                <span className={estilos.rotulo}>
                  {ROTULOS_STATUS[g.status]}
                </span>
                <span className={estilos.numero}>{g.quantidade}</span>
                <span className={estilos.valor}>
                  {formatarReais(g.valorCentavos)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section
        className={`painel ${estilos.secao}`}
        aria-labelledby="titulo-totais"
      >
        <h2 id="titulo-totais">Reembolsos</h2>
        <dl className="dados">
          <div>
            <dt>A receber</dt>
            <dd>{formatarReais(painel.aReceberCentavos)}</dd>
          </div>
          <div>
            <dt>Reembolsado no mês</dt>
            <dd>{formatarReais(painel.reembolsadoMesCentavos)}</dd>
          </div>
          <div>
            <dt>Reembolsado no ano</dt>
            <dd>{formatarReais(painel.reembolsadoAnoCentavos)}</dd>
          </div>
        </dl>
      </section>

      <section
        className={`painel ${estilos.secao}`}
        aria-labelledby="titulo-protocolos"
      >
        <h2 id="titulo-protocolos">Aguardando reembolso</h2>
        {painel.protocolos.length === 0 ? (
          <p className="vazio">Nenhum pedido aberto na operadora.</p>
        ) : (
          <ul className="lista">
            {painel.protocolos.map((p) => (
              <li key={p.id} className="item">
                <div>
                  <p className="item-titulo">
                    <Link href={`/atendimentos/${p.id}`}>
                      Protocolo {p.protocolo}
                    </Link>
                  </p>
                  <p className="item-detalhe">
                    {p.pacienteNome} · {p.profissionalNome} ·{" "}
                    {formatarReais(p.valorPagoCentavos)}
                    <br />
                    Solicitado em {formatarData(p.solicitadoEm)}
                  </p>
                </div>
                <span className={p.dias > 30 ? "selo selo-alerta" : "selo"}>
                  {diasAberto(p.dias)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className={`painel ${estilos.secao}`}
        aria-labelledby="titulo-vencimentos"
      >
        <h2 id="titulo-vencimentos">Encaminhamentos a vencer</h2>
        {painel.encaminhamentosAVencer.length === 0 ? (
          <p className="vazio">Nenhum vence nos próximos 15 dias.</p>
        ) : (
          <ul className="lista">
            {painel.encaminhamentosAVencer.map((e) => (
              <li key={e.id} className="item">
                <div>
                  <p className="item-titulo">
                    <Link href={`/encaminhamentos/${e.id}`}>
                      {e.especialidade} · {e.pacienteNome}
                    </Link>
                  </p>
                  <p className="item-detalhe">
                    Válido até {formatarData(e.validoAte)}
                  </p>
                </div>
                <SeloEncaminhamento
                  situacao={situacaoEncaminhamento(e.validoAte)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
