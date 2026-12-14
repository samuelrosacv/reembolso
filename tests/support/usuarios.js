import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { user } from "@/lib/db/schema";
import { criarTitular } from "@/lib/dal/titular";

/** Cria um usuário direto no banco (sem senha), com o Titular, como o cadastro faria. */
export async function criarUsuario(nome = "Usuária Teste") {
  const email = `${randomUUID()}@exemplo.com`;
  const [criado] = await db
    .insert(user)
    .values({ name: nome, email })
    .returning();
  await criarTitular(criado.id, nome);
  return { id: criado.id, nome, email };
}
