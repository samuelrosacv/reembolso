// Status do atendimento e máquina de estados (spec, seção 5; plano, seções 5.1 e 5.2).
// Módulo puro: a interface usa para mostrar as ações e o que falta; o servidor, para validar.

import { formatarReais } from "./dinheiro";
import { dataFutura } from "./datas";

export const ROTULOS_STATUS = {
  agendado: "Agendado",
  aguardando_pagamento: "Aguardando pagamento",
  aguardando_recibo: "Aguardando recibo",
  pronto_para_solicitar: "Pronto para solicitar",
  aguardando_reembolso: "Aguardando reembolso",
  reembolsado: "Reembolsado",
  cancelado: "Cancelado",
  negado: "Negado",
};

export const ROTULOS_DOCUMENTO = {
  comprovante_pagamento: "Comprovante de pagamento",
  recibo: "Recibo / NF",
};

/** RF17: sessão no futuro começa Agendada; no passado, Aguardando pagamento (CA04, CA05). */
export function statusInicial(sessaoEm, agora = new Date()) {
  return sessaoEm.getTime() > agora.getTime()
    ? "agendado"
    : "aguardando_pagamento";
}

// RF23: data, valor, paciente, profissional e encaminhamento só mudam antes de pedir o reembolso.
const EDITAVEIS = new Set([
  "agendado",
  "aguardando_pagamento",
  "aguardando_recibo",
  "pronto_para_solicitar",
]);

export const dadosEditaveis = (status) => EDITAVEIS.has(status);

/** Exclusão do atendimento: só antes de qualquer etapa financeira, ou se cancelado. */
export const podeExcluir = (status) =>
  ["agendado", "aguardando_pagamento", "cancelado"].includes(status);

// Documentos que o status atual pressupõe (spec, seção 5). Usado pelo RF22.
const EXIGE_COMPROVANTE = new Set([
  "aguardando_recibo",
  "pronto_para_solicitar",
  "aguardando_reembolso",
  "reembolsado",
  "negado",
]);
const EXIGE_RECIBO = new Set([
  "pronto_para_solicitar",
  "aguardando_reembolso",
  "reembolsado",
  "negado",
]);

/** @returns {("comprovante_pagamento" | "recibo")[]} */
export function documentosExigidos(status) {
  return [
    EXIGE_COMPROVANTE.has(status) && "comprovante_pagamento",
    EXIGE_RECIBO.has(status) && "recibo",
  ].filter(Boolean);
}

// ---------------------------------------------------------------------------
// Transições (RF25–RF31)
// ---------------------------------------------------------------------------

/**
 * `campos`: colunas que a ação grava a partir dos dados informados.
 * `limpa`: colunas que a ação apaga.
 * O encaminhamento não aparece em nenhuma regra, porque é opcional (RF19).
 */
export const TRANSICOES = {
  realizar: {
    de: ["agendado"],
    para: "aguardando_pagamento",
    rotulo: "Marcar como realizada",
  },
  cancelar: { de: ["agendado"], para: "cancelado", rotulo: "Cancelar sessão" },
  pagar: {
    de: ["aguardando_pagamento"],
    para: "aguardando_recibo",
    campos: ["pagoEm"],
    rotulo: "Registrar pagamento",
  },
  receberRecibo: {
    de: ["aguardando_recibo"],
    para: "pronto_para_solicitar",
    rotulo: "Registrar recibo recebido",
  },
  solicitar: {
    de: ["pronto_para_solicitar"],
    para: "aguardando_reembolso",
    campos: ["protocolo", "solicitadoEm"],
    rotulo: "Registrar solicitação",
  },
  creditar: {
    de: ["aguardando_reembolso"],
    para: "reembolsado",
    campos: ["creditadoEm", "valorReembolsadoCentavos"],
    rotulo: "Registrar reembolso",
  },
  negar: {
    de: ["aguardando_reembolso"],
    para: "negado",
    campos: ["motivoNegativa"],
    rotulo: "Marcar como negado",
  },
  reenviar: {
    de: ["negado"],
    para: "pronto_para_solicitar",
    limpa: ["protocolo", "solicitadoEm", "motivoNegativa"],
    rotulo: "Reenviar",
  },
};

/** Ações que partem do status dado, na ordem de TRANSICOES. */
export const acoesPossiveis = (status) =>
  Object.keys(TRANSICOES).filter((acao) =>
    TRANSICOES[acao].de.includes(status),
  );

const aparar = (texto) =>
  typeof texto === "string" ? texto.trim() || null : null;

/** Dados informados pelo usuário, já normalizados para as colunas. */
function normalizar(acao, dados) {
  switch (acao) {
    case "pagar":
      return { pagoEm: dados.pagoEm || null };
    case "solicitar":
      return {
        protocolo: aparar(dados.protocolo),
        solicitadoEm: dados.solicitadoEm || null,
      };
    case "creditar":
      return {
        creditadoEm: dados.creditadoEm || null,
        valorReembolsadoCentavos: dados.valorReembolsadoCentavos ?? null,
      };
    case "negar":
      return { motivoNegativa: aparar(dados.motivoNegativa) };
    default:
      return {};
  }
}

