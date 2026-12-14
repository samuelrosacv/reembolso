import { expect, test } from "@playwright/test";
import { novaConta } from "./apoio";

// RNF04: nenhuma tela pode ter rolagem horizontal a 360 px.
const TELAS = [
  "/",
  "/pacientes",
  "/pacientes/novo",
  "/profissionais",
  "/profissionais/novo",
  "/encaminhamentos",
  "/encaminhamentos/novo",
  "/atendimentos",
  "/atendimentos/novo",
  "/conta",
];

test("telas cabem em 360 px sem rolagem horizontal (RNF04)", async ({
  page,
}) => {
  await novaConta(page);
  for (const tela of TELAS) {
    await page.goto(tela);
    const largura = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(largura, tela).toBeLessThanOrEqual(360);
  }
});
