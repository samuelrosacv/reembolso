import { expect, test } from "@playwright/test";
import {
  anexarUI,
  novaConta,
  novoAtendimentoUI,
  novoProfissional,
} from "./apoio";

test.beforeEach(async ({ page }) => {
  await novaConta(page);
  await novoProfissional(page); // valor padrão R$ 250,00
});

const selo = (page) => page.locator(".cabecalho-pagina .selo").first();

/** RNF04: a tela cabe em 360 px sem rolagem horizontal. */
async function cabeNoCelular(page) {
  const largura = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(largura).toBeLessThanOrEqual(360);
}

test("ciclo completo: bloqueio (CA06) → … → Reembolsado parcial (CA12) → desfazer (CA16)", async ({
  page,
}) => {
  await novoAtendimentoUI(page);
  const etapas = page.getByRole("region", { name: "Etapas do reembolso" });

  // CA06: sem comprovante, o avanço fica bloqueado e o que falta aparece.
  await expect(etapas).toContainText("falta o comprovante de pagamento");
  await expect(
    etapas.getByRole("button", { name: "Registrar pagamento" }),
  ).toBeDisabled();
  await cabeNoCelular(page);

  await anexarUI(page, "Comprovante de pagamento", "pix.pdf");
  await etapas.getByRole("button", { name: "Registrar pagamento" }).click();
  await expect(selo(page)).toHaveText("Aguardando recibo");
  // RNF06: o foco não se perde quando o formulário da etapa é trocado.
  await expect(
    page.getByRole("heading", { name: "Etapas do reembolso" }),
  ).toBeFocused();

  await anexarUI(page, "Recibo / NF", "recibo.pdf");
  await etapas
    .getByRole("button", { name: "Registrar recibo recebido" })
    .click();
  await expect(selo(page)).toHaveText("Pronto para solicitar");

  await etapas.getByLabel("Número do protocolo").fill("PROT-123");
  await etapas.getByRole("button", { name: "Registrar solicitação" }).click();
  await expect(selo(page)).toHaveText("Aguardando reembolso");
  await expect(page.getByText("PROT-123")).toBeVisible();

  // Sem histórico, o valor sugerido é o valor pago.
  const valor = etapas.getByLabel("Valor reembolsado (R$)");
  await expect(valor).toHaveValue("250,00");
  await cabeNoCelular(page);
  await valor.fill("300");
  await etapas.getByRole("button", { name: "Registrar reembolso" }).click();
  await expect(etapas).toContainText("no máximo R$"); // CA13

  await valor.fill("150");
  await etapas.getByRole("button", { name: "Registrar reembolso" }).click();
  await expect(selo(page)).toHaveText("Reembolsado");
  await expect(page.getByText("60% reembolsado")).toBeVisible();
  await expect(
    page.getByText("Diferença não reembolsada: R$ 100,00"),
  ).toBeVisible();
  await cabeNoCelular(page);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Desfazer última mudança/ }).click();
  await expect(selo(page)).toHaveText("Aguardando reembolso");
  await expect(page.getByText("60% reembolsado")).toHaveCount(0);
  await expect(page.getByText("PROT-123")).toBeVisible();
});

test("negar e reenviar volta a Pronto para solicitar sem protocolo (CA14)", async ({
  page,
}) => {
  await novoAtendimentoUI(page);
  const etapas = page.getByRole("region", { name: "Etapas do reembolso" });
  await anexarUI(page, "Comprovante de pagamento", "pix.pdf");
  await etapas.getByRole("button", { name: "Registrar pagamento" }).click();
  await anexarUI(page, "Recibo / NF", "recibo.pdf");
  await etapas
    .getByRole("button", { name: "Registrar recibo recebido" })
    .click();
  await etapas.getByLabel("Número do protocolo").fill("PROT-9");
  await etapas.getByRole("button", { name: "Registrar solicitação" }).click();

  await etapas.getByLabel("Motivo (opcional)").fill("Falta laudo");
  page.once("dialog", (d) => d.accept());
  await etapas.getByRole("button", { name: "Marcar como negado" }).click();
  await expect(selo(page)).toHaveText("Negado");
  await expect(page.getByText("Falta laudo")).toBeVisible();

  await etapas.getByRole("button", { name: "Reenviar" }).click();
  await expect(selo(page)).toHaveText("Pronto para solicitar");
  await expect(page.getByText("PROT-9")).toHaveCount(0);
});

test("lote: os válidos avançam e os outros ficam de fora com o motivo (RF31)", async ({
  page,
}) => {
  const comComprovante = await novoAtendimentoUI(page);
  await anexarUI(page, "Comprovante de pagamento", "pix.pdf");
  await novoAtendimentoUI(page);

  await page.goto("/atendimentos");
  for (const caixa of await page.getByRole("checkbox").all()) {
    await caixa.check();
  }
  const lote = page.getByRole("region", { name: /2 selecionado/ });
  await cabeNoCelular(page);
  await lote.getByRole("button", { name: "Registrar pagamento (2)" }).click();

  const resumo = page.getByRole("status");
  await expect(resumo).toContainText("1 atendimento avançou.");
  await expect(resumo).toContainText("falta o comprovante de pagamento");

  await page.goto(comComprovante);
  await expect(selo(page)).toHaveText("Aguardando recibo");
});
