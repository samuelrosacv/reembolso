// T062: varredura de isolamento (RNF01, CA18).
// Ana chama cada função exportada da DAL e cada rota de API usando os IDs de Bruno.
// O resultado tem de ser "não encontrado" ou vazio, e os dados de Bruno não podem mudar.
// O teste falha se uma função exportada da DAL ou uma rota de API não tiver caso aqui.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { asc, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET as baixarDocumento } from "@/app/api/documentos/[id]/route";
import { POST as enviarDocumento } from "@/app/api/documentos/route";
import { GET as baixarEncaminhamento } from "@/app/api/encaminhamentos/[id]/arquivo/route";
import { POST as enviarEncaminhamento } from "@/app/api/encaminhamentos/route";
import { db } from "@/lib/db";
import {
  atendimentoDocumentos,
  atendimentos,
  documentos,
  encaminhamentos,
  pacientes,
  profissionais,
} from "@/lib/db/schema";
import * as dalAtendimentos from "@/lib/dal/atendimentos";
import * as dalConta from "@/lib/dal/conta";
import * as dalDocumentos from "@/lib/dal/documentos";
import * as dalEncaminhamentos from "@/lib/dal/encaminhamentos";
import * as dalPacientes from "@/lib/dal/pacientes";
import * as dalPainel from "@/lib/dal/painel";
import * as dalProfissionais from "@/lib/dal/profissionais";
import * as dalTitular from "@/lib/dal/titular";
import { novaChave, storage } from "@/lib/storage";
import { arquivoPdf, pdf } from "../support/arquivos";
import { cenarioBase, novoAtendimento } from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

const MODULOS = {
  atendimentos: dalAtendimentos,
  conta: dalConta,
  documentos: dalDocumentos,
  encaminhamentos: dalEncaminhamentos,
  pacientes: dalPacientes,
  painel: dalPainel,
  profissionais: dalProfissionais,
  titular: dalTitular,
};

// Módulos de src/lib/dal sem funções de dados: a sessão (substituída nos testes) e os erros.
const MODULOS_SEM_DADOS = ["sessao", "erros"];

let c; // cenário: Ana (logada) e Bruno
let b; // IDs de Bruno
let antes; // retrato dos dados de Bruno

/** Todas as linhas e arquivos de Bruno, para comparar antes e depois. */
async function retratoDeBruno() {
  const de = (tabela) =>
    db
      .select()
      .from(tabela)
      .where(eq(tabela.usuarioId, c.bruno.id))
      .orderBy(asc(tabela.id));
  const vinculos = await db
    .select({
      atendimentoId: atendimentoDocumentos.atendimentoId,
      documentoId: atendimentoDocumentos.documentoId,
    })
    .from(atendimentoDocumentos)
    .innerJoin(
      atendimentos,
      eq(atendimentos.id, atendimentoDocumentos.atendimentoId),
    )
    .where(eq(atendimentos.usuarioId, c.bruno.id))
    .orderBy(asc(atendimentoDocumentos.documentoId));
  const pasta = path.join(process.env.STORAGE_DIR, "usuarios", c.bruno.id);
  const arquivos = (await readdir(pasta)).toSorted();
  return JSON.stringify({
    pacientes: await de(pacientes),
    profissionais: await de(profissionais),
    encaminhamentos: await de(encaminhamentos),
    atendimentos: await de(atendimentos),
    documentos: await de(documentos),
    vinculos,
    arquivos,
  });
}

