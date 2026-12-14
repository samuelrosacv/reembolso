"use client";

import { formatarReais, parseReais } from "@/lib/dominio/dinheiro";
import { formatarTelefone, soDigitos } from "@/lib/dominio/telefone";
import { Campo } from "./Campo";

/** Telefone com máscara "(11) 98765-4321" enquanto digita. */
export function CampoTelefone(props) {
  function aoDigitar(evento) {
    const digitos = soDigitos(evento.target.value).slice(0, 11);
    evento.target.value =
      digitos.length > 2 ? formatarTelefone(digitos) : digitos;
  }
  return (
    <Campo
      type="tel"
      inputMode="tel"
      autoComplete="off"
      onInput={aoDigitar}
      {...props}
    />
  );
}

/** Valor em reais. Ao sair do campo, normaliza para "1.234,56". */
export function CampoDinheiro(props) {
  function aoSair(evento) {
    const centavos = parseReais(evento.target.value);
    if (centavos != null) {
      evento.target.value = formatarReais(centavos).replace(/^R\$\s/, "");
    }
  }
  return (
    <Campo inputMode="decimal" placeholder="0,00" onBlur={aoSair} {...props} />
  );
}

/** Converte centavos para o valor inicial do campo ("1.234,56"). */
export const reaisParaCampo = (centavos) =>
  centavos == null ? "" : formatarReais(centavos).replace(/^R\$\s/, "");
