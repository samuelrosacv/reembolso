import "server-only";
import { db } from "@/lib/db";
import { pacientes } from "@/lib/db/schema";

/**
 * Cria o paciente Titular de um usuário recém-cadastrado (RF05).
 * Idempotente: o índice único parcial impede um segundo Titular.
 * Uso interno do cadastro; não verifica sessão.
 */
export async function criarTitular(usuarioId, nome) {
  await db
    .insert(pacientes)
    .values({ usuarioId, nome, parentesco: "titular" })
    .onConflictDoNothing();
}