beforeAll(async () => {
  c = await cenarioBase();

  // Bruno com dados completos.
  entrarComo(c.bruno);
  const [titular] = await dalPacientes.listarPacientes();
  const dependente = await dalPacientes.criarDependente({
    nome: "Filho do Bruno",
    parentesco: "filho",
  });
  const profissional = await dalProfissionais.criarProfissional({
    nome: "Dr. Bruno",
    especialidade: "Psicologia",
    conselho: null,
    registro: null,
    telefone: null,
    valorPadraoCentavos: 20000,
    ativo: true,
  });
  const cb = { titular, psicologa: profissional };
  const encaminhamento = await dalEncaminhamentos.criarEncaminhamento(
    {
      pacienteId: titular.id,
      especialidade: "Psicologia",
      emitidoEm: "2026-01-01",
      validoAte: "2099-12-31",
      observacoes: null,
    },
    arquivoPdf(),
  );
  // Um atendimento que avançaria se a DAL vazasse (tem comprovante)...
  const { id: atendimento } = await novoAtendimento(cb, {
    encaminhamentoId: encaminhamento.id,
  });
  const documento = await dalDocumentos.anexarDocumento({
    tipo: "comprovante_pagamento",
    atendimentoIds: [atendimento],
    arquivo: arquivoPdf("pix.pdf"),
  });
  // ...e um com uma mudança que poderia ser desfeita.
  const { id: comDesfazer } = await novoAtendimento(cb);
  await dalDocumentos.anexarDocumento({
    tipo: "comprovante_pagamento",
    atendimentoIds: [comDesfazer],
    arquivo: arquivoPdf("pix2.pdf"),
  });
  await dalAtendimentos.transicionarAtendimento(comDesfazer, "pagar", {
    pagoEm: "2026-01-05",
  });
  // Um documento sem vínculo (o que apagarDocumentosOrfaos apagaria).
  const chaveOrfa = novaChave(c.bruno.id);
  await storage().salvar(chaveOrfa, pdf("orfao"), { mime: "application/pdf" });
  const [orfao] = await db
    .insert(documentos)
    .values({
      usuarioId: c.bruno.id,
      tipo: "recibo",
      chave: chaveOrfa,
      nomeOriginal: "orfao.pdf",
      mime: "application/pdf",
      bytes: 10,
    })
    .returning();

  b = {
    titular: titular.id,
    dependente: dependente.id,
    profissional: profissional.id,
    encaminhamento: encaminhamento.id,
    atendimento,
    comDesfazer,
    documento: documento.id,
    orfao: orfao.id,
  };

  entrarComo(c.ana);
  antes = await retratoDeBruno();
});

const naoContemDeBruno = (lista) => {
  const deBruno = new Set(Object.values(b));
  expect(lista.filter((x) => deBruno.has(x.id))).toEqual([]);
};

const dadosAtendimento = () => ({
  pacienteId: c.titular.id,
  profissionalId: c.psicologa.id,
  encaminhamentoId: null,
  sessaoEm: new Date("2026-01-01T13:00:00Z"),
  valorPagoCentavos: 100,
  observacoes: "invadido",
});

