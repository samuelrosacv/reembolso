import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { atendimentos } from "@/lib/db/schema";
import { listarAtendimentos, totaisAtendimentos } from "@/lib/dal/atendimentos";
import { criarDependente } from "@/lib/dal/pacientes";
import { criarProfissional } from "@/lib/dal/profissionais";
import { cenarioBase, novoAtendimento } from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let c;
let filha;
let ortopedista;
beforeEach(async () => {
  c = await cenarioBase();
  filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
  ortopedista = await criarProfissional({
    nome: "Dr. Otto",
    especialidade: "Ortopedia",
    conselho: null,
    registro: null,
    telefone: null,
    valorPadraoCentavos: null,
    ativo: true,
  });
});

const sessao = (iso, extra) =>
  novoAtendimento(c, { sessaoEm: new Date(iso), ...extra });

const reembolsar = (id, valor) =>
  db
    .update(atendimentos)
    .set({
      status: "reembolsado",
      creditadoEm: "2026-04-10",
      valorReembolsadoCentavos: valor,
    })
    .where(eq(atendimentos.id, id));

const ids = (lista) => lista.map((a) => a.id);

describe("filtros (RF36)", () => {
  let marco;
  let abril;
  let daFilha;
  let doOrtopedista;
  beforeEach(async () => {
    marco = (await sessao("2026-03-10T13:00:00Z")).id;
    abril = (await sessao("2026-04-10T13:00:00Z")).id;
    daFilha = (await sessao("2026-03-20T13:00:00Z", { pacienteId: filha.id }))
      .id;
    doOrtopedista = (
      await sessao("2026-03-25T13:00:00Z", { profissionalId: ortopedista.id })
    ).id;
    await reembolsar(abril, 18000);
  });

  it("sem filtros, todas, da sessão mais recente para a mais antiga (RF35)", async () => {
    expect(ids(await listarAtendimentos())).toEqual([
      abril,
      doOrtopedista,
      daFilha,
      marco,
    ]);
  });

  it("por status", async () => {
    expect(ids(await listarAtendimentos({ status: "reembolsado" }))).toEqual([
      abril,
    ]);
  });

  it("por paciente (CA21)", async () => {
    expect(ids(await listarAtendimentos({ pacienteId: filha.id }))).toEqual([
      daFilha,
    ]);
  });

  it("por profissional", async () => {
    expect(
      ids(await listarAtendimentos({ profissionalId: ortopedista.id })),
    ).toEqual([doOrtopedista]);
  });

  it("por período, com as duas pontas", async () => {
    expect(
      ids(await listarAtendimentos({ de: "2026-03-20", ate: "2026-03-25" })),
    ).toEqual([doOrtopedista, daFilha]);
  });

  it("combina os filtros", async () => {
    expect(
      ids(
        await listarAtendimentos({
          profissionalId: c.psicologa.id,
          de: "2026-03-01",
          ate: "2026-03-31",
        }),
      ),
    ).toEqual([daFilha, marco]);
  });

  it("totais dos itens filtrados", async () => {
    expect(await totaisAtendimentos()).toEqual({
      quantidade: 4,
      totalPagoCentavos: 120000,
      totalReembolsadoCentavos: 18000,
    });
    expect(
      await totaisAtendimentos({ status: "aguardando_pagamento" }),
    ).toEqual({
      quantidade: 3,
      totalPagoCentavos: 90000,
      totalReembolsadoCentavos: 0,
    });
  });
});

describe("período no fuso de São Paulo", () => {
  it("o dia vai da meia-noite às 23:59 em São Paulo", async () => {
    // 28/02 23:00 em SP (fora) e 31/03 23:30 em SP (dentro).
    await sessao("2026-03-01T02:00:00Z");
    const ultima = (await sessao("2026-04-01T02:30:00Z")).id;
    expect(
      ids(await listarAtendimentos({ de: "2026-03-01", ate: "2026-03-31" })),
    ).toEqual([ultima]);
  });
});

describe("itens da lista (RF35)", () => {
  it("trazem paciente, profissional, valores e status", async () => {
    const { id } = await sessao("2026-04-10T13:00:00Z");
    await reembolsar(id, 18000);
    expect((await listarAtendimentos())[0]).toMatchObject({
      id,
      status: "reembolsado",
      valorPagoCentavos: 30000,
      valorReembolsadoCentavos: 18000,
      pacienteNome: "Ana",
      profissionalNome: "Dra. Paula",
    });
  });
});

describe("isolamento (RNF01)", () => {
  it("filtrar pelo paciente de outro usuário não mostra nada", async () => {
    await sessao("2026-03-10T13:00:00Z", { pacienteId: filha.id });
    entrarComo(c.bruno);
    expect(await listarAtendimentos({ pacienteId: filha.id })).toEqual([]);
    expect(await totaisAtendimentos()).toEqual({
      quantidade: 0,
      totalPagoCentavos: 0,
      totalReembolsadoCentavos: 0,
    });
  });
});
