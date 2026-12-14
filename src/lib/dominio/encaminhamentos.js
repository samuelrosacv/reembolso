import { diasDecorridos } from "./datas";

export const DIAS_AVISO_VENCIMENTO = 15;

/**
 * Situação da validade de um encaminhamento (RF15).
 * @returns {{ tipo: "vencido" } | { tipo: "vence-em-breve", dias: number } | { tipo: "valido" }}
 */
export function situacaoEncaminhamento(validoAte, agora = new Date()) {
  // "0 - x" em vez de "-x": evita -0 quando vence hoje.
  const diasAteVencer = 0 - diasDecorridos(validoAte, agora);
  if (diasAteVencer < 0) return { tipo: "vencido" };
  if (diasAteVencer <= DIAS_AVISO_VENCIMENTO)
    return { tipo: "vence-em-breve", dias: diasAteVencer };
  return { tipo: "valido" };
}

/** Texto curto para o selo da lista. */
export function rotuloSituacao(situacao) {
  if (situacao.tipo === "vencido") return "Vencido";
  if (situacao.tipo === "vence-em-breve") {
    if (situacao.dias === 0) return "Vence hoje";
    return situacao.dias === 1
      ? "Vence amanhã"
      : `Vence em ${situacao.dias} dias`;
  }
  return "Válido";
}

/** Compara especialidades sem diferenciar maiúsculas, acentos e espaços nas pontas. */
export const normalizarEspecialidade = (texto) =>
  (texto ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

/** O encaminhamento cobre a data da sessão (AAAA-MM-DD)? */
export const cobreData = (encaminhamento, dataSessao) =>
  encaminhamento.emitidoEm <= dataSessao &&
  dataSessao <= encaminhamento.validoAte;

/**
 * RF14: separa os encaminhamentos do paciente em sugeridos (mesma especialidade e válidos
 * na data da sessão) e outros. Os sugeridos vêm do que vence por último.
 */
export function sugerirEncaminhamentos(
  encaminhamentos,
  { pacienteId, especialidade, dataSessao },
) {
  const doPaciente = encaminhamentos.filter((e) => e.pacienteId === pacienteId);
  const alvo = normalizarEspecialidade(especialidade);
  const ehSugerido = (e) =>
    Boolean(dataSessao) &&
    cobreData(e, dataSessao) &&
    normalizarEspecialidade(e.especialidade) === alvo;
  const porValidade = (a, b) => b.validoAte.localeCompare(a.validoAte);

  return {
    sugeridos: doPaciente.filter(ehSugerido).sort(porValidade),
    outros: doPaciente.filter((e) => !ehSugerido(e)).sort(porValidade),
  };
}
