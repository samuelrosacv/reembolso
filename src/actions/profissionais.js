"use server";

import { notFound, redirect } from "next/navigation";
import {
  atualizarProfissional,
  criarProfissional,
  excluirProfissional,
} from "@/lib/dal/profissionais";
import { esquemaProfissional } from "@/lib/validacao/profissionais";
import { erroDeNegocio, errosDeValidacao } from "./resultado";

export async function salvarProfissional(id, _estado, formData) {
  const valores = Object.fromEntries(formData);
  const validacao = esquemaProfissional.safeParse(valores);
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  try {
    if (id) {
      if (!(await atualizarProfissional(id, validacao.data))) notFound();
    } else {
      await criarProfissional(validacao.data);
    }
  } catch (erro) {
    return erroDeNegocio(erro, valores);
  }
  redirect("/profissionais");
}

export async function removerProfissional(id) {
  try {
    if (!(await excluirProfissional(id))) notFound();
  } catch (erro) {
    return erroDeNegocio(erro);
  }
  redirect("/profissionais");
}
