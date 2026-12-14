import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/** Apaga todos os dados do banco de teste, mantendo o schema. */
export async function limparBanco() {
  // A cascata a partir de "user" apaga o domínio inteiro.
  await db.execute(sql`TRUNCATE "user", "verification" CASCADE`);
}
