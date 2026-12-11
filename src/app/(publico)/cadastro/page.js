import { redirect } from "next/navigation";
import { obterSessao } from "@/lib/dal/sessao";
import { FormularioCadastro } from "../FormularioCadastro";
import estilos from "../publico.module.css";

export const metadata = { title: "Criar conta" };

export default async function PaginaCadastro() {
  if (await obterSessao()) redirect("/");

  return (
    <>
      <h1>Criar conta</h1>
      <p className={estilos.subtitulo}>
        Seus dados de saúde ficam visíveis só para você.
      </p>
      <FormularioCadastro />
    </>
  );
}
