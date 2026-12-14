import { rm } from "node:fs/promises";
import { criarAtendimento } from "@/lib/dal/atendimentos";
import { criarEncaminhamento } from "@/lib/dal/encaminhamentos";
import { listarPacientes } from "@/lib/dal/pacientes";
import { criarProfissional } from "@/lib/dal/profissionais";
import { arquivoPdf } from "./arquivos";
import { limparBanco } from "./banco";
import { entrarComo } from "./sessao-falsa";
import { criarUsuario } from "./usuarios";

/** Banco e armazenamento limpos, com Ana (logada) e Bruno. */
export async function cenarioBase() {
  await limparBanco();
  await rm(process.env.STORAGE_DIR, { recursive: true, force: true });
  const ana = await criarUsuario("Ana");
  const bruno = await criarUsuario("Bruno");
  entrarComo(ana);
  const [titular] = await listarPacientes();
  const psicologa = await criarProfissional({
    nome: "Dra. Paula",
    especialidade: "Psicologia",
    conselho: null,
    registro: null,
    telefone: null,
    valorPadraoCentavos: 25000,
    ativo: true,
  });
  return { ana, bruno, titular, psicologa };
}

export const ontem = () => new Date(Date.now() - 24 * 60 * 60 * 1000);
export const amanha = () => new Date(Date.now() + 24 * 60 * 60 * 1000);

export const novoAtendimento = (c, extra = {}) =>
  criarAtendimento({
    pacienteId: c.titular.id,
    profissionalId: c.psicologa.id,
    sessaoEm: ontem(),
    valorPagoCentavos: 30000,
    encaminhamentoId: null,
    observacoes: null,
    ...extra,
  });

export const novoEncaminhamento = (c, extra = {}) =>
  criarEncaminhamento(
    {
      pacienteId: c.titular.id,
      especialidade: "Psicologia",
      emitidoEm: "2026-01-01",
      validoAte: "2099-12-31",
      observacoes: null,
      ...extra,
    },
    arquivoPdf(),
  );
