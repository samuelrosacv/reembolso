"use client";

import { useActionState } from "react";
import { desfazerMudanca, mudarStatus } from "@/actions/status";
import { AlertaErro } from "./Campo";
import { CamposEtapa, FaltandoGeral } from "./CamposEtapa";

// Ações que não avançam o reembolso e pedem confirmação.
const CONFIRMAR = {
  cancelar: "Cancelar esta sessão? Ela não vai gerar reembolso.",
  negar: "Marcar o pedido como negado pela operadora?",
};

// Depois de uma mudança, o formulário dá lugar a outro. O foco vai para o título da
// seção, e o novo status é anunciado pelo selo do cabeçalho (role="status").
const focarEtapas = () => document.getElementById("titulo-etapas")?.focus();

function FormularioAcao({ id, acao, rotulo, pendencias, hoje, valorSugerido }) {
  const [estado, executar, enviando] = useActionState(
    async (anterior, formData) => {
      const novo = await mudarStatus({ id, acao }, anterior, formData);
      if (novo.ok) focarEtapas();
      return novo;
    },
    {},
  );
  const bloqueada = pendencias.length > 0;
  const secundaria = acao in CONFIRMAR;

  return (
    <form
      action={executar}
      className="formulario"
      aria-labelledby={`acao-${acao}`}
      onSubmit={(e) => {
        if (CONFIRMAR[acao] && !window.confirm(CONFIRMAR[acao]))
          e.preventDefault();
      }}
    >
      <h3 id={`acao-${acao}`}>{rotulo}</h3>
      {bloqueada && (
        <div className="faltando" id={`acao-${acao}-faltando`}>
          <p>Para avançar, falta:</p>
          <ul>
            {pendencias.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <CamposEtapa
        acao={acao}
        prefixo={acao}
        hoje={hoje}
        valorSugerido={valorSugerido}
        estado={estado}
      />
      <FaltandoGeral estado={estado} />
      <div className="acoes">
        <button
          type="submit"
          className={secundaria ? "botao botao-secundario" : "botao"}
          disabled={enviando || bloqueada}
          aria-describedby={bloqueada ? `acao-${acao}-faltando` : undefined}
        >
          {rotulo}
        </button>
      </div>
    </form>
  );
}

function BotaoDesfazer({ id, rotulo }) {
  const [estado, executar, enviando] = useActionState(async () => {
    const novo = await desfazerMudanca(id);
    if (!novo.mensagem) focarEtapas();
    return novo;
  }, {});
  return (
    <form
      action={executar}
      className="acoes"
      onSubmit={(e) => {
        const aviso = `Desfazer "${rotulo}"? Os dados informados nessa etapa serão apagados.`;
        if (!window.confirm(aviso)) e.preventDefault();
      }}
    >
      <button
        type="submit"
        className="botao botao-secundario"
        disabled={enviando}
      >
        Desfazer última mudança ({rotulo})
      </button>
      <AlertaErro mensagem={estado.mensagem} />
    </form>
  );
}

/**
 * Etapas do reembolso no detalhe do atendimento (RF25–RF30).
 * @param {{ id: string, acoes: { acao: string, rotulo: string, pendencias: string[] }[],
 *   hoje: string, valorSugerido?: number, desfazer?: { rotulo: string } }} props
 */
export function AcoesStatus({ id, acoes, hoje, valorSugerido, desfazer }) {
  return (
    <>
      {acoes.length === 0 && (
        <p className="ajuda">Não há próxima etapa para este atendimento.</p>
      )}
      {acoes.map((a) => (
        <FormularioAcao
          key={a.acao}
          id={id}
          hoje={hoje}
          valorSugerido={valorSugerido}
          {...a}
        />
      ))}
      {desfazer && <BotaoDesfazer id={id} rotulo={desfazer.rotulo} />}
    </>
  );
}
