"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { mudarStatusEmLote } from "@/actions/status";
import {
  ROTULOS_STATUS,
  TRANSICOES,
  acoesPossiveis,
} from "@/lib/dominio/status";
import { AlertaErro } from "./Campo";
import { CamposEtapa } from "./CamposEtapa";
import { SeloStatus } from "./SeloStatus";
import estilos from "./SelecaoLote.module.css";

// O lote serve para avançar; cancelar continua um a um, no detalhe.
const acoesDoLote = (status) =>
  acoesPossiveis(status).filter((acao) => acao !== "cancelar");

function Resumo({ resultado, rotulos }) {
  const { avancados, pulados } = resultado;
  return (
    <div className="painel" role="status">
      <p>
        {avancados.length === 1
          ? "1 atendimento avançou."
          : `${avancados.length} atendimentos avançaram.`}
      </p>
      {pulados.length > 0 && (
        <>
          <p>Ficaram de fora:</p>
          <ul>
            {pulados.map((p) => (
              <li key={p.id}>
                <Link href={`/atendimentos/${p.id}`}>{rotulos[p.id]}</Link>:{" "}
                {p.motivo}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * Lista de atendimentos com seleção em lote (RF31): marcar vários do mesmo status,
 * escolher a ação, informar os dados comuns e ver quem avançou e quem ficou de fora.
 * @param {{ itens: { id: string, status: string, titulo: string, detalhe: string, parcial?: number | null }[], hoje: string }} props
 */
export function SelecaoLote({ itens, hoje }) {
  const [marcados, setMarcados] = useState([]);
  const [acaoEscolhida, setAcaoEscolhida] = useState("");
  const [estado, executar, enviando] = useActionState(
    async (anterior, formData) => {
      const novo = await mudarStatusEmLote(anterior, formData);
      // Depois de aplicar, a seleção recomeça.
      if (novo.resultado) setMarcados([]);
      return novo;
    },
    {},
  );

  const status = itens.find((i) => i.id === marcados[0])?.status;
  const acoes = status ? acoesDoLote(status) : [];
  const acao = acoes.includes(acaoEscolhida) ? acaoEscolhida : acoes[0];
  const rotulos = Object.fromEntries(itens.map((i) => [i.id, i.titulo]));

  function alternar(id, marcado) {
    setMarcados((atual) =>
      marcado ? [...atual, id] : atual.filter((x) => x !== id),
    );
  }

  return (
    <form action={executar} className={estilos.lote}>
      {estado.resultado && (
        <Resumo resultado={estado.resultado} rotulos={rotulos} />
      )}
      <ul className="lista">
        {itens.map((i) => {
          const selecionavel =
            acoesDoLote(i.status).length > 0 &&
            (!status || status === i.status);
          return (
            <li key={i.id} className={`item ${estilos.item}`}>
              <input
                type="checkbox"
                name="ids"
                value={i.id}
                className={estilos.caixa}
                checked={marcados.includes(i.id)}
                disabled={!selecionavel}
                onChange={(e) => alternar(i.id, e.target.checked)}
                aria-label={`Selecionar sessão de ${i.titulo}`}
              />
              <div className={estilos.texto}>
                <p className="item-titulo">
                  <Link href={`/atendimentos/${i.id}`}>{i.titulo}</Link>
                </p>
                <p className="item-detalhe">{i.detalhe}</p>
                <div className="acoes">
                  <SeloStatus status={i.status} />
                  {i.parcial != null && (
                    <span className="selo selo-alerta">
                      Parcial · {i.parcial}%
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {marcados.length > 0 && acao && (
        <section
          className={`painel ${estilos.barra}`}
          aria-labelledby="titulo-lote"
        >
          <h2 id="titulo-lote">
            {marcados.length} selecionado(s) · {ROTULOS_STATUS[status]}
          </h2>
          {acoes.length > 1 ? (
            <div className="campo">
              <label htmlFor="lote-acao">Ação</label>
              <select
                id="lote-acao"
                name="acao"
                value={acao}
                onChange={(e) => setAcaoEscolhida(e.target.value)}
              >
                {acoes.map((a) => (
                  <option key={a} value={a}>
                    {TRANSICOES[a].rotulo}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <input type="hidden" name="acao" value={acao} />
          )}
          <CamposEtapa
            key={acao}
            acao={acao}
            prefixo="lote"
            hoje={hoje}
            estado={estado.resultado ? {} : estado}
          />
          <AlertaErro mensagem={estado.mensagem} />
          <div className="acoes">
            <button type="submit" className="botao" disabled={enviando}>
              {TRANSICOES[acao].rotulo} ({marcados.length})
            </button>
            <button
              type="button"
              className="botao botao-secundario"
              onClick={() => setMarcados([])}
            >
              Limpar seleção
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
