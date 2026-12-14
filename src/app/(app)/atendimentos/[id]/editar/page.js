import Link from "next/link";
import { notFound } from "next/navigation";
import { removerAtendimento } from "@/actions/atendimentos";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { obterAtendimento } from "@/lib/dal/atendimentos";
import { dadosEditaveis, podeExcluir } from "@/lib/dominio/status";
import { dadosFormulario } from "../../dadosFormulario";
import { FormularioAtendimento } from "../../FormularioAtendimento";

export const metadata = { title: "Editar atendimento" };

export default async function PaginaEditarAtendimento({ params }) {
  const { id } = await params;
  const atendimento = await obterAtendimento(id);
  if (!atendimento) notFound();
  const dados = await dadosFormulario({
    profissionalAtual: atendimento.profissionalId,
  });

  return (
    <>
      <Link className="voltar" href={`/atendimentos/${id}`}>
        ← Voltar ao atendimento
      </Link>
      <div className="cabecalho-pagina">
        <h1>Editar atendimento</h1>
      </div>
      <div className="painel">
        <FormularioAtendimento
          atendimento={atendimento}
          editavel={dadosEditaveis(atendimento.status)}
          {...dados}
        />
      </div>
      {podeExcluir(atendimento.status) && (
        <div className="painel">
          <BotaoExcluir
            acao={removerAtendimento.bind(null, id)}
            confirmacao="Excluir este atendimento e os documentos que só ele usa?"
          >
            Excluir atendimento
          </BotaoExcluir>
        </div>
      )}
    </>
  );
}
