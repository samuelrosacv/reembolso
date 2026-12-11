import { rm } from "node:fs/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/encaminhamentos/[id]/arquivo/route";
import { POST } from "@/app/api/encaminhamentos/route";
import { listarPacientes } from "@/lib/dal/pacientes";
import { pdf } from "../support/arquivos";
import { limparBanco } from "../support/banco";
import { entrarComo } from "../support/sessao-falsa";
import { criarUsuario } from "../support/usuarios";

vi.mock("@/lib/dal/sessao", () => import("../support/sessao-falsa"));

let ana;
let bruno;
let titular;

function requisicao(campos, arquivo) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.set(k, v);
  if (arquivo) form.set("arquivo", arquivo);
  return new Request("http://localhost/api/encaminhamentos", {
    method: "POST",
    body: form,
  });
}

const campos = () => ({
  pacienteId: titular.id,
  especialidade: "Psicologia",
  emitidoEm: "2026-01-10",
  validoAte: "2026-07-10",
});

const baixar = (id) =>
  GET(new Request(`http://localhost/api/encaminhamentos/${id}/arquivo`), {
    params: Promise.resolve({ id }),
  });

beforeEach(async () => {
  await limparBanco();
  await rm(process.env.STORAGE_DIR, { recursive: true, force: true });
  ana = await criarUsuario("Ana");
  bruno = await criarUsuario("Bruno");
  entrarComo(ana);
  [titular] = await listarPacientes();
});

describe("POST /api/encaminhamentos", () => {
  it("cria e permite baixar com cabeçalhos privados", async () => {
    const resposta = await POST(
      requisicao(
        campos(),
        new File([pdf()], "guia médica.pdf", { type: "application/pdf" }),
      ),
    );
    expect(resposta.status).toBe(201);
    const { id } = await resposta.json();

    const download = await baixar(id);
    expect(download.status).toBe(200);
    expect(download.headers.get("content-type")).toBe("application/pdf");
    expect(download.headers.get("cache-control")).toBe("private, no-store");
    expect(download.headers.get("x-content-type-options")).toBe("nosniff");
    expect(download.headers.get("content-disposition")).toContain(
      "guia%20m%C3%A9dica.pdf",
    );
  });

  it("usa a assinatura dos bytes, não o tipo informado pelo navegador (CA19)", async () => {
    const docx = new File(
      [Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0])],
      "laudo.pdf",
      {
        type: "application/pdf",
      },
    );
    const resposta = await POST(requisicao(campos(), docx));
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).erros.arquivo).toBe(
      "Formato não aceito. Envie PDF, JPG ou PNG.",
    );
  });

  it("rejeita arquivo acima de 10 MB (CA19)", async () => {
    const grande = new File([pdf(), new Uint8Array(10 * 1024 * 1024)], "g.pdf");
    const resposta = await POST(requisicao(campos(), grande));
    expect(resposta.status).toBe(400);
    expect((await resposta.json()).erros.arquivo).toBe(
      "O arquivo passa de 10 MB.",
    );
  });

  it("devolve os erros de todos os campos juntos", async () => {
    const resposta = await POST(
      requisicao({ ...campos(), especialidade: "", validoAte: "2025-01-01" }),
    );
    expect(resposta.status).toBe(400);
    expect(Object.keys((await resposta.json()).erros).sort()).toEqual([
      "arquivo",
      "especialidade",
      "validoAte",
    ]);
  });

  it("sem sessão responde 401", async () => {
    entrarComo(null);
    expect((await POST(requisicao(campos()))).status).toBe(401);
  });
});

describe("GET /api/encaminhamentos/[id]/arquivo", () => {
  it("arquivo de outro usuário responde 404 (RNF01)", async () => {
    const criado = await POST(requisicao(campos(), new File([pdf()], "a.pdf")));
    const { id } = await criado.json();

    entrarComo(bruno);
    expect((await baixar(id)).status).toBe(404);
    expect((await baixar("nao-e-uuid")).status).toBe(404);
  });
});