const temDocumento = (atendimento, tipo) =>
  (atendimento.documentos ?? []).some((d) => d.tipo === tipo);

/**
 * Confere os pré-requisitos da ação (spec, seção 5).
 * @param atendimento colunas do atendimento e `documentos: [{ tipo }]`
 * @returns {{ ok: true } | { ok: false, faltando: string[], erros: Record<string, string> }}
 *   `faltando` lista tudo em pt-BR; `erros` traz o subconjunto ligado a campos do formulário.
 */
export function verificarTransicao(
  atendimento,
  acao,
  dados = {},
  agora = new Date(),
) {
  const transicao = TRANSICOES[acao];
  if (!transicao?.de.includes(atendimento.status)) {
    const status = ROTULOS_STATUS[atendimento.status] ?? atendimento.status;
    const mensagem = transicao
      ? `não é possível ${transicao.rotulo.toLowerCase()} de um atendimento em ${status}`
      : "não é possível fazer essa mudança";
    return { ok: false, faltando: [mensagem], erros: {} };
  }

  const faltando = [];
  const erros = {};
  const falta = (mensagem, campo) => {
    faltando.push(mensagem);
    if (campo) erros[campo] = mensagem;
  };
  const exigirData = (valor, campo, nome) => {
    if (!valor) falta(`falta a data ${nome}`, campo);
    else if (dataFutura(valor, agora))
      falta(`a data ${nome} não pode estar no futuro`, campo);
  };
  const v = normalizar(acao, dados);

  switch (acao) {
    case "realizar":
      if (atendimento.sessaoEm.getTime() > agora.getTime())
        falta("a sessão ainda não aconteceu");
      break;
    case "pagar":
      exigirData(v.pagoEm, "pagoEm", "do pagamento");
      if (!temDocumento(atendimento, "comprovante_pagamento"))
        falta("falta o comprovante de pagamento");
      break;
    case "receberRecibo":
      if (!temDocumento(atendimento, "recibo")) falta("falta o recibo / NF");
      break;
    case "solicitar":
      if (!v.protocolo) falta("falta o número do protocolo", "protocolo");
      exigirData(v.solicitadoEm, "solicitadoEm", "da solicitação");
      break;
    case "creditar": {
      exigirData(v.creditadoEm, "creditadoEm", "do crédito");
      const valor = v.valorReembolsadoCentavos;
      const pago = atendimento.valorPagoCentavos;
      if (valor === null) {
        falta("falta o valor reembolsado", "valorReembolsadoCentavos");
      } else if (!Number.isInteger(valor) || valor < 1 || valor > pago) {
        falta(
          `o valor reembolsado deve ser maior que zero e no máximo ${formatarReais(pago)}`,
          "valorReembolsadoCentavos",
        );
      }
      break;
    }
  }

  return faltando.length ? { ok: false, faltando, erros } : { ok: true };
}

/**
 * O que falta para a ação além dos dados do formulário (documentos, data da sessão).
 * A tela mostra essa lista e só libera o botão quando ela está vazia (RF25).
 */
export function pendenciasDaAcao(atendimento, acao, agora = new Date()) {
  const r = verificarTransicao(atendimento, acao, {}, agora);
  if (r.ok) return [];
  const deCampos = new Set(Object.values(r.erros));
  return r.faltando.filter((m) => !deCampos.has(m));
}

/**
 * Colunas a gravar para a ação, incluindo `status` e o instantâneo `desfazer`
 * (status e valores anteriores das colunas alteradas ou limpas).
 * Lança erro se a transição não for válida: chame `verificarTransicao` antes.
 */
export function aplicarTransicao(
  atendimento,
  acao,
  dados = {},
  agora = new Date(),
) {
  const verificacao = verificarTransicao(atendimento, acao, dados, agora);
  if (!verificacao.ok) {
    throw new Error(`Transição inválida: ${verificacao.faltando.join("; ")}`);
  }
  const transicao = TRANSICOES[acao];
  const novas = {
    ...normalizar(acao, dados),
    ...Object.fromEntries((transicao.limpa ?? []).map((c) => [c, null])),
  };
  const anteriores = Object.fromEntries(
    Object.keys(novas).map((c) => [c, atendimento[c] ?? null]),
  );
  return {
    ...novas,
    status: transicao.para,
    desfazer: { acao, status: atendimento.status, colunas: anteriores },
  };
}

/**
 * RF30: colunas que restauram o estado anterior à última transição e zeram o instantâneo.
 * @returns null se não houver o que desfazer.
 */
export function desfazer(atendimento) {
  const instantaneo = atendimento.desfazer;
  if (!instantaneo) return null;
  return { ...instantaneo.colunas, status: instantaneo.status, desfazer: null };
}
