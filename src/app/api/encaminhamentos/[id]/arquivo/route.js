import { lerArquivoEncaminhamento } from "@/lib/dal/encaminhamentos";
import { obterSessao } from "@/lib/dal/sessao";
import {
  naoAutenticado,
  naoEncontrado,
  respostaDeArquivo,
} from "@/lib/http/arquivos";

/** Download autenticado. Encaminhamento de outro usuário = 404 (RNF01). */
export async function GET(_request, { params }) {
  if (!(await obterSessao())) return naoAutenticado();
  const { id } = await params;
  const arquivo = await lerArquivoEncaminhamento(id);
  return arquivo ? respostaDeArquivo(arquivo) : naoEncontrado();
}