/** Um caso por função exportada: "modulo.funcao" → verificação como Ana. */
const CASOS = {
  // --- atendimentos ---
  "atendimentos.criarAtendimento": async () => {
    for (const campo of [
      { pacienteId: b.titular },
      { profissionalId: b.profissional },
      { encaminhamentoId: b.encaminhamento },
    ]) {
      await expect(
        dalAtendimentos.criarAtendimento({ ...dadosAtendimento(), ...campo }),
      ).rejects.toMatchObject({ name: "ErroDeNegocio" });
    }
  },
  "atendimentos.atualizarAtendimento": async () => {
    expect(
      await dalAtendimentos.atualizarAtendimento(
        b.atendimento,
        dadosAtendimento(),
      ),
    ).toBeNull();
  },
  "atendimentos.excluirAtendimento": async () => {
    expect(await dalAtendimentos.excluirAtendimento(b.atendimento)).toBe(false);
  },
  "atendimentos.apagarDocumentosOrfaos": async () => {
    expect(
      await dalAtendimentos.apagarDocumentosOrfaos(db, c.ana.id, [b.orfao]),
    ).toEqual([]);
  },
  "atendimentos.obterAtendimento": async () => {
    expect(await dalAtendimentos.obterAtendimento(b.atendimento)).toBeNull();
  },
  "atendimentos.listarAtendimentos": async () => {
    naoContemDeBruno(await dalAtendimentos.listarAtendimentos());
    expect(
      await dalAtendimentos.listarAtendimentos({ pacienteId: b.titular }),
    ).toEqual([]);
    expect(
      await dalAtendimentos.listarAtendimentos({
        profissionalId: b.profissional,
      }),
    ).toEqual([]);
  },
  "atendimentos.totaisAtendimentos": async () => {
    expect(
      await dalAtendimentos.totaisAtendimentos({ pacienteId: b.titular }),
    ).toMatchObject({ quantidade: 0 });
    expect(await dalAtendimentos.totaisAtendimentos()).toMatchObject({
      quantidade: 0,
    });
  },
  "atendimentos.listarSessoesIrmas": async () => {
    expect(await dalAtendimentos.listarSessoesIrmas(b.atendimento)).toEqual([]);
  },
  "atendimentos.transicionarAtendimento": async () => {
    expect(
      await dalAtendimentos.transicionarAtendimento(b.atendimento, "pagar", {
        pagoEm: "2026-01-05",
      }),
    ).toBeNull();
  },
  "atendimentos.transicionarEmLote": async () => {
    await expect(
      dalAtendimentos.transicionarEmLote([b.atendimento], "pagar", {
        pagoEm: "2026-01-05",
      }),
    ).rejects.toThrow(/não encontrado/i);
  },
  "atendimentos.desfazerUltimaMudanca": async () => {
    expect(
      await dalAtendimentos.desfazerUltimaMudanca(b.comDesfazer),
    ).toBeNull();
  },
  "atendimentos.sugerirValorReembolsado": async () => {
    expect(
      await dalAtendimentos.sugerirValorReembolsado(b.atendimento),
    ).toBeNull();
  },

  // --- conta ---
  // A conta excluída é sempre a da sessão dos cabeçalhos; sem sessão, nada acontece.
  "conta.excluirConta": async () => {
    await expect(
      dalConta.excluirConta({ senha: "qualquer", cabecalhos: new Headers() }),
    ).rejects.toThrow();
  },

  // --- documentos ---
  "documentos.anexarDocumento": async () => {
    await expect(
      dalDocumentos.anexarDocumento({
        tipo: "recibo",
        atendimentoIds: [b.atendimento],
        arquivo: arquivoPdf("intruso.pdf"),
      }),
    ).rejects.toThrow(/não encontrado/i);
  },
  "documentos.desvincularDocumento": async () => {
    expect(
      await dalDocumentos.desvincularDocumento(b.atendimento, b.documento),
    ).toBe(false);
  },
  "documentos.lerDocumento": async () => {
    expect(await dalDocumentos.lerDocumento(b.documento)).toBeNull();
  },

  // --- encaminhamentos ---
  "encaminhamentos.listarEncaminhamentos": async () => {
    naoContemDeBruno(await dalEncaminhamentos.listarEncaminhamentos());
    expect(
      await dalEncaminhamentos.listarEncaminhamentos({ pacienteId: b.titular }),
    ).toEqual([]);
  },
  "encaminhamentos.obterEncaminhamento": async () => {
    expect(
      await dalEncaminhamentos.obterEncaminhamento(b.encaminhamento),
    ).toBeNull();
  },
  "encaminhamentos.criarEncaminhamento": async () => {
    await expect(
      dalEncaminhamentos.criarEncaminhamento(
        {
          pacienteId: b.titular,
          especialidade: "Psicologia",
          emitidoEm: "2026-01-01",
          validoAte: "2026-12-31",
          observacoes: null,
        },
        arquivoPdf(),
      ),
    ).rejects.toMatchObject({ name: "ErroDeNegocio" });
  },
  "encaminhamentos.atualizarEncaminhamento": async () => {
    expect(
      await dalEncaminhamentos.atualizarEncaminhamento(b.encaminhamento, {
        especialidade: "Invadido",
        emitidoEm: "2026-01-01",
        validoAte: "2026-12-31",
        observacoes: null,
      }),
    ).toBeNull();
  },
  "encaminhamentos.excluirEncaminhamento": async () => {
    expect(
      await dalEncaminhamentos.excluirEncaminhamento(b.encaminhamento),
    ).toBe(false);
  },
  "encaminhamentos.lerArquivoEncaminhamento": async () => {
    expect(
      await dalEncaminhamentos.lerArquivoEncaminhamento(b.encaminhamento),
    ).toBeNull();
  },

  // --- pacientes ---
  "pacientes.listarPacientes": async () => {
    naoContemDeBruno(await dalPacientes.listarPacientes());
  },
  "pacientes.obterPaciente": async () => {
    expect(await dalPacientes.obterPaciente(b.dependente)).toBeNull();
    expect(await dalPacientes.obterPaciente(b.titular)).toBeNull();
  },
  // Não recebe ids: o dependente é sempre criado para quem está logado.
  "pacientes.criarDependente": async () => {
    await dalPacientes.criarDependente({ nome: "Da Ana", parentesco: "outro" });
  },
  "pacientes.atualizarPaciente": async () => {
    expect(
      await dalPacientes.atualizarPaciente(b.dependente, {
        nome: "Invadido",
        parentesco: "outro",
      }),
    ).toBeNull();
  },
  "pacientes.excluirPaciente": async () => {
    expect(await dalPacientes.excluirPaciente(b.dependente)).toBe(false);
  },

  // --- painel ---
  "painel.obterPainel": async () => {
    const painel = await dalPainel.obterPainel();
    expect(painel.grupos.every((g) => g.quantidade === 0)).toBe(true);
    naoContemDeBruno(painel.protocolos);
    naoContemDeBruno(painel.encaminhamentosAVencer);
  },

  // --- profissionais ---
  "profissionais.listarProfissionais": async () => {
    naoContemDeBruno(await dalProfissionais.listarProfissionais());
  },
  "profissionais.obterProfissional": async () => {
    expect(await dalProfissionais.obterProfissional(b.profissional)).toBeNull();
  },
  // Não recebe ids: o profissional é sempre criado para quem está logado.
  "profissionais.criarProfissional": async () => {
    await dalProfissionais.criarProfissional({
      nome: "Da Ana",
      especialidade: "Fisioterapia",
      conselho: null,
      registro: null,
      telefone: null,
      valorPadraoCentavos: null,
      ativo: true,
    });
  },
  "profissionais.atualizarProfissional": async () => {
    expect(
      await dalProfissionais.atualizarProfissional(b.profissional, {
        nome: "Invadido",
        especialidade: "X",
        conselho: null,
        registro: null,
        telefone: null,
        valorPadraoCentavos: null,
        ativo: false,
      }),
    ).toBeNull();
  },
  "profissionais.excluirProfissional": async () => {
    expect(await dalProfissionais.excluirProfissional(b.profissional)).toBe(
      false,
    );
  },

  // --- titular ---
  // Chamada só pelo hook de cadastro do Better Auth, com o id do usuário recém-criado.
  // É idempotente: com o id de Bruno, não altera o Titular dele.
  "titular.criarTitular": async () => {
    await dalTitular.criarTitular(c.bruno.id, "Invadido");
  },
};

