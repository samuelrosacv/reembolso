"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import {
  atualizarAtendimento,
  criarAtendimento,
  excluirAtendimento,
} from "@/lib/dal/atendimentos";
import { desvincularDocumento } from "@/lib/dal/documentos";
import {
  esquemaAtendimento,
  esquemaSoObservacoes,
} from "@/lib/validacao/atendimentos";
import { erroDeNegocio, errosDeValidacao } from "./resultado";

/** `soObservacoes`: o atendimento já passou da etapa em que os dados podem mudar (RF23). */
export async function salvarAtendimento(
  { id, soObservacoes },
  _estado,
  formData,
) {
  const valores = Object.fromEntries(formData);
  const esquema = soObservacoes ? esquemaSoObservacoes : esquemaAtendimento;
  const validacao = esquema.safeParse(valores);
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  let destino = id;
  try {
    if (id) {
      if (!(await atualizarAtendimento(id, validacao.data))) notFound();
    } else {
      destino = (await criarAtendimento(validacao.data)).id;
    }
  } catch (erro) {
    return erroDeNegocio(erro, valores);
  }
  redirect(`/atendimentos/${destino}`);
}

export async function removerAtendimento(id) {
  try {
    if (!(await excluirAtendimento(id))) notFound();
  } catch (erro) {
    return erroDeNegocio(erro);
  }
  redirect("/atendimentos");
}

export async function removerDocumento(atendimentoId, documentoId) {
  try {
    await desvincularDocumento(atendimentoId, documentoId);
  } catch (erro) {
    return erroDeNegocio(erro);
  }
  revalidatePath(`/atendimentos/${atendimentoId}`);
  return {};
}
