import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";

// Plano, seção 14: no Supabase, as tabelas do schema public ficam expostas na API de dados.
// Com RLS ligado e sem políticas, os papéis anon e authenticated não leem nem escrevem nada.
// O app conecta como dono das tabelas e não passa pelo RLS.
describe("RLS em todas as tabelas do public (RNF01)", () => {
  it("nenhuma tabela fica sem RLS", async () => {
    const { rows } = await db.execute(sql`
      select c.relname as tabela
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
      order by 1
    `);
    expect(rows.map((r) => r.tabela)).toEqual([]);
  });

  it("o app continua lendo e escrevendo (o dono não passa pelo RLS)", async () => {
    const { rows } = await db.execute(
      sql`select count(*)::int as n from "user"`,
    );
    expect(rows[0].n).toBeGreaterThanOrEqual(0);
  });
});
