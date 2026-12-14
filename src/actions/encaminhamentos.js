"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import {
  atualizarEncaminhamento,
  excluirEncaminhamento,
} from "@/lib/dal/encaminhamentos";
import { esquemaEdicaoEncaminhamento } from "@/lib/validacao/encaminhamentos";
import { erroDeNegocio, errosDeValidacao } from "./resultado";

// A criação vai pela rota POST /api/encaminhamentos, por causa do arquivo (plan.md, seção 2).

export async function salvarEncaminhamento(id, _estado, formData) {
  const valores = Object.fromEntries(formData);
  const validacao = esquemaEdicaoEncaminhamento.safeParse(valores);
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  try {
    if (!(await atualizarEncaminhamento(id, validacao.data))) notFound();
  } catch (erro) {
    return erroDeNegocio(erro, valores);
  }
  revalidatePath(`/encaminhamentos/${id}`);
  return { sucesso: "Alterações salvas.", valores };
}

export async function removerEncaminhamento(id) {
  try {
    if (!(await excluirEncaminhamento(id))) notFound();
  } catch (erro) {
    return erroDeNegocio(erro);
  }
  redirect("/encaminhamentos");
}
