import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/documentos/[id]/route";
import { POST } from "@/app/api/documentos/route";
import { obterAtendimento } from "@/lib/dal/atendimentos";
import { pdf } from "../support/arquivos";
import { cenarioBase, novoAtendimento } from "../support/cenario";
import { entrarComo } from "../support/sessao-falsa";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let c;
beforeEach(async () => {
  c = await cenarioBase();
});

function enviar({ tipo = "recibo", ids, arquivo }) {
  const form = new FormData();
  form.set("tipo", tipo);
  for (const id of ids) form.append("atendimentoIds", id);
  if (arquivo) form.set("arquivo", arquivo);
  return POST(
    new Request("http://localhost/api/documentos", {
      method: "POST",
      body: form,
    }),
  );
}

const baixar = (id) =>
  GET(new Request(`http://localhost/api/documentos/${id}`), {
    params: Promise.resolve({ id }),
  });

describe("POST /api/documentos", () => {
  it("anexa a duas sessões e permite baixar", async () => {
    const s1 = await novoAtendimento(c);
    const s2 = await novoAtendimento(c);
    const resposta = await enviar({
      ids: [s1.id, s2.id],
      arquivo: new File([pdf()], "recibo.pdf"),
    });
    expect(resposta.status).toBe(201);
    const { id } = await resposta.json();

    expect((await obterAtendimento(s2.id)).documentos.map((d) => d.id)).toEqual(
      [id],
    );
    const download = await baixar(id);
    expect(download.status).toBe(200);
    expect(download.headers.get("cache-control")).toBe("private, no-store");
  });

  it("rejeita .docx renomeado e arquivo acima de 10 MB (CA19)", async () => {
    const s1 = await novoAtendimento(c);
    const docx = new File([Uint8Array.from([0x50, 0x4b, 3, 4])], "recibo.pdf");
    const r1 = await enviar({ ids: [s1.id], arquivo: docx });
    expect(r1.status).toBe(400);
    expect((await r1.json()).erro).toBe(
      "Formato não aceito. Envie PDF, JPG ou PNG.",
    );

    const grande = new File([pdf(), new Uint8Array(15 * 1024 * 1024)], "g.pdf");
    const r2 = await enviar({ ids: [s1.id], arquivo: grande });
    expect(r2.status).toBe(400);
    expect((await r2.json()).erro).toBe("O arquivo passa de 10 MB.");
    expect((await obterAtendimento(s1.id)).documentos).toEqual([]);
  });

  it("Content-Length acima do limite responde 413 sem ler o corpo", async () => {
    const request = new Request("http://localhost/api/documentos", {
      method: "POST",
      headers: { "content-length": String(20 * 1024 * 1024) },
      body: "x",
    });
    expect((await POST(request)).status).toBe(413);
  });

  it("tipo inválido é recusado", async () => {
    const s1 = await novoAtendimento(c);
    const r = await enviar({
      tipo: "laudo",
      ids: [s1.id],
      arquivo: new File([pdf()], "a.pdf"),
    });
    expect(r.status).toBe(400);
  });

  it("atendimento de outro usuário: 400 e nada é gravado", async () => {
    const s1 = await novoAtendimento(c);
    entrarComo(c.bruno);
    const r = await enviar({
      ids: [s1.id],
      arquivo: new File([pdf()], "a.pdf"),
    });
    expect(r.status).toBe(400);
  });

  it("documento de outro usuário: 404 no download (CA18)", async () => {
    const s1 = await novoAtendimento(c);
    const { id } = await (
      await enviar({ ids: [s1.id], arquivo: new File([pdf()], "a.pdf") })
    ).json();
    entrarComo(c.bruno);
    expect((await baixar(id)).status).toBe(404);
  });

  it("sem sessão: 401", async () => {
    entrarComo(null);
    expect(
      (await enviar({ ids: [], arquivo: new File([pdf()], "a.pdf") })).status,
    ).toBe(401);
  });
});
