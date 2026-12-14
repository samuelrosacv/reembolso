import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// O `next start` não lê o .env.test; as variáveis de teste vão explicitamente para o servidor.
const envTeste = config({ path: ".env.test", quiet: true }).parsed ?? {};
// Permite rodar a suíte com o driver de produção: STORAGE_DRIVER=banco npx playwright test
if (process.env.STORAGE_DRIVER)
  envTeste.STORAGE_DRIVER = process.env.STORAGE_DRIVER;

const PORTA = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "celular",
      // Menor largura suportada pela spec (RNF04).
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 740 },
      },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORTA}`,
    url: `http://localhost:${PORTA}/entrar`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: envTeste,
  },
});
