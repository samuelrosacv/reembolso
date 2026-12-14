import { redirect } from "next/navigation";
import { obterSessao } from "@/lib/dal/sessao";
import { FormularioLogin } from "../FormularioLogin";
import estilos from "../publico.module.css";

export const metadata = { title: "Entrar" };

export default async function PaginaEntrar({ searchParams }) {
  if (await obterSessao()) redirect("/");
  const { conta } = await searchParams;

  return (
    <>
      <h1>Entrar</h1>
      <p className={estilos.subtitulo}>Acompanhe seus reembolsos médicos.</p>
      {conta === "excluida" && (
        <p className="mensagem-sucesso" role="status">
          Sua conta e todos os seus dados foram excluídos.
        </p>
      )}
      <FormularioLogin />
    </>
  );
}
