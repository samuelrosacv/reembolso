import { expect, test } from "@playwright/test";
import {
  dataHoraLocal,
  novaConta,
  novoAtendimentoUI,
  novoEncaminhamentoUI,
  novoProfissional,
} from "./apoio";

test("CA21: sessão da filha Ana, encaminhamentos só dela e lista filtrada", async ({
  page,
}) => {
  await novaConta(page, "Maria Silva");
  await novoProfissional(page);

  await page.goto("/pacientes");
  await page.getByRole("link", { name: "Adicionar dependente" }).click();
  await page.getByLabel("Nome").fill("Ana Silva");
  await page.getByLabel("Parentesco").selectOption("filho");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/pacientes$/);

  await novoEncaminhamentoUI(page); // da Maria (Titular)
  await novoEncaminhamentoUI(page, { paciente: "Ana Silva" });

  // Só o encaminhamento de Ana aparece para uma sessão de Ana.
  await page.goto("/atendimentos/novo");
  await page.getByLabel("Paciente").selectOption({ label: "Ana Silva" });
  await page.getByLabel("Profissional").selectOption({ index: 1 });
  await page.getByLabel("Data e hora da sessão").fill(dataHoraLocal(-1));
  const encaminhamento = page.getByLabel("Encaminhamento (opcional)");
  await expect(
    encaminhamento.locator('optgroup[label="Sugeridos"] option'),
  ).toHaveCount(1);
  await expect(encaminhamento.locator("optgroup option")).toHaveCount(1);

  await novoAtendimentoUI(page, { paciente: "Ana Silva", dias: -2 });
  await novoAtendimentoUI(page, { dias: -3 }); // da Maria

  await page.goto("/atendimentos");
  await expect(page.getByText("2 atendimentos")).toBeVisible();
  await page.getByText("Filtros").click();
  await page.getByLabel("Paciente").selectOption({ label: "Ana Silva" });
  await page.getByRole("button", { name: "Filtrar" }).click();

  await expect(page).toHaveURL(/paciente=/);
  await expect(page.getByText("1 atendimento ·")).toBeVisible();
  await expect(page.locator(".item")).toHaveCount(1);
  await expect(page.locator(".item")).toContainText("Ana Silva");
  await expect(page.locator(".item")).not.toContainText("Maria Silva");
});

test("painel: cartões levam à lista filtrada e mostram os valores (RF32)", async ({
  page,
}) => {
  await novaConta(page);
  await novoProfissional(page);
  await novoAtendimentoUI(page);
  await novoAtendimentoUI(page, { dias: -2 });

  await page.goto("/");
  const cartao = page.getByRole("link", { name: /Aguardando pagamento/ });
  await expect(cartao).toContainText("2");
  await expect(cartao).toContainText("R$ 500,00");
  await cartao.click();

  await expect(page).toHaveURL(/status=aguardando_pagamento/);
  await expect(page.getByText("2 atendimentos")).toBeVisible();
  const largura = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(largura).toBeLessThanOrEqual(360);
});
