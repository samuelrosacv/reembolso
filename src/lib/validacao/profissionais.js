import { z } from "zod";
import { parseReais } from "@/lib/dominio/dinheiro";
import { soDigitos, telefoneValido } from "@/lib/dominio/telefone";
import { textoObrigatorio, textoOpcional } from "./comum";

/** Valor opcional em reais ("250,00") → centavos ou null. */
export const reaisOpcional = z
  .string()
  .optional()
  .transform((texto, ctx) => {
    if (!texto?.trim()) return null;
    const centavos = parseReais(texto);
    if (!centavos) {
      ctx.addIssue({
        code: "custom",
        message: "Informe um valor maior que zero, como 250,00.",
      });
      return z.NEVER;
    }
    return centavos;
  });

export const esquemaProfissional = z.object({
  nome: textoObrigatorio("Informe o nome.", 150),
  especialidade: textoObrigatorio("Informe a especialidade.", 100),
  conselho: textoOpcional(20),
  registro: textoOpcional(30),
  telefone: z
    .string()
    .optional()
    .transform((texto, ctx) => {
      const digitos = soDigitos(texto);
      if (!digitos) return null;
      if (!telefoneValido(digitos)) {
        ctx.addIssue({
          code: "custom",
          message: "Informe um telefone com DDD.",
        });
        return z.NEVER;
      }
      return digitos;
    }),
  valorPadraoCentavos: reaisOpcional,
  // Checkbox: presente ("on") = ativo.
  ativo: z
    .string()
    .optional()
    .transform((v) => v === "on" || v === "true"),
});
