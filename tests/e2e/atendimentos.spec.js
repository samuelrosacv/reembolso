import { expect, test } from "@playwright/test";
import {
  dataHoraLocal,
  novaConta,
  novoAtendimentoUI,
  novoEncaminhamentoUI,
  novoProfissional,
  pdf,
  pngGrande,
} from "./apoio";

test.beforeEach(async ({ page }) => {
  await novaConta(page);
  await novoProfissional(page);
});

test("CA03: o valor vem do profissional", async ({ page }) => {
  await page.goto("/atendimentos/novo");
  await page.getByLabel("Profissional").selectOption({ index: 1 });
  await expect(page.getByLabel("Valor pago (R$)")).toHaveValue("250,00");
});

test("CA04: sessão amanhã fica Agendada", async ({ page }) => {
  await novoAtendimentoUI(page, { dias: 1 });
  await expect(
    page.getByText("Agendado", { exact: true }).first(),
  ).toBeVisible();
});

test("CA05: sessão ontem fica Aguardando pagamento", async ({ page }) => {
  await novoAtendimentoUI(page, { dias: -1 });
  await expect(page.getByText("Aguardando pagamento").first()).toBeVisible();
});

test("anexar comprovante em 3 toques e remover (RF18, RNF04)", async ({
  page,
}) => {
  await novoAtendimentoUI(page);

  // Toque 1: Anexar. Toque 2: tipo (abre o seletor). Toque 3: o arquivo.
  await page.getByRole("button", { name: "Anexar documento" }).click();
  // RNF06: no teclado, o foco vai direto para o primeiro tipo.
  await expect(page.getByLabel("Comprovante de pagamento")).toBeFocused();
  const seletor = page.waitForEvent("filechooser");
  await page
    .getByText("Comprovante de pagamento", { exact: true })
    .last()
    .click();
  await (await seletor).setFiles(pdf("pix.pdf"));

  const link = page.getByRole("link", { name: "pix.pdf" });
  await expect(link).toBeVisible();
  const download = await page.request.get(await link.getAttribute("href"));
  expect(download.status()).toBe(200);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Remover pix.pdf" }).click();
  await expect(link).toHaveCount(0);
});

test("CA19: erro de formato e de tamanho no upload", async ({ page }) => {
  await novoAtendimentoUI(page);
  await page.getByRole("button", { name: "Anexar documento" }).click();
  const seletor = page.waitForEvent("filechooser");
  await page.getByText("Recibo / NF", { exact: true }).last().click();
  await (
    await seletor
  ).setFiles([
    {
      name: "recibo.docx",
      mimeType: "application/pdf",
      buffer: Buffer.from([0x50, 0x4b, 3, 4]),
    },
    {
      name: "grande.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.concat([
        Buffer.from("%PDF"),
        Buffer.alloc(11 * 1024 * 1024),
      ]),
    },
  ]);

  const alerta = page.getByRole("alert").filter({ hasText: "recibo.docx" });
  await expect(alerta).toContainText(
    "recibo.docx: Formato não aceito. Envie PDF, JPG ou PNG.",
  );
  await expect(alerta).toContainText("grande.pdf: O arquivo passa de 4 MB.");
});

test("CA20: um recibo para duas sessões; remover de uma mantém na outra", async ({
  page,
}) => {
  const primeira = await novoAtendimentoUI(page, { dias: -8 });
  const segunda = await novoAtendimentoUI(page, { dias: -1 });

  await page.getByRole("button", { name: "Anexar documento" }).click();
  await page.getByText(/Aplicar também a outras sessões/).click();
  await page.getByRole("checkbox").first().check();
  const seletor = page.waitForEvent("filechooser");
  await page.getByText("Recibo / NF", { exact: true }).last().click();
  await (await seletor).setFiles(pdf("recibo-mensal.pdf"));
  await expect(
    page.getByText("Também em 1 outra(s) sessão(ões)"),
  ).toBeVisible();

  await page.goto(primeira);
  await expect(
    page.getByRole("link", { name: "recibo-mensal.pdf" }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Remover recibo-mensal.pdf" }).click();
  await expect(
    page.getByRole("link", { name: "recibo-mensal.pdf" }),
  ).toHaveCount(0);

  await page.goto(segunda);
  await expect(
    page.getByRole("link", { name: "recibo-mensal.pdf" }),
  ).toBeVisible();
});

test("CA08: encaminhamento vencido não é sugerido e mostra aviso se escolhido", async ({
  page,
}) => {
  await novoEncaminhamentoUI(page, {
    emitidoEm: "2026-01-01",
    validoAte: "2026-03-01",
  });
  await page.goto("/atendimentos/novo");
  await page.getByLabel("Profissional").selectOption({ index: 1 });
  await page.getByLabel("Data e hora da sessão").fill("2026-03-10T14:00");

  const select = page.getByLabel("Encaminhamento (opcional)");
  await expect(select.locator('optgroup[label="Sugeridos"]')).toHaveCount(0);
  await expect(
    page.getByText("Nenhum encaminhamento válido para esta sessão."),
  ).toBeVisible();

  await select.selectOption({ index: 1 });
  await expect(
    page.getByText("Atenção: este encaminhamento venceu em 01/03/2026."),
  ).toBeVisible();
});

test("encaminhamento válido é sugerido", async ({ page }) => {
  await novoEncaminhamentoUI(page);
  await page.goto("/atendimentos/novo");
  await page.getByLabel("Profissional").selectOption({ index: 1 });
  await page.getByLabel("Data e hora da sessão").fill(dataHoraLocal(-1));
  await expect(
    page
      .getByLabel("Encaminhamento (opcional)")
      .locator('optgroup[label="Sugeridos"] option'),
  ).toHaveCount(1);
});

test("RF20: foto de mais de 4 MB é reduzida no aparelho e aceita", async ({
  page,
}) => {
  const foto = pngGrande();
  expect(foto.buffer.length).toBeGreaterThan(4 * 1024 * 1024);

  await novoAtendimentoUI(page);
  await page.getByRole("button", { name: "Anexar documento" }).click();
  const seletor = page.waitForEvent("filechooser");
  await page.getByText("Recibo / NF", { exact: true }).last().click();
  await (await seletor).setFiles(foto);

  // Vira JPEG, com o lado maior de até 2000 px, e cabe no limite.
  const link = page.getByRole("link", { name: "foto.jpg" });
  await expect(link).toBeVisible({ timeout: 15_000 });
  const download = await page.request.get(await link.getAttribute("href"));
  expect(download.headers()["content-type"]).toBe("image/jpeg");
  expect((await download.body()).length).toBeLessThan(4 * 1024 * 1024);
});
