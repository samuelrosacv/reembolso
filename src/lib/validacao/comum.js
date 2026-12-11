import { z } from "zod";

/** Converte o erro do Zod em { campo: "mensagem" }, com a primeira mensagem de cada campo. */
export function errosPorCampo(erro) {
  const { fieldErrors } = z.flattenError(erro);
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([campo, msgs]) => [campo, msgs[0]]),
  );
}

/** Texto obrigatório, sem espaços nas pontas. */
export const textoObrigatorio = (mensagem, max) =>
  z
    .string({ error: mensagem })
    .trim()
    .min(1, { error: mensagem })
    .max(max, { error: `Use no máximo ${max} caracteres.` });

/** Texto opcional: vazio vira null. */
export const textoOpcional = (max) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use no máximo ${max} caracteres.` })
    .optional()
    .transform((v) => v || null);
