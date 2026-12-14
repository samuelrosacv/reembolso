import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { configDoPool } from "./config";
import * as schema from "./schema";

// Reaproveita o pool entre recarregamentos do `next dev`.
const globalParaDb = globalThis;

const pool = globalParaDb.__reembolsoPool ?? new Pool(configDoPool());

if (process.env.NODE_ENV !== "production") {
  globalParaDb.__reembolsoPool = pool;
}

export const db = drizzle({ client: pool, schema, casing: "snake_case" });
export { pool };
