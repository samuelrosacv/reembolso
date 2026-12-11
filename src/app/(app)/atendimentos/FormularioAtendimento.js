"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { salvarAtendimento } from "@/actions/atendimentos";
import {
  AlertaErro,
  Campo,
  CampoAreaTexto,
  CampoSelecao,
} from "@/components/Campo";
import { CampoDinheiro, reaisParaCampo } from "@/components/CamposMascarados";
import { formatarData, paraEntradaLocal } from "@/lib/dominio/datas";
import { sugerirEncaminhamentos } from "@/lib/dominio/encaminhamentos";

/** CA08: aviso quando o encaminhamento escolhido não cobre a data da sessão. */
function avisoEncaminhamento(encaminhamento, dataSessao) {
  if (!encaminhamento || !dataSessao) return null;
  if (encaminhamento.validoAte < dataSessao) {
    return `Atenção: este encaminhamento venceu em ${formatarData(encaminhamento.validoAte)}.`;
  }
  if (encaminhamento.emitidoEm > dataSessao) {
    return `Atenção: este encaminhamento foi emitido em ${formatarData(encaminhamento.emitidoEm)}, depois da sessão.`;
  }
  return null;
}

const rotuloEncaminhamento = (e) =>
  `${e.especialidade} · até ${formatarData(e.validoAte)}`;

/**
 * Cria ou edita um atendimento (RF17, RF19, RF23).
 * Sugere o valor do profissional (CA03) e os encaminhamentos válidos do paciente (RF14).
 */
