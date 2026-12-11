// Funções compartilhadas pelos testes e2e.

export const emailNovo = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.com`;

/** Cria uma conta nova e fica logado nela. */
export async function novaConta(page, nome = "Maria Silva") {
  const email = emailNovo();
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-segura-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/$/);
  return { email };
}

/** PDF mínimo (começa com %PDF) para upload. */
export const pdf = (nome = "documento.pdf") => ({
  name: nome,
  mimeType: "application/pdf",
  buffer: Buffer.from(`%PDF-1.7\n${nome}\n%%EOF`),
});
