import Link from "next/link";
import { dadosFormulario } from "../dadosFormulario";
import { FormularioAtendimento } from "../FormularioAtendimento";

export const metadata = { title: "Novo atendimento" };

export default async function PaginaNovoAtendimento() {
  const dados = await dadosFormulario();

  return (
    <>
      <Link className="voltar" href="/atendimentos">
        ← Atendimentos
      </Link>
      <div className="cabecalho-pagina">
        <h1>Novo atendimento</h1>
      </div>
      {dados.profissionais.length === 0 && (
        <p className="vazio">
          Antes,{" "}
          <Link href="/profissionais/novo">cadastre um profissional</Link>.
        </p>
      )}
      <FormularioAtendimento {...dados} />
    </>
  );
}
