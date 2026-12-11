import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pacientes, user } from "@/lib/db/schema";
import { limparBanco } from "../support/banco";

const cadastrar = (dados) =>
  auth.api.signUpEmail({
    body: {
      name: "Maria Silva",
      email: "maria@exemplo.com",
      password: "senha-segura-123",
      ...dados,
    },
  });

beforeEach(limparBanco);

describe("cadastro", () => {
  it("cria o usuário e o paciente Titular com o nome dele (RF01, RF05)", async () => {
    const { user: criado } = await cadastrar();

    const lista = await db
      .select()
      .from(pacientes)
      .where(eq(pacientes.usuarioId, criado.id));
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({
      nome: "Maria Silva",
      parentesco: "titular",
    });
  });

  it("rejeita e-mail já cadastrado, mesmo com maiúsculas (CA02)", async () => {
    await cadastrar();
    await expect(cadastrar({ email: "MARIA@exemplo.com" })).rejects.toThrow();

    expect(await db.select().from(user)).toHaveLength(1);
  });

  it("guarda a senha com hash, nunca em texto puro (RNF02)", async () => {
    const { user: criado } = await cadastrar();
    const contas = await db.query.account.findMany({
      where: (a, { eq }) => eq(a.userId, criado.id),
    });
    expect(contas[0].password).toBeTruthy();
    expect(contas[0].password).not.toContain("senha-segura-123");
  });

  it("não deixa existir dois Titulares para o mesmo usuário", async () => {
    const { user: criado } = await cadastrar();
    await expect(
      db
        .insert(pacientes)
        .values({ usuarioId: criado.id, nome: "Outro", parentesco: "titular" }),
    ).rejects.toThrow();
  });
});
