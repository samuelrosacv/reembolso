import "server-only";
import { listarEncaminhamentos } from "@/lib/dal/encaminhamentos";
import { listarPacientes } from "@/lib/dal/pacientes";
import { listarProfissionais } from "@/lib/dal/profissionais";

/**
 * Opções do formulário de atendimento, só com os campos que o navegador precisa.
 * Profissionais: os ativos e, na edição, o atual mesmo se inativo (RF10).
 */
export async function dadosFormulario({ profissionalAtual } = {}) {
  const [pacientes, profissionais, encaminhamentos] = await Promise.all([
    listarPacientes(),
    listarProfissionais(),
    listarEncaminhamentos(),
  ]);
  return {
    pacientes: pacientes.map(({ id, nome }) => ({ id, nome })),
    profissionais: profissionais
      .filter((p) => p.ativo || p.id === profissionalAtual)
      .map(({ id, nome, especialidade, valorPadraoCentavos, ativo }) => ({
        id,
        nome,
        especialidade,
        valorPadraoCentavos,
        ativo,
      })),
    encaminhamentos: encaminhamentos.map(
      ({ id, pacienteId, especialidade, emitidoEm, validoAte }) => ({
        id,
        pacienteId,
        especialidade,
        emitidoEm,
        validoAte,
      }),
    ),
  };
}
