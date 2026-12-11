import { expect, test } from "@playwright/test";

// E-mail único por execução, para não depender do estado do banco de teste.
const emailNovo = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.com`;

async function cadastrar(
  page,
  { nome = "Maria Silva", email, senha = "senha-segura-123" },
) {
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
}

test("CA01: visitante é redirecionado para o login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("cadastro → painel → sair → entrar", async ({ page }) => {
  const email = emailNovo();
  await cadastrar(page, { email });

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Olá, Maria" })).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  // Depois de sair, a área logada volta a exigir login.
  await page.goto("/");
  await expect(page).toHaveURL(/\/entrar$/);

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-segura-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Maria" })).toBeVisible();
});

test("CA02: e-mail já cadastrado mostra erro no campo", async ({
  page,
  context,
}) => {
  const email = emailNovo();
  await cadastrar(page, { email });
  await expect(page).toHaveURL(/\/$/);
  await context.clearCookies();

  await cadastrar(page, { nome: "Outra Pessoa", email: email.toUpperCase() });
  const campo = page.getByLabel("E-mail");
  await expect(
    page.getByText("Já existe uma conta com este e-mail."),
  ).toBeVisible();
  await expect(campo).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/cadastro$/);
});

test("senha errada mostra mensagem genérica", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(emailNovo());
  await page.getByLabel("Senha").fill("qualquer-senha");
  await page.getByRole("button", { name: "Entrar" }).click();
  // O Next também tem um anunciador de rotas com role="alert"; filtramos pelo texto.
  await expect(
    page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." }),
  ).toBeVisible();
});

test("erros de validação ficam associados aos campos (RNF06)", async ({
  page,
}) => {
  await page.goto("/cadastro");
  await page.getByRole("button", { name: "Criar conta" }).click();

  const nome = page.getByLabel("Nome");
  await expect(nome).toHaveAttribute("aria-invalid", "true");
  await expect(nome).toHaveAccessibleDescription("Informe seu nome.");
});
