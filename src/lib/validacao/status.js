import { z } from "zod";
import { parseReais } from "@/lib/dominio/dinheiro";
import { textoOpcional } from "./comum";

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const dataExiste = (v) =>
  DATA.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

// Só o formato é validado aqui. O que é obrigatório em cada etapa vem de dominio/status.js.
const dataOpcional = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    if (!dataExiste(v)) {
      ctx.addIssue({ code: "custom", message: "Informe uma data válida." });
      return z.NEVER;
    }
    return v;
  });

/** Dados das etapas (RF26–RF28), vindos dos formulários individual e em lote. */
export const esquemaTransicao = z.object({
  pagoEm: dataOpcional,
  protocolo: textoOpcional(100),
  solicitadoEm: dataOpcional,
  creditadoEm: dataOpcional,
  valorReembolsadoCentavos: z
    .string()
    .optional()
    .transform((texto, ctx) => {
      if (!texto?.trim()) return null;
      const centavos = parseReais(texto);
      if (centavos === null) {
        ctx.addIssue({
          code: "custom",
          message: "Informe um valor como 180,00.",
        });
        return z.NEVER;
      }
      return centavos;
    }),
  motivoNegativa: textoOpcional(500),
});
