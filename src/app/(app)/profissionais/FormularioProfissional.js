"use client";

import Link from "next/link";
import { useActionState } from "react";
import { salvarProfissional } from "@/actions/profissionais";
import { AlertaErro, Campo, CampoCaixa } from "@/components/Campo";
import {
  CampoDinheiro,
  CampoTelefone,
  reaisParaCampo,
} from "@/components/CamposMascarados";
import { formatarTelefone } from "@/lib/dominio/telefone";

// Valores iniciais do formulário a partir do registro salvo.
const paraFormulario = (p) => ({
  nome: p.nome,
  especialidade: p.especialidade,
  conselho: p.conselho ?? "",
  registro: p.registro ?? "",
  telefone: p.telefone ? formatarTelefone(p.telefone) : "",
  valorPadraoCentavos: reaisParaCampo(p.valorPadraoCentavos),
  ativo: p.ativo ? "on" : undefined,
});

export function FormularioProfissional({ profissional }) {
  const [estado, acao, enviando] = useActionState(
    salvarProfissional.bind(null, profissional?.id ?? null),
    {},
  );
  const erros = estado.erros ?? {};
  const valores =
    estado.valores ??
    (profissional ? paraFormulario(profissional) : { ativo: "on" });

  return (
    <form action={acao} className="formulario" noValidate>
      <AlertaErro mensagem={estado.mensagem} />
      <Campo
        id="nome"
        rotulo="Nome completo"
        required
        defaultValue={valores.nome}
        erro={erros.nome}
      />
      <Campo
        id="especialidade"
        rotulo="Especialidade"
        required
        placeholder="Ex.: Psicologia"
        defaultValue={valores.especialidade}
        erro={erros.especialidade}
      />
      <div className="linha-campos">
        <Campo
          id="conselho"
          rotulo="Conselho (opcional)"
          placeholder="CRP, CRM…"
          defaultValue={valores.conselho}
          erro={erros.conselho}
        />
        <Campo
          id="registro"
          rotulo="Nº do registro (opcional)"
          defaultValue={valores.registro}
          erro={erros.registro}
        />
      </div>
      <div className="linha-campos">
        <CampoTelefone
          id="telefone"
          rotulo="Telefone (opcional)"
          placeholder="(11) 98765-4321"
          defaultValue={valores.telefone}
          erro={erros.telefone}
        />
        <CampoDinheiro
          id="valorPadraoCentavos"
          rotulo="Valor da sessão (opcional)"
          ajuda="Sugerido nos novos atendimentos."
          defaultValue={valores.valorPadraoCentavos}
          erro={erros.valorPadraoCentavos}
        />
      </div>
      <CampoCaixa
        id="ativo"
        rotulo="Ativo"
        defaultChecked={valores.ativo === "on"}
      />
      <div className="acoes">
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        <Link className="botao botao-secundario" href="/profissionais">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
