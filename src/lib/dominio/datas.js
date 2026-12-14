// Datas e horas no fuso do usuário (America/Sao_Paulo).
// Convenções:
// - "data" é uma string ISO "AAAA-MM-DD", sem hora nem fuso (datas de etapa, validade).
// - "instante" é um Date (horário da sessão).

export const FUSO = "America/Sao_Paulo";

const partesFormatador = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partesNoFuso(instante) {
  const p = Object.fromEntries(
    partesFormatador.formatToParts(instante).map((x) => [x.type, x.value]),
  );
  return {
    ano: p.year,
    mes: p.month,
    dia: p.day,
    hora: p.hour,
    minuto: p.minute,
    segundo: p.second,
  };
}

/** Data de hoje em São Paulo, como "AAAA-MM-DD". */
export function hojeISO(agora = new Date()) {
  return dataNoFuso(agora);
}

/** Data (AAAA-MM-DD) de um instante, em São Paulo. */
export function dataNoFuso(instante) {
  const { ano, mes, dia } = partesNoFuso(instante);
  return `${ano}-${mes}-${dia}`;
}

/** Verdadeiro se a data é depois de hoje, em São Paulo. */
export function dataFutura(dataISO, agora = new Date()) {
  return dataISO > hojeISO(agora);
}

function diaJuliano(dataISO) {
  const [a, m, d] = dataISO.split("-").map(Number);
  return Date.UTC(a, m - 1, d) / 86_400_000;
}

/** Dias de calendário entre a data e hoje, em São Paulo. */
export function diasDecorridos(dataISO, agora = new Date()) {
  return diaJuliano(hojeISO(agora)) - diaJuliano(dataISO);
}

/** Data deslocada em dias de calendário: somarDias("2026-02-27", 2) → "2026-03-01". */
export function somarDias(dataISO, dias) {
  const ms = (diaJuliano(dataISO) + dias) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** "AAAA-MM-DD" → "dd/mm/aaaa". */
export function formatarData(dataISO) {
  const [a, m, d] = dataISO.split("-");
  return `${d}/${m}/${a}`;
}

/** Instante → "HH:mm" em São Paulo. */
export function formatarHora(instante) {
  const { hora, minuto } = partesNoFuso(instante);
  return `${hora}:${minuto}`;
}

/** Instante → "dd/mm/aaaa HH:mm" em São Paulo. */
export function formatarDataHora(instante) {
  return `${formatarData(dataNoFuso(instante))} ${formatarHora(instante)}`;
}

const ENTRADA_LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/**
 * Converte o valor de um <input type="datetime-local"> ("AAAA-MM-DDTHH:mm"),
 * interpretado como horário de São Paulo, em um instante.
 * @returns {Date | null}
 */
export function instanteDeEntradaLocal(valor) {
  const m = ENTRADA_LOCAL.exec(valor ?? "");
  if (!m) return null;
  const [a, mes, d, h, min] = m.slice(1).map(Number);

  // Primeiro palpite: tratar como UTC e corrigir pela diferença do fuso naquele momento.
  const comoUtc = Date.UTC(a, mes - 1, d, h, min);
  const palpite = new Date(comoUtc - deslocamentoMs(new Date(comoUtc)));
  const instante = new Date(comoUtc - deslocamentoMs(palpite));

  // Rejeita datas que não existem (ex.: 30/02), que o Date "rolaria" para março.
  return paraEntradaLocal(instante) === valor ? instante : null;
}

/** Instante → valor para <input type="datetime-local">, em São Paulo. */
export function paraEntradaLocal(instante) {
  const { ano, mes, dia, hora, minuto } = partesNoFuso(instante);
  return `${ano}-${mes}-${dia}T${hora}:${minuto}`;
}

// Diferença (ms) entre o relógio de São Paulo e o UTC naquele instante.
function deslocamentoMs(instante) {
  const p = partesNoFuso(instante);
  const local = Date.UTC(
    Number(p.ano),
    Number(p.mes) - 1,
    Number(p.dia),
    Number(p.hora),
    Number(p.minuto),
    Number(p.segundo),
  );
  return local - Math.floor(instante.getTime() / 1000) * 1000;
}
