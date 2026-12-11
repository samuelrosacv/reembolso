import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { situacaoEncaminhamento } from "@/lib/dominio/encaminhamentos";
import { db } from "@/lib/db";
import { encaminhamentos, pacientes } from "@/lib/db/schema";
import { novaChave, storage } from "@/lib/storage";
import { ErroDeNegocio, ehUuid, estaEmUso } from "./erros";
import { verificarSessao } from "./sessao";

const doUsuario = (usuarioId, id) =>
  and(eq(encaminhamentos.usuarioId, usuarioId), eq(encaminhamentos.id, id));

const comSituacao = (e) => ({
  ...e,
  situacao: situacaoEncaminhamento(e.validoAte),
});

const selecao = {
  id: encaminhamentos.id,
  pacienteId: encaminhamentos.pacienteId,
  pacienteNome: pacientes.nome,
  especialidade: encaminhamentos.especialidade,
  emitidoEm: encaminhamentos.emitidoEm,
  validoAte: encaminhamentos.validoAte,
  arquivoNome: encaminhamentos.arquivoNome,
  arquivoMime: encaminhamentos.arquivoMime,
  arquivoBytes: encaminhamentos.arquivoBytes,
  observacoes: encaminhamentos.observacoes,
};

/** Encaminhamentos do usuário, os que vencem antes primeiro (RF15). */
export async function listarEncaminhamentos({ pacienteId } = {}) {
  const { usuarioId } = await verificarSessao();
  if (pacienteId && !ehUuid(pacienteId)) return [];
  const lista = await db
    .select(selecao)
    .from(encaminhamentos)
    .innerJoin(pacientes, eq(pacientes.id, encaminhamentos.pacienteId))
    .where(
      and(
        eq(encaminhamentos.usuarioId, usuarioId),
        pacienteId ? eq(encaminhamentos.pacienteId, pacienteId) : undefined,
      ),
    )
    .orderBy(desc(encaminhamentos.validoAte), asc(pacientes.nome));
  return lista.map(comSituacao);
}

export async function obterEncaminhamento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [encontrado] = await db
    .select(selecao)
    .from(encaminhamentos)
    .innerJoin(pacientes, eq(pacientes.id, encaminhamentos.pacienteId))
    .where(doUsuario(usuarioId, id));
  return encontrado ? comSituacao(encontrado) : null;
}

/**
 * Cria o encaminhamento com o arquivo (RF12).
 * Ordem: grava o arquivo, depois o banco; se o banco falhar, apaga o arquivo (plan.md, seção 6).
 * @param {object} dados campos validados por esquemaNovoEncaminhamento
 * @param {{ conteudo: Uint8Array, nome: string, mime: string }} arquivo já validado
 */
export async function criarEncaminhamento(dados, arquivo) {
  const { usuarioId } = await verificarSessao();

  const [paciente] = await db
    .select({ id: pacientes.id })
    .from(pacientes)
    .where(
      and(
        eq(pacientes.usuarioId, usuarioId),
        eq(pacientes.id, dados.pacienteId),
      ),
    );
  if (!paciente)
    throw new ErroDeNegocio("Escolha o paciente.", { campo: "pacienteId" });

  const chave = novaChave(usuarioId);
  await storage().salvar(chave, arquivo.conteudo, { mime: arquivo.mime });
  try {
    const [criado] = await db
      .insert(encaminhamentos)
      .values({
        usuarioId,
        pacienteId: paciente.id,
        especialidade: dados.especialidade,
        emitidoEm: dados.emitidoEm,
        validoAte: dados.validoAte,
        observacoes: dados.observacoes,
        arquivoChave: chave,
        arquivoNome: arquivo.nome,
        arquivoMime: arquivo.mime,
        arquivoBytes: arquivo.conteudo.byteLength,
      })
      .returning({ id: encaminhamentos.id });
    return criado;
  } catch (erro) {
    await storage().apagar(chave);
    throw erro;
  }
}

/** Edita os campos (o paciente e o arquivo não mudam). @returns null se não existir. */
export async function atualizarEncaminhamento(
  id,
  { especialidade, emitidoEm, validoAte, observacoes },
) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [atualizado] = await db
    .update(encaminhamentos)
    .set({ especialidade, emitidoEm, validoAte, observacoes })
    .where(doUsuario(usuarioId, id))
    .returning({ id: encaminhamentos.id });
  return atualizado ?? null;
}

/** RF16: bloqueado se houver atendimento vinculado. Apaga o arquivo depois do banco. */
export async function excluirEncaminhamento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return false;
  let apagados;
  try {
    apagados = await db
      .delete(encaminhamentos)
      .where(doUsuario(usuarioId, id))
      .returning({ chave: encaminhamentos.arquivoChave });
  } catch (erro) {
    if (estaEmUso(erro)) {
      throw new ErroDeNegocio(
        "Este encaminhamento está vinculado a atendimentos e não pode ser excluído.",
      );
    }
    throw erro;
  }
  if (!apagados.length) return false;
  await storage().apagar(apagados[0].chave);
  return true;
}

/** Arquivo do encaminhamento, só para o dono. @returns null se não existir. */
export async function lerArquivoEncaminhamento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [registro] = await db
    .select({
      chave: encaminhamentos.arquivoChave,
      nome: encaminhamentos.arquivoNome,
      mime: encaminhamentos.arquivoMime,
    })
    .from(encaminhamentos)
    .where(doUsuario(usuarioId, id));
  if (!registro) return null;
  const lido = await storage().ler(registro.chave);
  return lido && { ...lido, nome: registro.nome, mime: registro.mime };
}
