"use server";

import { notFound, redirect } from "next/navigation";
import {
  atualizarPaciente,
  criarDependente,
  excluirPaciente,
} from "@/lib/dal/pacientes";
import { esquemaPaciente } from "@/lib/validacao/pacientes";
import { erroDeNegocio, errosDeValidacao } from "./resultado";

export async function salvarPaciente(id, _estado, formData) {
  const valores = Object.fromEntries(formData);
  // No Titular o parentesco não aparece no formulário; a DAL o mantém.
  const validacao = esquemaPaciente.safeParse({
    parentesco: "outro",
    ...valores,
  });
  if (!validacao.success) return errosDeValidacao(validacao.error, valores);

  try {
    if (id) {
      if (!(await atualizarPaciente(id, validacao.data))) notFound();
    } else {
      await criarDependente(validacao.data);
    }
  } catch (erro) {
    return erroDeNegocio(erro, valores);
  }
  redirect("/pacientes");
}

export async function removerPaciente(id) {
  try {
    if (!(await excluirPaciente(id))) notFound();
  } catch (erro) {
    return erroDeNegocio(erro);
  }
  redirect("/pacientes");
}
