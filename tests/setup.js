import { config } from "dotenv";

// Testes sempre usam o banco e o armazenamento de teste.
config({ path: ".env.test", quiet: true, override: true });
process.env.TZ = "UTC";
