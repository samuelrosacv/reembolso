import { expect, test } from "@playwright/test";
import {
  anexarUI,
  novaConta,
  novoAtendimentoUI,
  novoProfissional,
} from "./apoio";

const SENHA = "senha-segura-123"; // a mesma de novaConta

/** Conta com um atendimento e um recibo. Devolve as URLs e o e-mail. */
async function contaComRecibo(page) {
  const { email } = await novaConta(page);
  await novoProfissional(page);
  const atendimento = await novoAtendimentoUI(page);
  await anexarUI(page, "Recibo / NF", "recibo.pdf");
  const recibo = await page
    .getByRole("link", { name: "recibo.pdf" })
    .getAttribute("href");
  return { email, atendimento, recibo };
}

test("CA18: atendimento e recibo de outro usuário respondem 404", async ({
  page,
}) => {
  const deB = await contaComRecibo(page);
  expect((await page.request.get(deB.recibo)).status()).toBe(200);
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL(/\/entrar$/);

  await novaConta(page, "Usuária A");
  const tela = await page.goto(deB.atendimento);
  expect(tela.status()).toBe(404);
  await expect(page.getByText("recibo.pdf")).toHaveCount(0);
  expect((await page.request.get(deB.recibo)).status()).toBe(404);
});

test("CA22: depois de excluir a conta, o login falha e o arquivo some", async ({
  page,
}) => {
  const { email, recibo } = await contaComRecibo(page);

  await page.getByRole("link", { name: /Minha conta/ }).click();
  await expect(page).toHaveURL(/\/conta$/);

  // Senha errada: nada é excluído.
  await page.getByLabel("Confirme com sua senha").fill("senha-errada-999");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  await expect(page.getByText("Senha incorreta.")).toBeVisible();

  await page.getByLabel("Confirme com sua senha").fill(SENHA);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  await page.waitForURL(/\/entrar\?conta=excluida$/);
  await expect(
    page.getByText("Sua conta e todos os seus dados foram excluídos."),
  ).toBeVisible();

  // Sem sessão, o arquivo não sai.
  const semSessao = await page.request.get(recibo, { maxRedirects: 0 });
  expect(semSessao.status()).not.toBe(200);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();

  // Nem com outra conta: o documento não existe mais.
  await novaConta(page, "Outra Pessoa");
  expect((await page.request.get(recibo)).status()).toBe(404);
});
