import Link from "next/link";
import { notFound } from "next/navigation";
import { removerProfissional } from "@/actions/profissionais";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { obterProfissional } from "@/lib/dal/profissionais";
import { formatarTelefone, linkWhatsApp } from "@/lib/dominio/telefone";
import { FormularioProfissional } from "../FormularioProfissional";

export const metadata = { title: "Editar profissional" };

export default async function PaginaProfissional({ params }) {
  const { id } = await params;
  const profissional = await obterProfissional(id);
  if (!profissional) notFound();

  return (
    <>
      <Link className="voltar" href="/profissionais">
        ← Profissionais
      </Link>
      <div className="cabecalho-pagina">
        <h1>{profissional.nome}</h1>
        {profissional.telefone && (
          <a
            className="botao botao-secundario"
            href={linkWhatsApp(profissional.telefone)}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp {formatarTelefone(profissional.telefone)}
          </a>
        )}
      </div>
      <div className="painel">
        <FormularioProfissional profissional={profissional} />
      </div>
      <div className="painel">
        <BotaoExcluir
          acao={removerProfissional.bind(null, profissional.id)}
          confirmacao={`Excluir ${profissional.nome}?`}
        >
          Excluir profissional
        </BotaoExcluir>
      </div>
    </>
  );
}
