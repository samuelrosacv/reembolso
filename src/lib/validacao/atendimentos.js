import { z } from "zod";
import { parseReais } from "@/lib/dominio/dinheiro";
import { instanteDeEntradaLocal } from "@/lib/dominio/datas";
import { textoOpcional } from "./comum";

const observacoes = textoOpcional(1000);

export const esquemaAtendimento = z.object({
  pacienteId: z.uuid({ error: "Escolha o paciente." }),
  profissionalId: z.uuid({ error: "Escolha o profissional." }),
  sessaoEm: z
    .string({ error: "Informe a data e a hora da sessão." })
    .transform((valor, ctx) => {
      const instante = instanteDeEntradaLocal(valor);
      if (!instante) {
        ctx.addIssue({
          code: "custom",
          message: "Informe a data e a hora da sessão.",
        });
        return z.NEVER;
      }
      return instante;
    }),
  valorPagoCentavos: z
    .string({ error: "Informe o valor pago." })
    .transform((texto, ctx) => {
      const centavos = parseReais(texto);
      if (!centavos) {
        ctx.addIssue({
          code: "custom",
          message: "Informe um valor maior que zero, como 250,00.",
        });
        return z.NEVER;
      }
      return centavos;
    }),
  encaminhamentoId: z
    .union([z.uuid(), z.literal("")])
    .optional()
    .transform((v) => v || null),
  observacoes,
});

/** Depois de pedir o reembolso, só as observações mudam (RF23). */
export const esquemaSoObservacoes = z.object({ observacoes });