export function FormularioAtendimento({
  atendimento,
  pacientes,
  profissionais,
  encaminhamentos,
  editavel = true,
}) {
  const [estado, acao, enviando] = useActionState(
    salvarAtendimento.bind(null, {
      id: atendimento?.id ?? null,
      soObservacoes: !editavel,
    }),
    {},
  );
  const erros = estado.erros ?? {};
  const inicial = estado.valores ?? {
    pacienteId: atendimento?.pacienteId ?? pacientes[0]?.id ?? "",
    profissionalId: atendimento?.profissionalId ?? "",
    sessaoEm: atendimento
      ? paraEntradaLocal(new Date(atendimento.sessaoEm))
      : "",
    valorPagoCentavos: reaisParaCampo(atendimento?.valorPagoCentavos),
    encaminhamentoId: atendimento?.encaminhamentoId ?? "",
    observacoes: atendimento?.observacoes ?? "",
  };

  const [pacienteId, setPacienteId] = useState(inicial.pacienteId);
  const [profissionalId, setProfissionalId] = useState(inicial.profissionalId);
  const [sessaoEm, setSessaoEm] = useState(inicial.sessaoEm);
  const [valor, setValor] = useState(inicial.valorPagoCentavos);
  const [valorSugerido, setValorSugerido] = useState(null);
  const [encaminhamentoId, setEncaminhamentoId] = useState(
    inicial.encaminhamentoId,
  );

  const profissional = profissionais.find((p) => p.id === profissionalId);
  const dataSessao = sessaoEm.slice(0, 10); // "AAAA-MM-DD" no horário de SP
  const { sugeridos, outros } = sugerirEncaminhamentos(encaminhamentos, {
    pacienteId,
    especialidade: profissional?.especialidade,
    dataSessao,
  });
  const escolhido = [...sugeridos, ...outros].find(
    (e) => e.id === encaminhamentoId,
  );
  const aviso = avisoEncaminhamento(escolhido, dataSessao);

  function trocarProfissional(id) {
    setProfissionalId(id);
    // CA03: preenche com o valor padrão, sem apagar um valor digitado pelo usuário.
    const padrao = reaisParaCampo(
      profissionais.find((p) => p.id === id)?.valorPadraoCentavos,
    );
    if (padrao && (!valor || valor === valorSugerido)) {
      setValor(padrao);
      setValorSugerido(padrao);
    }
  }

  function trocarPaciente(id) {
    setPacienteId(id);
    setEncaminhamentoId(""); // encaminhamentos são de um paciente só
  }

  if (!editavel) {
    return (
      <form action={acao} className="formulario" noValidate>
        <p className="ajuda">
          O reembolso já foi pedido: agora só as observações podem mudar.
        </p>
        <AlertaErro mensagem={estado.mensagem} />
        <CampoAreaTexto
          id="observacoes"
          rotulo="Observações"
          defaultValue={inicial.observacoes}
          erro={erros.observacoes}
        />
        <Botoes
          enviando={enviando}
          voltar={`/atendimentos/${atendimento.id}`}
        />
      </form>
    );
  }

  return (
    <form action={acao} className="formulario" noValidate>
      <AlertaErro mensagem={estado.mensagem} />
      <CampoSelecao
        id="pacienteId"
        rotulo="Paciente"
        required
        opcoes={pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        value={pacienteId}
        onChange={(e) => trocarPaciente(e.target.value)}
        erro={erros.pacienteId}
      />
      <CampoSelecao
        id="profissionalId"
        rotulo="Profissional"
        required
        vazio={
          profissionais.length
            ? "Escolha…"
            : "Cadastre um profissional primeiro"
        }
        opcoes={profissionais.map((p) => ({
          valor: p.id,
          rotulo: `${p.nome} · ${p.especialidade}${p.ativo ? "" : " (inativo)"}`,
        }))}
        value={profissionalId}
        onChange={(e) => trocarProfissional(e.target.value)}
        erro={erros.profissionalId}
      />
      <div className="linha-campos">
        <Campo
          id="sessaoEm"
          rotulo="Data e hora da sessão"
          type="datetime-local"
          required
          value={sessaoEm}
          onChange={(e) => setSessaoEm(e.target.value)}
          erro={erros.sessaoEm}
        />
        <CampoDinheiro
          id="valorPagoCentavos"
          rotulo="Valor pago (R$)"
          required
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onBlur={undefined}
          erro={erros.valorPagoCentavos}
        />
      </div>

      <div className="campo">
        <label htmlFor="encaminhamentoId">Encaminhamento (opcional)</label>
        <select
          id="encaminhamentoId"
          name="encaminhamentoId"
          value={encaminhamentoId}
          onChange={(e) => setEncaminhamentoId(e.target.value)}
          aria-describedby="encaminhamentoId-aviso"
        >
          <option value="">Sem encaminhamento</option>
          {sugeridos.length > 0 && (
            <optgroup label="Sugeridos">
              {sugeridos.map((e) => (
                <option key={e.id} value={e.id}>
                  {rotuloEncaminhamento(e)}
                </option>
              ))}
            </optgroup>
          )}
          {outros.length > 0 && (
            <optgroup label="Outros deste paciente">
              {outros.map((e) => (
                <option key={e.id} value={e.id}>
                  {rotuloEncaminhamento(e)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <p
          id="encaminhamentoId-aviso"
          className={aviso || erros.encaminhamentoId ? "erro" : "ajuda"}
        >
          {erros.encaminhamentoId ??
            aviso ??
            (sugeridos.length
              ? `${sugeridos.length} encaminhamento(s) válido(s) para esta sessão.`
              : "Nenhum encaminhamento válido para esta sessão.")}
        </p>
      </div>

      <CampoAreaTexto
        id="observacoes"
        rotulo="Observações (opcional)"
        defaultValue={inicial.observacoes}
        erro={erros.observacoes}
      />
      <Botoes
        enviando={enviando}
        voltar={
          atendimento ? `/atendimentos/${atendimento.id}` : "/atendimentos"
        }
      />
    </form>
  );
}

function Botoes({ enviando, voltar }) {
  return (
    <div className="acoes">
      <button className="botao" type="submit" disabled={enviando}>
        {enviando ? "Salvando…" : "Salvar"}
      </button>
      <Link className="botao botao-secundario" href={voltar}>
        Cancelar
      </Link>
    </div>
  );
}
