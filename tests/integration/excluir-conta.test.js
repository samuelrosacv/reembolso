import { access } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  account,
  atendimentos,
  documentos,
  encaminhamentos,
  pacientes,
  profissionais,
  session,
  user,
} from "@/lib/db/schema";
import { excluirConta } from "@/lib/dal/conta";
import { anexarDocumento } from "@/lib/dal/documentos";
import { storage } from "@/lib/storage";
import { arquivoPdf } from "../support/arquivos";
import {
  cenarioBase,
  novoAtendimento,
  novoEncaminhamento,
} from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

const SENHA = "senha-segura-123";
const TABELAS_DO_USUARIO = [
  pacientes,
  profissionais,
  encaminhamentos,
  atendimentos,
  documentos,
];

/**
 * Cria uma conta real (com senha e sessão) pelo Better Auth e devolve o usuário,
 * os cabeçalhos com o cookie da sessão e um cenário com dados e arquivos.
 */
async function contaComDados() {
  const { headers: resposta, response } = await auth.api.signUpEmail({
    body: { name: "Carla Dias", email: "carla@exemplo.com", password: SENHA },
    returnHeaders: true,
  });
  const cookie = resposta
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const carla = {
    id: response.user.id,
    nome: "Carla Dias",
    email: "carla@exemplo.com",
  };

  entrarComo(carla);
  const [titular] = await db
    .select()
    .from(pacientes)
    .where(eq(pacientes.usuarioId, carla.id));
  const [psicologa] = await db
    .insert(profissionais)
    .values({
      usuarioId: carla.id,
      nome: "Dra. X",
      especialidade: "Psicologia",
    })
    .returning();
  const c = { titular, psicologa };
  const enc = await novoEncaminhamento(c);
  const { id } = await novoAtendimento(c, { encaminhamentoId: enc.id });
  await anexarDocumento({
    tipo: "recibo",
    atendimentoIds: [id],
    arquivo: arquivoPdf("recibo.pdf"),
  });
  return { carla, cabecalhos: new Headers({ cookie }) };
}

const linhasDo = async (usuarioId) => {
  const contagens = await Promise.all(
    TABELAS_DO_USUARIO.map((t) =>
      db
        .select({ n: sql`count(*)`.mapWith(Number) })
        .from(t)
        .where(eq(t.usuarioId, usuarioId)),
    ),
  );
  const [[u], [s], [a]] = await Promise.all([
    db
      .select({ n: sql`count(*)`.mapWith(Number) })
      .from(user)
      .where(eq(user.id, usuarioId)),
    db
      .select({ n: sql`count(*)`.mapWith(Number) })
      .from(session)
      .where(eq(session.userId, usuarioId)),
    db
      .select({ n: sql`count(*)`.mapWith(Number) })
      .from(account)
      .where(eq(account.userId, usuarioId)),
  ]);
  return contagens.reduce((total, [{ n }]) => total + n, u.n + s.n + a.n);
};

const pastaDo = (usuarioId) =>
  path.join(process.env.STORAGE_DIR, "usuarios", usuarioId);
const existe = (caminho) =>
  access(caminho).then(
    () => true,
    () => false,
  );

let base;
beforeEach(async () => {
  base = await cenarioBase(); // Ana e Bruno
  // Ana também tem dados e arquivos, para provar que não são afetados.
  const { id } = await novoAtendimento(base);
  await anexarDocumento({
    tipo: "comprovante_pagamento",
    atendimentoIds: [id],
    arquivo: arquivoPdf("pix.pdf"),
  });
});

afterEach(() => vi.restoreAllMocks());

describe("excluir conta (RF04, CA22)", () => {
  it("apaga todas as linhas e todos os arquivos do usuário", async () => {
    const { carla, cabecalhos } = await contaComDados();
    expect(await linhasDo(carla.id)).toBeGreaterThan(5);
    expect(await existe(pastaDo(carla.id))).toBe(true);

    await excluirConta({ senha: SENHA, cabecalhos });

    expect(await linhasDo(carla.id)).toBe(0);
    expect(await existe(pastaDo(carla.id))).toBe(false);
  });

  it("depois da exclusão, o login falha (CA22)", async () => {
    const { cabecalhos } = await contaComDados();
    await excluirConta({ senha: SENHA, cabecalhos });
    await expect(
      auth.api.signInEmail({
        body: { email: "carla@exemplo.com", password: SENHA },
      }),
    ).rejects.toThrow();
  });

  it("não afeta outro usuário", async () => {
    const antes = await linhasDo(base.ana.id);
    const { cabecalhos } = await contaComDados();
    await excluirConta({ senha: SENHA, cabecalhos });
    expect(await linhasDo(base.ana.id)).toBe(antes);
    expect(await existe(pastaDo(base.ana.id))).toBe(true);
  });

  it("senha errada não apaga nada", async () => {
    const { carla, cabecalhos } = await contaComDados();
    const antes = await linhasDo(carla.id);
    await expect(
      excluirConta({ senha: "senha-errada-999", cabecalhos }),
    ).rejects.toMatchObject({
      name: "ErroDeNegocio",
      campo: "senha",
      message: "Senha incorreta.",
    });
    expect(await linhasDo(carla.id)).toBe(antes);
    expect(await existe(pastaDo(carla.id))).toBe(true);
  });

  it("sem senha não exclui (o Better Auth aceitaria uma sessão recente)", async () => {
    const { carla, cabecalhos } = await contaComDados();
    await expect(excluirConta({ senha: "", cabecalhos })).rejects.toMatchObject(
      { campo: "senha" },
    );
    expect(await linhasDo(carla.id)).toBeGreaterThan(0);
  });

  it("se a limpeza de arquivos falhar, a conta sai e o log não tem dados pessoais", async () => {
    const { carla, cabecalhos } = await contaComDados();
    vi.spyOn(storage(), "apagarPrefixo").mockRejectedValueOnce(
      new Error(`falhou em usuarios/${carla.id}/`),
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await excluirConta({ senha: SENHA, cabecalhos });

    expect(await linhasDo(carla.id)).toBe(0);
    expect(log).toHaveBeenCalled();
    const registrado = JSON.stringify(log.mock.calls);
    for (const pessoal of [carla.id, carla.email, carla.nome]) {
      expect(registrado).not.toContain(pessoal);
    }
  });
});
