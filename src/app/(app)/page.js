import { obterUsuario } from "@/lib/dal/sessao";

export const metadata = { title: "Painel" };

export default async function PaginaPainel() {
  const usuario = await obterUsuario();

  return (
    <>
      <h1>Olá, {usuario.nome.split(" ")[0]}</h1>
      <p>
        O painel de pendências chega na fase 5. Por enquanto, sua conta está
        pronta.
      </p>
    </>
  );
}
