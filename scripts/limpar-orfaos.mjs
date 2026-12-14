// npm run storage:limpar-orfaos
// Remove os arquivos de usuários que não existem mais no banco (RF04, plano, seção 7).
// Usa o .env.local; para outro arquivo: DOTENV_CONFIG_PATH=.env.producao npm run ...
import { config } from "dotenv";
import pg from "pg";
import { criarStorage } from "../src/lib/storage/driver.js";
import { limparOrfaos } from "../src/lib/storage/orfaos.js";

config({ path: process.env.DOTENV_CONFIG_PATH ?? ".env.local", quiet: true });

if (process.env.STORAGE_DRIVER === "banco") {
  // Os arquivos ficam no banco e saem em cascata com o usuário: não há órfãos.
  console.log("STORAGE_DRIVER=banco: nada a limpar.");
  process.exit(0);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const removidos = await limparOrfaos(criarStorage(), async (ids) => {
    const { rows } = await pool.query(
      'select id::text as id from "user" where id::text = any($1::text[])',
      [ids],
    );
    return new Set(rows.map((r) => r.id));
  });
  // Só a contagem: nada que identifique os usuários vai para o log.
  console.log(`Prefixos órfãos removidos: ${removidos}.`);
} finally {
  await pool.end();
}