/** Uma rota de API por arquivo/método: "caminho MÉTODO" → verificação como Ana. */
const ROTAS = {
  "documentos/[id]/route.js GET": async () => {
    const resposta = await baixarDocumento(new Request("http://localhost"), {
      params: Promise.resolve({ id: b.documento }),
    });
    expect(resposta.status).toBe(404);
  },
  "documentos/route.js POST": async () => {
    const form = new FormData();
    form.set("tipo", "recibo");
    form.append("atendimentoIds", b.atendimento);
    form.set(
      "arquivo",
      new File([pdf("x")], "x.pdf", { type: "application/pdf" }),
    );
    const resposta = await enviarDocumento(
      new Request("http://localhost/api/documentos", {
        method: "POST",
        body: form,
      }),
    );
    expect([400, 404]).toContain(resposta.status);
  },
  "encaminhamentos/[id]/arquivo/route.js GET": async () => {
    const resposta = await baixarEncaminhamento(
      new Request("http://localhost"),
      { params: Promise.resolve({ id: b.encaminhamento }) },
    );
    expect(resposta.status).toBe(404);
  },
  "encaminhamentos/route.js POST": async () => {
    const form = new FormData();
    form.set("pacienteId", b.titular);
    form.set("especialidade", "Psicologia");
    form.set("emitidoEm", "2026-01-01");
    form.set("validoAte", "2026-12-31");
    form.set(
      "arquivo",
      new File([pdf("x")], "x.pdf", { type: "application/pdf" }),
    );
    const resposta = await enviarEncaminhamento(
      new Request("http://localhost/api/encaminhamentos", {
        method: "POST",
        body: form,
      }),
    );
    expect(resposta.status).toBe(400);
  },
};

// Rotas que não acessam dados do domínio.
const ROTAS_ISENTAS = {
  "auth/[...all]/route.js": "Better Auth: cadastro, login e sessão.",
};

describe("cobertura da varredura", () => {
  it("toda função exportada da DAL tem um caso", async () => {
    const arquivos = await readdir(path.resolve("src/lib/dal"));
    const modulos = arquivos.map((a) => a.replace(/\.js$/, ""));
    expect(
      modulos.filter((m) => !MODULOS_SEM_DADOS.includes(m)).toSorted(),
    ).toEqual(Object.keys(MODULOS).toSorted());

    const funcoes = Object.entries(MODULOS).flatMap(([nome, modulo]) =>
      Object.entries(modulo)
        .filter(([, valor]) => typeof valor === "function")
        .map(([funcao]) => `${nome}.${funcao}`),
    );
    expect(funcoes.filter((f) => !(f in CASOS))).toEqual([]);
    expect(Object.keys(CASOS).filter((f) => !funcoes.includes(f))).toEqual([]);
  });

  it("toda rota de API tem um caso", async () => {
    const raiz = path.resolve("src/app/api");
    const rotas = [];
    for (const arquivo of await readdir(raiz, { recursive: true })) {
      if (!arquivo.endsWith("route.js") || arquivo in ROTAS_ISENTAS) continue;
      const codigo = await readFile(path.join(raiz, arquivo), "utf8");
      for (const [, metodo] of codigo.matchAll(
        /export async function (GET|POST|PUT|PATCH|DELETE)\b/g,
      )) {
        rotas.push(`${arquivo} ${metodo}`);
      }
    }
    expect(rotas.toSorted()).toEqual(Object.keys(ROTAS).toSorted());
  });
});

describe("Ana não alcança os dados de Bruno (RNF01, CA18)", () => {
  it.each(Object.keys(CASOS))("%s", async (nome) => {
    await CASOS[nome]();
    expect(await retratoDeBruno()).toBe(antes);
  });

  it.each(Object.keys(ROTAS))("rota %s", async (nome) => {
    await ROTAS[nome]();
    expect(await retratoDeBruno()).toBe(antes);
  });
});
