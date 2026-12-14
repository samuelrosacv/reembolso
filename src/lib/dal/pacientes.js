import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pacientes, user } from "@/lib/db/schema";
import { ErroDeNegocio, ehUuid, estaEmUso } from "./erros";
import { verificarSessao } from "./sessao";
import { criarTitular } from "./titular";

const doUsuario = (usuarioId, id) =>
  and(eq(pacientes.usuarioId, usuarioId), eq(pacientes.id, id));

const consultarLista = (usuarioId) =>
  db
    .select()
    .from(pacientes)
    .where(eq(pacientes.usuarioId, usuarioId))
    // Titular primeiro; depois por nome.
    .orderBy(sql`${pacientes.parentesco} <> 'titular'`, asc(pacientes.nome));

/** Pacientes do usuário logado: o Titular e os dependentes (RF06). */
export async function listarPacientes() {
  const { usuarioId } = await verificarSessao();
  const lista = await consultarLista(usuarioId);
  if (lista.some((p) => p.parentesco === "titular")) return lista;

  // O hook de cadastro pode ter falhado depois de criar o usuário (ver T013).
  const [dono] = await db
    .select({ nome: user.name })
    .from(user)
    .where(eq(user.id, usuarioId));
  await criarTitular(usuarioId, dono.nome);
  return consultarLista(usuarioId);
}

export async function obterPaciente(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [paciente] = await db
    .select()
    .from(pacientes)
    .where(doUsuario(usuarioId, id));
  return paciente ?? null;
}

/** @param {{ nome: string, parentesco: "conjuge" | "filho" | "outro" }} dados */
export async function criarDependente({ nome, parentesco }) {
  const { usuarioId } = await verificarSessao();
  if (parentesco === "titular")
    throw new ErroDeNegocio("Só existe um Titular por conta.");
  const [criado] = await db
    .insert(pacientes)
    .values({ usuarioId, nome, parentesco })
    .returning();
  return criado;
}

/** No Titular, só o nome muda. @returns o paciente atualizado, ou null se não existir. */
export async function atualizarPaciente(id, { nome, parentesco }) {
  const atual = await obterPaciente(id);
  if (!atual) return null;

  const ehTitular = atual.parentesco === "titular";
  if (!ehTitular && parentesco === "titular") {
    throw new ErroDeNegocio("Só existe um Titular por conta.");
  }
  const [atualizado] = await db
    .update(pacientes)
    .set({ nome, parentesco: ehTitular ? "titular" : parentesco })
    .where(doUsuario(atual.usuarioId, id))
    .returning();
  return atualizado;
}

/** @returns true se excluiu, false se o paciente não existe. */
export async function excluirPaciente(id) {
  const atual = await obterPaciente(id);
  if (!atual) return false;
  if (atual.parentesco === "titular") {
    throw new ErroDeNegocio("O Titular não pode ser excluído.");
  }
  try {
    await db.delete(pacientes).where(doUsuario(atual.usuarioId, id));
    return true;
  } catch (erro) {
    if (estaEmUso(erro)) {
      throw new ErroDeNegocio(
        "Este paciente tem atendimentos ou encaminhamentos e não pode ser excluído.",
      );
    }
    throw erro;
  }
}
