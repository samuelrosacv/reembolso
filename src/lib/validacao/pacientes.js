import { z } from "zod";
import { textoObrigatorio } from "./comum";

export const PARENTESCOS = {
  titular: "Titular",
  conjuge: "Cônjuge",
  filho: "Filho(a)",
  outro: "Outro",
};

export const esquemaPaciente = z.object({
  nome: textoObrigatorio("Informe o nome.", 100),
  // O Titular é criado só pelo cadastro; aqui só dependentes.
  parentesco: z.enum(["conjuge", "filho", "outro"], {
    error: "Escolha o parentesco.",
  }),
});
