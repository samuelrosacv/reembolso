"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import {
  desfazerUltimaMudanca,
  transicionarAtendimento,
  transicionarEmLote,
} from "@/lib/dal/atendimentos";
import { esquemaTransicao } from "@/lib/validacao/status";
import { erroDeNegocio, errosDeValidacao } from "./resultado";

function atualizarTelas(id) {
  if (id) revalidatePath(`/atendimentos/${id}`);
  revalidatePath("/atendimentos");
  revalidatePath("/");
}

/** RF25–RF29: avança um atendimento. Devolve o que falta, por campo e em lista. */
export async function mudarStatus({ id, acao }, _estado, formData) {
  const valores = Object.fromEntries(formData);
  const validacao = esquemaTransicao.safeParse(valores);
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  const resultado = await transicionarAtendimento(id, acao, validacao.data);
  if (!resultado) notFound();
  if (!resultado.ok) {
    return { erros: resultado.erros, faltando: resultado.faltando, valores };
  }
  atualizarTelas(id);
  return { ok: true };
}

/** RF31: mesma ação para vários atendimentos no mesmo status. */
export async function mudarStatusEmLote(_estado, formData) {
  const ids = formData.getAll("ids");
  const acao = formData.get("acao");
  const valores = Object.fromEntries(formData);
  const validacao = esquemaTransicao.safeParse(valores);
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  try {
    const resultado = await transicionarEmLote(ids, acao, validacao.data);
    atualizarTelas();
    return { resultado };
  } catch (erro) {
    return erroDeNegocio(erro, valores);
  }
}

/** RF30 */
export async function desfazerMudanca(id) {
  const resultado = await desfazerUltimaMudanca(id);
  if (resultado === null) notFound();
  if (!resultado) return { mensagem: "Não há mudança para desfazer." };
  atualizarTelas(id);
  return {};
}
