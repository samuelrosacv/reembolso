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

export { errosPorCampo } from "./comum";
