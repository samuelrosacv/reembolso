import { z } from "zod";
import { dataFutura } from "@/lib/dominio/datas";
import { textoObrigatorio, textoOpcional } from "./comum";

const DATA = /^\d{4}-\d{2}-\d{2}$/;

const data = (mensagem) =>
  z
    .string({ error: mensagem })
    .regex(DATA, { error: mensagem })
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), {
      error: mensagem,
    });

// Campos editáveis depois de criado (o paciente e o arquivo não mudam).
const camposEditaveis = {
  especialidade: textoObrigatorio("Informe a especialidade.", 100),
  emitidoEm: data("Informe a data de emissão.").refine((v) => !dataFutura(v), {
    error: "A emissão não pode ser no futuro.",
  }),
  validoAte: data("Informe a data de validade."),
  observacoes: textoOpcional(1000),
};

const validadeAposEmissao = (d) => d.validoAte >= d.emitidoEm;
const erroValidade = {
  error: "A validade não pode ser anterior à emissão.",
  path: ["validoAte"],
};

export const esquemaEdicaoEncaminhamento = z
  .object(camposEditaveis)
  .refine(validadeAposEmissao, erroValidade);

export const esquemaNovoEncaminhamento = z
  .object({
    pacienteId: z.uuid({ error: "Escolha o paciente." }),
    ...camposEditaveis,
  })
  .refine(validadeAposEmissao, erroValidade);
