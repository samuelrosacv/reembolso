"use client";

import { useActionState } from "react";
import { salvarEncaminhamento } from "@/actions/encaminhamentos";
import { AlertaErro, Campo, CampoAreaTexto } from "@/components/Campo";

export function FormularioEdicaoEncaminhamento({ encaminhamento, hoje }) {
  const [estado, acao, enviando] = useActionState(
    salvarEncaminhamento.bind(null, encaminhamento.id),
    {},
  );
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? encaminhamento;

  return (
    <form action={acao} className="formulario" noValidate>
      <h2>Editar dados</h2>
      <AlertaErro mensagem={estado.mensagem} />
      <Campo
        id="especialidade"
        rotulo="Especialidade"
        required
        defaultValue={valores.especialidade}
        erro={erros.especialidade}
      />
      <div className="linha-campos">
        <Campo
          id="emitidoEm"
          rotulo="Data de emissão"
          type="date"
          required
          max={hoje}
          defaultValue={valores.emitidoEm}
          erro={erros.emitidoEm}
        />
        <Campo
          id="validoAte"
          rotulo="Válido até"
          type="date"
          required
          defaultValue={valores.validoAte}
          erro={erros.validoAte}
        />
      </div>
      <CampoAreaTexto
        id="observacoes"
        rotulo="Observações (opcional)"
        defaultValue={valores.observacoes ?? ""}
        erro={erros.observacoes}
      />
      <div className="acoes">
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar alterações"}
        </button>
        {estado.sucesso && (
          <p className="mensagem-sucesso" role="status">
            {estado.sucesso}
          </p>
        )}
      </div>
    </form>
  );
}
