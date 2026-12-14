// Funções compartilhadas pelos testes e2e.

import { crc32, deflateSync } from "node:zlib";
import { expect } from "@playwright/test";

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

/** "AAAA-MM-DDTHH:mm" no horário de São Paulo, deslocado em dias a partir de agora. */
export function dataHoraLocal(dias, hora = "14:00") {
  const instante = new Date(Date.now() + dias * 86_400_000);
  const data = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(instante);
  return `${data}T${hora}`;
}

/** Cadastra um profissional pela interface. */
export async function novoProfissional(
  page,
  {
    nome = "Dra. Paula Reis",
    especialidade = "Psicologia",
    valor = "250",
  } = {},
) {
  await page.goto("/profissionais/novo");
  await page.getByLabel("Nome completo").fill(nome);
  await page.getByLabel("Especialidade").fill(especialidade);
  if (valor) await page.getByLabel("Valor da sessão (opcional)").fill(valor);
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.waitForURL(/\/profissionais$/);
}

/** Cadastra um encaminhamento pela interface (do Titular, se `paciente` não for dado). */
export async function novoEncaminhamentoUI(
  page,
  { emitidoEm = "2026-01-01", validoAte = "2099-12-31", paciente } = {},
) {
  await page.goto("/encaminhamentos/novo");
  if (paciente) {
    await page.getByLabel("Paciente").selectOption({ label: paciente });
  }
  await page.getByLabel("Especialidade").fill("Psicologia");
  await page.getByLabel("Data de emissão").fill(emitidoEm);
  await page.getByLabel("Válido até").fill(validoAte);
  await page
    .getByLabel("Arquivo do encaminhamento")
    .setInputFiles(pdf("encaminhamento.pdf"));
  await page.getByRole("button", { name: "Salvar encaminhamento" }).click();
  await page.waitForURL(/\/encaminhamentos\/[0-9a-f-]{36}$/);
}

/** Registra um atendimento pela interface e abre o detalhe. */
export async function novoAtendimentoUI(
  page,
  { dias = -1, profissional = /Dra\. Paula Reis/, paciente } = {},
) {
  await page.goto("/atendimentos/novo");
  if (paciente) {
    await page.getByLabel("Paciente").selectOption({ label: paciente });
  }
  await page
    .getByLabel("Profissional")
    .selectOption({ label: await rotuloOpcao(page, profissional) });
  await page.getByLabel("Data e hora da sessão").fill(dataHoraLocal(dias));
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.waitForURL(/\/atendimentos\/[0-9a-f-]{36}$/);
  return page.url();
}

async function rotuloOpcao(page, padrao) {
  const rotulos = await page
    .getByLabel("Profissional")
    .locator("option")
    .allTextContents();
  return rotulos.find((r) => padrao.test(r));
}

/** No detalhe do atendimento: Anexar → tipo → arquivo (RNF04). */
export async function anexarUI(page, tipo, nome) {
  await page.getByRole("button", { name: "Anexar documento" }).click();
  const seletor = page.waitForEvent("filechooser");
  await page.getByText(tipo, { exact: true }).last().click();
  await (await seletor).setFiles(pdf(nome));
  await expect(page.getByRole("link", { name: nome })).toBeVisible();
}

/**
 * PNG de uma "foto" grande (4000 × 3000, blocos de cor aleatória), com mais de 4 MB.
 * Serve para testar a redução no navegador (RF20).
 */
export function pngGrande(nome = "foto.png", largura = 4000, altura = 3000) {
  const bloco = 2;
  const linhas = [];
  for (let y = 0; y < altura; y += bloco) {
    const linha = Buffer.alloc(1 + largura * 3); // filtro 0 + RGB
    for (let x = 0; x < largura; x += bloco) {
      const cor = [0, 1, 2].map(() => Math.floor(Math.random() * 256));
      for (let i = 0; i < bloco; i++) linha.set(cor, 1 + (x + i) * 3);
    }
    for (let i = 0; i < bloco; i++) linhas.push(linha);
  }
  const pedaco = (tipo, dados) => {
    const tamanho = Buffer.alloc(4);
    tamanho.writeUInt32BE(dados.length);
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(corpo));
    return Buffer.concat([tamanho, corpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco("IHDR", ihdr),
    pedaco("IDAT", deflateSync(Buffer.concat(linhas))),
    pedaco("IEND", Buffer.alloc(0)),
  ]);
  return { name: nome, mimeType: "image/png", buffer };
}
