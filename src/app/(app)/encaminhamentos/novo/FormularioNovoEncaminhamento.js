"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertaErro,
  Campo,
  CampoAreaTexto,
  CampoSelecao,
} from "@/components/Campo";
import { CampoArquivo } from "@/components/Upload";

/** Envia campos e arquivo juntos para POST /api/encaminhamentos (multipart). */
export function FormularioNovoEncaminhamento({
  pacientes,
  pacienteInicial,
  hoje,
}) {
  const router = useRouter();
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    setEnviando(true);
    setErros({});
    try {
      const resposta = await fetch("/api/encaminhamentos", {
        method: "POST",
        body: new FormData(evento.currentTarget),
      });
      const corpo = await resposta.json().catch(() => ({}));
      if (resposta.ok) {
        router.push(`/encaminhamentos/${corpo.id}`);
        return;
      }
      if (resposta.status === 401) {
        router.push("/entrar");
        return;
      }
      setErros(
        corpo.erros ?? { geral: "Não foi possível salvar. Tente de novo." },
      );
    } catch {
      setErros({ geral: "Sem conexão. Verifique a internet e tente de novo." });
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={enviar} className="formulario" noValidate>
      <AlertaErro mensagem={erros.geral} />
      <CampoSelecao
        id="pacienteId"
        rotulo="Paciente"
        required
        opcoes={pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))}
        defaultValue={pacienteInicial}
        erro={erros.pacienteId}
      />
      <Campo
        id="especialidade"
        rotulo="Especialidade"
        required
        placeholder="Ex.: Psicologia"
        erro={erros.especialidade}
      />
      <div className="linha-campos">
        <Campo
          id="emitidoEm"
          rotulo="Data de emissão"
          type="date"
          required
          max={hoje}
          erro={erros.emitidoEm}
        />
        <Campo
          id="validoAte"
          rotulo="Válido até"
          type="date"
          required
          erro={erros.validoAte}
        />
      </div>
      <CampoArquivo
        id="arquivo"
        rotulo="Arquivo do encaminhamento"
        required
        erro={erros.arquivo}
      />
      <CampoAreaTexto
        id="observacoes"
        rotulo="Observações (opcional)"
        erro={erros.observacoes}
      />
      <div className="acoes">
        <button className="botao" type="submit" disabled={enviando}>
          {enviando ? "Enviando…" : "Salvar encaminhamento"}
        </button>
        <Link className="botao botao-secundario" href="/encaminhamentos">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
