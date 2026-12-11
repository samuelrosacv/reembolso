import { ErroDeNegocio } from "@/lib/dal/erros";
import { errosPorCampo } from "@/lib/validacao/comum";

/** Estado de formulário com os erros de validação do Zod. */
export const errosDeValidacao = (erro, valores) => ({
  erros: errosPorCampo(erro),
  valores,
});

/** Converte um ErroDeNegocio em estado de formulário; outros erros sobem. */
export function erroDeNegocio(erro, valores) {
  if (!(erro instanceof ErroDeNegocio)) throw erro;
  return erro.campo
    ? { erros: { [erro.campo]: erro.message }, valores }
    : { mensagem: erro.message, valores };
}
