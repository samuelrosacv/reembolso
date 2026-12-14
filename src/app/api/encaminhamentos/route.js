import { MENSAGEM_LIMITE } from "@/lib/dominio/arquivos";
import { criarEncaminhamento } from "@/lib/dal/encaminhamentos";
import { ErroDeNegocio } from "@/lib/dal/erros";
import { obterSessao } from "@/lib/dal/sessao";
import {
  corpoGrandeDemais,
  json,
  lerArquivo,
  naoAutenticado,
} from "@/lib/http/arquivos";
import { errosPorCampo } from "@/lib/validacao/comum";
import { esquemaNovoEncaminhamento } from "@/lib/validacao/encaminhamentos";

/** Cria um encaminhamento com o arquivo, num único envio multipart (RF12). */
export async function POST(request) {
  if (!(await obterSessao())) return naoAutenticado();
  if (corpoGrandeDemais(request)) {
    return json({ erros: { arquivo: MENSAGEM_LIMITE } }, 413);
  }

  const formData = await request.formData();
  const campos = Object.fromEntries(
    [
      "pacienteId",
      "especialidade",
      "emitidoEm",
      "validoAte",
      "observacoes",
    ].map((c) => [c, formData.get(c) ?? undefined]),
  );
  const validacao = esquemaNovoEncaminhamento.safeParse(campos);
  const leitura = await lerArquivo(formData, "arquivo");

  const erros = {
    ...(validacao.success ? {} : errosPorCampo(validacao.error)),
    ...(leitura.ok ? {} : { arquivo: leitura.erro }),
  };
  if (Object.keys(erros).length) return json({ erros }, 400);

  try {
    const { id } = await criarEncaminhamento(validacao.data, leitura.arquivo);
    return json({ id }, 201);
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) {
      return json({ erros: { [erro.campo ?? "geral"]: erro.message } }, 400);
    }
    throw erro;
  }
}
