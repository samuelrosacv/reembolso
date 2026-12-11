import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Informe um e-mail válido." }));

export const esquemaCadastro = z.object({
  nome: z
    .string()
    .trim()
    .min(1, { error: "Informe seu nome." })
    .max(100, { error: "Use no máximo 100 caracteres." }),
  email,
  senha: z
    .string()
    .min(8, { error: "A senha precisa ter pelo menos 8 caracteres." })
    .max(128, { error: "A senha pode ter no máximo 128 caracteres." }),
});

export const esquemaLogin = z.object({
  email,
  senha: z.string().min(1, { error: "Informe sua senha." }),
});

/** Converte o erro do Zod em { campo: "mensagem" }, com a primeira mensagem de cada campo. */
export function errosPorCampo(erro) {
  const { fieldErrors } = z.flattenError(erro);
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([campo, msgs]) => [campo, msgs[0]]),
  );
}
