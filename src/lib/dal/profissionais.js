import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { profissionais } from "@/lib/db/schema";
import { ErroDeNegocio, ehUuid, estaEmUso } from "./erros";
import { verificarSessao } from "./sessao";

const doUsuario = (usuarioId, id) =>
  and(eq(profissionais.usuarioId, usuarioId), eq(profissionais.id, id));

// Campos que o usuário pode definir (nunca usuarioId nem id).
const campos = ({
  nome,
  especialidade,
  conselho,
  registro,
  telefone,
  valorPadraoCentavos,
  ativo,
}) => ({
  nome,
  especialidade,
  conselho,
  registro,
  telefone,
  valorPadraoCentavos,
  ativo,
});

/** @param {{ somenteAtivos?: boolean }} [filtro] RF10: só ativos na escolha de novos atendimentos. */
export async function listarProfissionais({ somenteAtivos = false } = {}) {
  const { usuarioId } = await verificarSessao();
  return db
    .select()
    .from(profissionais)
    .where(
      and(
        eq(profissionais.usuarioId, usuarioId),
        somenteAtivos ? eq(profissionais.ativo, true) : undefined,
      ),
    )
    .orderBy(asc(profissionais.nome));
}

export async function obterProfissional(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [profissional] = await db
    .select()
    .from(profissionais)
    .where(doUsuario(usuarioId, id));
  return profissional ?? null;
}

export async function criarProfissional(dados) {
  const { usuarioId } = await verificarSessao();
  const [criado] = await db
    .insert(profissionais)
    .values({ ...campos(dados), usuarioId })
    .returning();
  return criado;
}

/** @returns o profissional atualizado, ou null se não existir. */
export async function atualizarProfissional(id, dados) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [atualizado] = await db
    .update(profissionais)
    .set(campos(dados))
    .where(doUsuario(usuarioId, id))
    .returning();
  return atualizado ?? null;
}

/** RF11: com atendimentos, só pode ser inativado. @returns false se não existir. */
export async function excluirProfissional(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return false;
  try {
    const apagados = await db
      .delete(profissionais)
      .where(doUsuario(usuarioId, id))
      .returning({ id: profissionais.id });
    return apagados.length > 0;
  } catch (erro) {
    if (estaEmUso(erro)) {
      throw new ErroDeNegocio(
        "Este profissional tem atendimentos e não pode ser excluído. Você pode inativá-lo.",
      );
    }
    throw erro;
  }
}
