"use client";

import Link from "next/link";
import { useActionState } from "react";
import { salvarPaciente } from "@/actions/pacientes";
import { AlertaErro, Campo, CampoSelecao } from "@/components/Campo";
import { PARENTESCOS } from "@/lib/validacao/pacientes";

const OPCOES = ["conjuge", "filho", "outro"].map((valor) => ({
  valor,
  rotulo: PARENTESCOS[valor],
}));

export function FormularioPaciente({ paciente }) {
  const [estado, acao, enviando] = useActionState(
    salvarPaciente.bind(null, paciente?.id ?? null),
    {},
  );
  const erros = estado.erros ?? {};
  const valores = estado.valores ?? paciente ?? {};
  const ehTitular = paciente?.parentesco === "titular";

  return (
    <form action={acao} className="formulario" noValidate>
      <AlertaErro mensagem={estado.mensagem} />
      <Campo
        id="nome"
        rotulo="Nome"
        required
        defaultValue={valores.nome}
        erro={erros.nome}
      />
      {ehTitular ? (
        <p className="ajuda">Este é o Titular do plano.</p>
      ) : (
        <CampoSelecao
          id="parentesco"
          rotulo="Parentesco"
          required
          vazio="Escolha…"
          opcoes={OPCOES}
          defaultValue={valores.parentesco ?? ""}
          erro={erros.parentesco}
        />
      )}
      <div className="acoes">
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
        <Link className="botao botao-secundario" href="/pacientes">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
