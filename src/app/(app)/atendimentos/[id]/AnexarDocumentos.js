"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { reduzirFoto } from "@/lib/cliente/imagem";
import { ACCEPT, AJUDA_ARQUIVO } from "@/lib/dominio/arquivos";
import { ROTULOS_DOCUMENTO } from "@/lib/dominio/status";
import estilos from "./atendimento.module.css";

/**
 * RNF04: "Anexar" → tipo → arquivo, em 3 toques.
 * Cada tipo é um <label> que abre o seletor de arquivos do sistema (câmera, galeria ou
 * arquivos; sem `capture`). Os arquivos sobem um por vez para POST /api/documentos.
 */
export function AnexarDocumentos({ atendimentoId, sessoesIrmas }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [tambem, setTambem] = useState([]);
  const [progresso, setProgresso] = useState(null);
  const [erros, setErros] = useState([]);

  // Teclado (RNF06): ao fechar a escolha do tipo, o foco volta para "Anexar documento".
  const botaoAnexar = useRef(null);
  const jaAbriu = useRef(false);
  useEffect(() => {
    if (aberto) jaAbriu.current = true;
    else if (jaAbriu.current) botaoAnexar.current?.focus();
  }, [aberto]);

  async function enviar(tipo, arquivos) {
    const lista = [...arquivos];
    if (!lista.length) return;
    setErros([]);
    const falhas = [];

    for (const [i, arquivo] of lista.entries()) {
      setProgresso(`Enviando ${i + 1} de ${lista.length}…`);
      const form = new FormData();
      form.set("tipo", tipo);
      form.append("atendimentoIds", atendimentoId);
      for (const id of tambem) form.append("atendimentoIds", id);
      form.set("arquivo", await reduzirFoto(arquivo));
      try {
        const resposta = await fetch("/api/documentos", {
          method: "POST",
          body: form,
        });
        if (resposta.status === 401) return router.push("/entrar");
        if (!resposta.ok) {
          const { erro } = await resposta.json().catch(() => ({}));
          falhas.push(`${arquivo.name}: ${erro ?? "não foi possível enviar."}`);
        }
      } catch {
        falhas.push(`${arquivo.name}: sem conexão.`);
      }
    }

    setProgresso(null);
    setErros(falhas);
    if (falhas.length < lista.length) {
      setAberto(false);
      setTambem([]);
      router.refresh();
    }
  }

  const alternar = (id) =>
    setTambem((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id],
    );

  return (
    <div className={estilos.anexar}>
      {!aberto ? (
        <button
          ref={botaoAnexar}
          className="botao"
          type="button"
          onClick={() => setAberto(true)}
          disabled={!!progresso}
        >
          Anexar documento
        </button>
      ) : (
        <fieldset className={estilos.tipos} disabled={!!progresso}>
          <legend>Qual documento?</legend>
          {Object.entries(ROTULOS_DOCUMENTO).map(([tipo, rotulo], i) => (
            <label key={tipo} className={`botao ${estilos.escolherArquivo}`}>
              {rotulo}
              <input
                // Ao abrir, o foco vai para o primeiro tipo (RNF06).
                autoFocus={i === 0}
                className="visualmente-oculto"
                type="file"
                accept={ACCEPT}
                multiple
                onChange={(e) => {
                  enviar(tipo, e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          ))}
          <button
            className="botao botao-secundario"
            type="button"
            onClick={() => setAberto(false)}
          >
            Cancelar
          </button>

          {sessoesIrmas.length > 0 && (
            <details className={estilos.tambem}>
              <summary>
                Aplicar também a outras sessões ({tambem.length} escolhida(s))
              </summary>
              <p className="ajuda">
                Útil para recibo ou pagamento único de várias sessões.
              </p>
              {sessoesIrmas.map((s) => (
                <label key={s.id} className="campo-caixa">
                  <input
                    type="checkbox"
                    checked={tambem.includes(s.id)}
                    onChange={() => alternar(s.id)}
                  />
                  {s.rotulo}
                </label>
              ))}
            </details>
          )}
        </fieldset>
      )}

      <p role="status" className="ajuda">
        {progresso}
      </p>
      {erros.length > 0 && (
        <ul className="alerta-erro" role="alert">
          {erros.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <p className="ajuda">{AJUDA_ARQUIVO}</p>
    </div>
  );
}
