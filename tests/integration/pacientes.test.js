import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { encaminhamentos, pacientes } from "@/lib/db/schema";
import {
  atualizarPaciente,
  criarDependente,
  excluirPaciente,
  listarPacientes,
  obterPaciente,
} from "@/lib/dal/pacientes";
import { limparBanco } from "../support/banco";
import { entrarComo } from "../support/sessao-falsa";
import { criarUsuario } from "../support/usuarios";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let ana;
let bruno;

beforeEach(async () => {
  await limparBanco();
  ana = await criarUsuario("Ana Souza");
  bruno = await criarUsuario("Bruno Lima");
  entrarComo(ana);
});

describe("pacientes", () => {
  it("lista o Titular primeiro e depois os dependentes por nome (RF06)", async () => {
    await criarDependente({ nome: "Zeca", parentesco: "filho" });
    await criarDependente({ nome: "Carla", parentesco: "conjuge" });

    const lista = await listarPacientes();
    expect(lista.map((p) => [p.nome, p.parentesco])).toEqual([
      ["Ana Souza", "titular"],
      ["Carla", "conjuge"],
      ["Zeca", "filho"],
    ]);
  });

  it("recria o Titular se ele estiver faltando (falha no hook de cadastro)", async () => {
    await db.delete(pacientes).where(eq(pacientes.usuarioId, ana.id));
    const lista = await listarPacientes();
    expect(lista).toEqual([
      expect.objectContaining({ nome: "Ana Souza", parentesco: "titular" }),
    ]);
  });

  it("não deixa criar um segundo Titular", async () => {
    await expect(
      criarDependente({ nome: "X", parentesco: "titular" }),
    ).rejects.toThrow();
  });

  it("edita um dependente", async () => {
    const dep = await criarDependente({ nome: "Zeca", parentesco: "filho" });
    const editado = await atualizarPaciente(dep.id, {
      nome: "José",
      parentesco: "outro",
    });
    expect(editado).toMatchObject({ nome: "José", parentesco: "outro" });
  });

  it("no Titular, só o nome muda", async () => {
    const [titular] = await listarPacientes();
    const editado = await atualizarPaciente(titular.id, {
      nome: "Ana S.",
      parentesco: "filho",
    });
    expect(editado).toMatchObject({ nome: "Ana S.", parentesco: "titular" });
  });

  it("não deixa um dependente virar Titular", async () => {
    const dep = await criarDependente({ nome: "Zeca", parentesco: "filho" });
    await expect(
      atualizarPaciente(dep.id, { nome: "Zeca", parentesco: "titular" }),
    ).rejects.toThrow();
  });

  it("exclui um dependente sem vínculos", async () => {
    const dep = await criarDependente({ nome: "Zeca", parentesco: "filho" });
    await excluirPaciente(dep.id);
    expect(await obterPaciente(dep.id)).toBeNull();
  });

  it("não exclui o Titular (RF07)", async () => {
    const [titular] = await listarPacientes();
    await expect(excluirPaciente(titular.id)).rejects.toThrow(
      "O Titular não pode ser excluído.",
    );
  });

  it("não exclui dependente com encaminhamento (RF07)", async () => {
    const dep = await criarDependente({ nome: "Zeca", parentesco: "filho" });
    await db.insert(encaminhamentos).values({
      usuarioId: ana.id,
      pacienteId: dep.id,
      especialidade: "Psicologia",
      emitidoEm: "2026-01-01",
      validoAte: "2026-06-30",
      arquivoChave: `usuarios/${ana.id}/x`,
      arquivoNome: "e.pdf",
      arquivoMime: "application/pdf",
      arquivoBytes: 10,
    });
    await expect(excluirPaciente(dep.id)).rejects.toThrow(
      /atendimentos ou encaminhamentos/,
    );
  });

  describe("isolamento entre usuários (RNF01)", () => {
    it("Bruno não vê, não edita e não exclui os pacientes de Ana", async () => {
      const dep = await criarDependente({ nome: "Zeca", parentesco: "filho" });

      entrarComo(bruno);
      expect((await listarPacientes()).map((p) => p.nome)).toEqual([
        "Bruno Lima",
      ]);
      expect(await obterPaciente(dep.id)).toBeNull();
      expect(
        await atualizarPaciente(dep.id, { nome: "Hack", parentesco: "outro" }),
      ).toBeNull();
      expect(await excluirPaciente(dep.id)).toBe(false);

      entrarComo(ana);
      expect(await obterPaciente(dep.id)).toMatchObject({ nome: "Zeca" });
    });

    it("ID que não é UUID é tratado como inexistente", async () => {
      expect(await obterPaciente("../../etc")).toBeNull();
    });
  });
});
