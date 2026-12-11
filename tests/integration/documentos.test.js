import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { atendimentos, documentos } from "@/lib/db/schema";
import { obterAtendimento } from "@/lib/dal/atendimentos";
import {
  anexarDocumento,
  desvincularDocumento,
  lerDocumento,
} from "@/lib/dal/documentos";
import { criarDependente } from "@/lib/dal/pacientes";
import { storage } from "@/lib/storage";
import { arquivoPdf } from "../support/arquivos";
import { cenarioBase, novoAtendimento } from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let c;
beforeEach(async () => {
  c = await cenarioBase();
});

const chaveDe = async (documentoId) =>
  (await db.select().from(documentos).where(eq(documentos.id, documentoId)))[0]
    ?.chave;

const anexar = (ids, tipo = "recibo", nome = "recibo.pdf") =>
  anexarDocumento({ tipo, atendimentoIds: ids, arquivo: arquivoPdf(nome) });

describe("anexar documentos (RF18, RF24)", () => {
  it("um recibo vale para várias sessões e o arquivo é guardado uma vez", async () => {
    const s1 = await novoAtendimento(c);
    const s2 = await novoAtendimento(c);
    const salvar = vi.spyOn(storage(), "salvar");
    const doc = await anexar([s1.id, s2.id], "recibo", "recibo-marco.pdf");
    expect(salvar).toHaveBeenCalledTimes(1);
    salvar.mockRestore();

    for (const s of [s1, s2]) {
      const a = await obterAtendimento(s.id);
      expect(a.documentos).toEqual([
        expect.objectContaining({
          id: doc.id,
          tipo: "recibo",
          nomeOriginal: "recibo-marco.pdf",
          outrasSessoes: 1,
        }),
      ]);
    }
  });

  it("não mistura sessões de pacientes diferentes", async () => {
    const filha = await criarDependente({ nome: "Bia", parentesco: "filho" });
    const s1 = await novoAtendimento(c);
    const s2 = await novoAtendimento(c, { pacienteId: filha.id });
    await expect(anexar([s1.id, s2.id])).rejects.toThrow(
      /mesmo paciente e profissional/,
    );
  });

  it("não anexa em atendimento de outro usuário", async () => {
    const s1 = await novoAtendimento(c);
    entrarComo(c.bruno);
    await expect(anexar([s1.id])).rejects.toThrow(
      "Atendimento não encontrado.",
    );
  });
});

describe("desvincular documentos (RF22, RF24)", () => {
  it("remover de uma sessão mantém o documento na outra (CA20)", async () => {
    const s1 = await novoAtendimento(c);
    const s2 = await novoAtendimento(c);
    const doc = await anexar([s1.id, s2.id]);

    expect(await desvincularDocumento(s1.id, doc.id)).toBe(true);
    expect((await obterAtendimento(s1.id)).documentos).toEqual([]);
    expect((await obterAtendimento(s2.id)).documentos.map((d) => d.id)).toEqual(
      [doc.id],
    );
    expect(await storage().ler(await chaveDe(doc.id))).not.toBeNull();
  });

  it("o arquivo é apagado quando não sobra nenhuma sessão", async () => {
    const s1 = await novoAtendimento(c);
    const doc = await anexar([s1.id]);
    const chave = await chaveDe(doc.id);

    await desvincularDocumento(s1.id, doc.id);
    expect(await chaveDe(doc.id)).toBeUndefined();
    expect(await storage().ler(chave)).toBeNull();
  });

  it("não remove o único recibo de quem já está Pronto para solicitar", async () => {
    const s1 = await novoAtendimento(c);
    const doc = await anexar([s1.id]);
    await db
      .update(atendimentos)
      .set({ status: "pronto_para_solicitar" })
      .where(eq(atendimentos.id, s1.id));

    await expect(desvincularDocumento(s1.id, doc.id)).rejects.toThrow(
      /exigido na etapa "Pronto para solicitar"/,
    );
  });

  it("remove um recibo exigido se houver outro recibo", async () => {
    const s1 = await novoAtendimento(c);
    const doc = await anexar([s1.id]);
    await anexar([s1.id], "recibo", "segunda-via.pdf");
    await db
      .update(atendimentos)
      .set({ status: "pronto_para_solicitar" })
      .where(eq(atendimentos.id, s1.id));

    expect(await desvincularDocumento(s1.id, doc.id)).toBe(true);
  });

  it("Bruno não desvincula nem lê documentos de Ana (RNF01)", async () => {
    const s1 = await novoAtendimento(c);
    const doc = await anexar([s1.id]);
    entrarComo(c.bruno);
    expect(await desvincularDocumento(s1.id, doc.id)).toBe(false);
    expect(await lerDocumento(doc.id)).toBeNull();
    entrarComo(c.ana);
    expect(await lerDocumento(doc.id)).not.toBeNull();
  });
});
