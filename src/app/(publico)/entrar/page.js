import { redirect } from "next/navigation";
import { obterSessao } from "@/lib/dal/sessao";
import { FormularioLogin } from "../FormularioLogin";
import estilos from "../publico.module.css";

export const metadata = { title: "Entrar" };

export default async function PaginaEntrar() {
  if (await obterSessao()) redirect("/");

  return (
    <>
      <h1>Entrar</h1>
      <p className={estilos.subtitulo}>Acompanhe seus reembolsos médicos.</p>
      <FormularioLogin />
    </>
  );
}
