import { rm } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { encaminhamentos } from "@/lib/db/schema";
import {
  atualizarEncaminhamento,
  criarEncaminhamento,
  excluirEncaminhamento,
  lerArquivoEncaminhamento,
  listarEncaminhamentos,
  obterEncaminhamento,
} from "@/lib/dal/encaminhamentos";
import { criarDependente, listarPacientes } from "@/lib/dal/pacientes";
import { storage } from "@/lib/storage";
import { esquemaNovoEncaminhamento } from "@/lib/validacao/encaminhamentos";
import { arquivoPdf } from "../support/arquivos";
import { limparBanco } from "../support/banco";
import { entrarComo } from "../support/sessao-falsa";
import { criarUsuario } from "../support/usuarios";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let ana;
let bruno;
let titularAna;

const dados = (extra = {}) => ({
  pacienteId: titularAna.id,
  especialidade: "Psicologia",
  emitidoEm: "2026-01-10",
  validoAte: "2099-12-31",
  observacoes: null,
  ...extra,
});

const texto = async (lido) => new Response(lido.corpo).text();

beforeEach(async () => {
  await limparBanco();
  await rm(process.env.STORAGE_DIR, { recursive: true, force: true });
  ana = await criarUsuario("Ana");
  bruno = await criarUsuario("Bruno");
  entrarComo(ana);
  [titularAna] = await listarPacientes();
});

describe("encaminhamentos", () => {
  it("cria com arquivo e devolve o arquivo ao dono (RF12)", async () => {
    const { id } = await criarEncaminhamento(dados(), arquivoPdf("guia.pdf"));

    expect(await obterEncaminhamento(id)).toMatchObject({
      pacienteNome: "Ana",
      especialidade: "Psicologia",
      arquivoNome: "guia.pdf",
      situacao: { tipo: "valido" },
    });
    const lido = await lerArquivoEncaminhamento(id);
    expect(lido.mime).toBe("application/pdf");
    expect(await texto(lido)).toContain("guia.pdf");
  });

  it("a chave do arquivo não contém o nome original (plan.md, seção 6)", async () => {
    const { id } = await criarEncaminhamento(
      dados(),
      arquivoPdf("laudo-CID-F41.pdf"),
    );
    const [linha] = await db
      .select()
      .from(encaminhamentos)
      .where(eq(encaminhamentos.id, id));
    expect(linha.arquivoChave).toMatch(
      new RegExp(`^usuarios/${ana.id}/[0-9a-f-]{36}$`),
    );
  });

  it("filtra por paciente e marca a situação (RF15)", async () => {
    const filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
    await criarEncaminhamento(dados({ validoAte: "2026-01-31" }), arquivoPdf());
    await criarEncaminhamento(dados({ pacienteId: filha.id }), arquivoPdf());

    const daFilha = await listarEncaminhamentos({ pacienteId: filha.id });
    expect(daFilha.map((e) => e.pacienteNome)).toEqual(["Bia"]);

    const todos = await listarEncaminhamentos();
    expect(todos.map((e) => e.situacao.tipo)).toEqual(["valido", "vencido"]);
  });

  it("não aceita paciente de outro usuário", async () => {
    entrarComo(bruno);
    await expect(criarEncaminhamento(dados(), arquivoPdf())).rejects.toThrow(
      "Escolha o paciente.",
    );
  });

  it("se o banco falhar, o arquivo gravado é apagado", async () => {
    // Validade antes da emissão: o CHECK do banco rejeita.
    const salvar = vi.spyOn(storage(), "salvar");
    await expect(
      criarEncaminhamento(dados({ validoAte: "2025-01-01" }), arquivoPdf()),
    ).rejects.toThrow();
    const chave = salvar.mock.calls.at(-1)[0];
    expect(await storage().ler(chave)).toBeNull();
    salvar.mockRestore();
  });

  it("edita os campos", async () => {
    const { id } = await criarEncaminhamento(dados(), arquivoPdf());
    await atualizarEncaminhamento(id, {
      especialidade: "Fisioterapia",
      emitidoEm: "2026-02-01",
      validoAte: "2026-08-01",
      observacoes: "Guia nova",
    });
    expect(await obterEncaminhamento(id)).toMatchObject({
      especialidade: "Fisioterapia",
      observacoes: "Guia nova",
    });
  });

  it("excluir apaga o registro e o arquivo", async () => {
    const salvar = vi.spyOn(storage(), "salvar");
    const { id } = await criarEncaminhamento(dados(), arquivoPdf());
    const chave = salvar.mock.calls.at(-1)[0];
    salvar.mockRestore();

    expect(await excluirEncaminhamento(id)).toBe(true);
    expect(await obterEncaminhamento(id)).toBeNull();
    expect(await storage().ler(chave)).toBeNull();
  });

  it("isolamento: Bruno não vê, não edita, não exclui e não baixa (RNF01)", async () => {
    const { id } = await criarEncaminhamento(dados(), arquivoPdf());
    entrarComo(bruno);
    expect(await listarEncaminhamentos()).toEqual([]);
    expect(await obterEncaminhamento(id)).toBeNull();
    expect(await lerArquivoEncaminhamento(id)).toBeNull();
    expect(await atualizarEncaminhamento(id, dados())).toBeNull();
    expect(await excluirEncaminhamento(id)).toBe(false);

    entrarComo(ana);
    expect(await obterEncaminhamento(id)).not.toBeNull();
  });
});

describe("esquemaNovoEncaminhamento", () => {
  const base = {
    pacienteId: "11111111-1111-4111-8111-111111111111",
    especialidade: "Psicologia",
    emitidoEm: "2026-01-10",
    validoAte: "2026-07-10",
  };

  it("aceita dados válidos", () => {
    expect(esquemaNovoEncaminhamento.safeParse(base).success).toBe(true);
  });

  it("rejeita validade anterior à emissão (RF13)", () => {
    const r = esquemaNovoEncaminhamento.safeParse({
      ...base,
      validoAte: "2026-01-09",
    });
    expect(r.error.issues[0]).toMatchObject({
      path: ["validoAte"],
      message: "A validade não pode ser anterior à emissão.",
    });
  });

  it("rejeita emissão no futuro", () => {
    const r = esquemaNovoEncaminhamento.safeParse({
      ...base,
      emitidoEm: "2099-01-01",
      validoAte: "2099-02-01",
    });
    expect(r.error.issues[0].message).toBe("A emissão não pode ser no futuro.");
  });
});
