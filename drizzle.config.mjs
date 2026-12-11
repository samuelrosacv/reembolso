import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Usa .env.test quando DOTENV_CONFIG_PATH=.env.test (ex.: preparar o banco de teste).
config({ path: process.env.DOTENV_CONFIG_PATH ?? ".env.local", quiet: true });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.js",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL },
  strict: true,
});
