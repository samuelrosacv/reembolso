import { MENSAGEM_LIMITE } from "@/lib/dominio/arquivos";
import { anexarDocumento } from "@/lib/dal/documentos";
import { ErroDeNegocio } from "@/lib/dal/erros";
import { obterSessao } from "@/lib/dal/sessao";
import {
  corpoGrandeDemais,
  json,
  lerArquivo,
  naoAutenticado,
} from "@/lib/http/arquivos";

/**
 * Anexa um arquivo (um por requisição) a um ou mais atendimentos (RF18, RF24).
 * Campos: tipo, atendimentoIds (repetido), arquivo.
 */
export async function POST(request) {
  if (!(await obterSessao())) return naoAutenticado();
  if (corpoGrandeDemais(request)) return json({ erro: MENSAGEM_LIMITE }, 413);

  const formData = await request.formData();
  const leitura = await lerArquivo(formData, "arquivo");
  if (!leitura.ok) return json({ erro: leitura.erro }, 400);

  try {
    const { id } = await anexarDocumento({
      tipo: formData.get("tipo"),
      atendimentoIds: formData.getAll("atendimentoIds"),
      arquivo: leitura.arquivo,
    });
    return json({ id }, 201);
  } catch (erro) {
    if (erro instanceof ErroDeNegocio) return json({ erro: erro.message }, 400);
    throw erro;
  }
}
