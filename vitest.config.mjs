import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" lança erro fora do bundler do Next; nos testes ele é um módulo vazio.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/vazio.js"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.js", "tests/integration/**/*.test.js"],
    environment: "node",
    setupFiles: ["tests/setup.js"],
    // Os testes de integração compartilham o banco de teste; rodam em série.
    fileParallelism: false,
  },
});
