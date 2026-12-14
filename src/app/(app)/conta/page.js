import { obterUsuario } from "@/lib/dal/sessao";
import { FormularioExcluirConta } from "./FormularioExcluirConta";

export const metadata = { title: "Minha conta" };

/** RF04: dados do usuário e exclusão da conta. */
export default async function PaginaConta() {
  const usuario = await obterUsuario();

  return (
    <>
      <h1>Minha conta</h1>

      <section className="painel" aria-labelledby="titulo-dados">
        <h2 id="titulo-dados">Dados</h2>
        <dl className="dados">
          <div>
            <dt>Nome</dt>
            <dd>{usuario.nome}</dd>
          </div>
          <div>
            <dt>E-mail</dt>
            <dd>{usuario.email}</dd>
          </div>
        </dl>
      </section>

      <section className="painel" aria-labelledby="titulo-excluir">
        <h2 id="titulo-excluir">Excluir conta</h2>
        <p>
          A exclusão é definitiva e não pode ser desfeita. Serão apagados a sua
          conta, os pacientes (você e seus dependentes), os profissionais, os
          encaminhamentos, os atendimentos e todos os arquivos enviados.
        </p>
        <FormularioExcluirConta />
      </section>
    </>
  );
}
