import { expect, test } from "@playwright/test";
import { novaConta, pdf } from "./apoio";

test("pacientes: Titular criado e dependente adicionado (RF05, RF06)", async ({
  page,
}) => {
  await novaConta(page, "Maria Silva");
  await page.getByRole("link", { name: "Pacientes" }).click();
  await expect(page.getByRole("main").getByText("Maria Silva")).toBeVisible();
  await expect(page.getByText("Titular")).toBeVisible();

  await page.getByRole("link", { name: "Adicionar dependente" }).click();
  await page.getByLabel("Nome").fill("Ana Silva");
  await page.getByLabel("Parentesco").selectOption("filho");
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page).toHaveURL(/\/pacientes$/);
  await expect(page.getByText("Ana Silva")).toBeVisible();
  await expect(page.getByText("Filho(a)")).toBeVisible();
});

test("profissionais: cadastro com máscara, WhatsApp e inativação (RF08–RF10)", async ({
  page,
}) => {
  await novaConta(page);
  await page.goto("/profissionais/novo");

  await page.getByLabel("Nome completo").fill("Dra. Paula Reis");
  await page.getByLabel("Especialidade").fill("Psicologia");
  await page.getByLabel("Telefone (opcional)").pressSequentially("11987654321");
  await expect(page.getByLabel("Telefone (opcional)")).toHaveValue(
    "(11) 98765-4321",
  );
  await page.getByLabel("Valor da sessão (opcional)").fill("250");
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page).toHaveURL(/\/profissionais$/);
  await expect(page.getByText("Psicologia · R$ 250,00")).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute(
    "href",
    "https://wa.me/5511987654321",
  );

  await page.getByRole("link", { name: "Editar Dra. Paula Reis" }).click();
  await page.getByLabel("Ativo").uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByText("Nenhum profissional nesta situação."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Inativos" }).click();
  await expect(page.getByText("Inativo", { exact: true })).toBeVisible();
});

test("profissionais: telefone sem DDD mostra erro no campo", async ({
  page,
}) => {
  await novaConta(page);
  await page.goto("/profissionais/novo");
  await page.getByLabel("Nome completo").fill("Fulano");
  await page.getByLabel("Especialidade").fill("Fisioterapia");
  await page.getByLabel("Telefone (opcional)").fill("98765-4321");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByLabel("Telefone (opcional)"),
  ).toHaveAccessibleDescription("Informe um telefone com DDD.");
});

test("encaminhamentos: upload, download e 404 para outro usuário (RF12, RF15, RNF01)", async ({
  page,
  browser,
}) => {
  await novaConta(page);
  await page.goto("/encaminhamentos/novo");
  await page.getByLabel("Especialidade").fill("Psicologia");
  await page.getByLabel("Data de emissão").fill("2026-01-10");
  await page.getByLabel("Válido até").fill("2099-12-31");
  await page
    .getByLabel("Arquivo do encaminhamento")
    .setInputFiles(pdf("guia.pdf"));
  await page.getByRole("button", { name: "Salvar encaminhamento" }).click();

  await expect(page).toHaveURL(/\/encaminhamentos\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Válido", { exact: true })).toBeVisible();
  const url = await page
    .getByRole("link", { name: "guia.pdf" })
    .getAttribute("href");

  const download = await page.request.get(url);
  expect(download.status()).toBe(200);
  expect(download.headers()["cache-control"]).toBe("private, no-store");

  // Outro usuário, em outra sessão, recebe 404 na página e no arquivo.
  const outro = await browser.newPage();
  await novaConta(outro, "Bruno");
  expect((await outro.request.get(url)).status()).toBe(404);
  const pagina = await outro.goto(page.url());
  expect(pagina.status()).toBe(404);
  await outro.close();
});

test("encaminhamentos: formato não aceito e validade antes da emissão", async ({
  page,
}) => {
  await novaConta(page);
  await page.goto("/encaminhamentos/novo");
  await page.getByLabel("Especialidade").fill("Psicologia");
  await page.getByLabel("Data de emissão").fill("2026-02-10");
  await page.getByLabel("Válido até").fill("2026-01-10");
  await page.getByLabel("Arquivo do encaminhamento").setInputFiles({
    name: "laudo.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from([0x50, 0x4b, 3, 4, 0, 0]),
  });
  await page.getByRole("button", { name: "Salvar encaminhamento" }).click();

  await expect(
    page.getByText("Formato não aceito. Envie PDF, JPG ou PNG."),
  ).toBeVisible();
  await expect(
    page.getByText("A validade não pode ser anterior à emissão."),
  ).toBeVisible();
});
