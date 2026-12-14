import Link from "next/link";
import { listarProfissionais } from "@/lib/dal/profissionais";
import { formatarReais } from "@/lib/dominio/dinheiro";
import { formatarTelefone, linkWhatsApp } from "@/lib/dominio/telefone";

export const metadata = { title: "Profissionais" };

const FILTROS = [
  { valor: "ativos", rotulo: "Ativos" },
  { valor: "inativos", rotulo: "Inativos" },
  { valor: "todos", rotulo: "Todos" },
];

export default async function PaginaProfissionais({ searchParams }) {
  const { situacao = "ativos" } = await searchParams;
  const todos = await listarProfissionais();
  const lista = todos.filter((p) =>
    situacao === "todos" ? true : situacao === "inativos" ? !p.ativo : p.ativo,
  );

  return (
    <>
      <div className="cabecalho-pagina">
        <h1>Profissionais</h1>
        <Link className="botao" href="/profissionais/novo">
          Novo profissional
        </Link>
      </div>

      <nav
        className="acoes"
        aria-label="Filtrar por situação"
        style={{ marginBottom: 16 }}
      >
        {FILTROS.map((f) => (
          <Link
            key={f.valor}
            href={`/profissionais?situacao=${f.valor}`}
            className={`botao ${f.valor === situacao ? "" : "botao-secundario"}`}
            aria-current={f.valor === situacao ? "page" : undefined}
          >
            {f.rotulo}
          </Link>
        ))}
      </nav>

      {lista.length === 0 ? (
        <p className="vazio">
          {todos.length === 0
            ? "Cadastre os profissionais que atendem você ou seus dependentes."
            : "Nenhum profissional nesta situação."}
        </p>
      ) : (
        <ul className="lista">
          {lista.map((p) => (
            <li key={p.id} className="item">
              <div>
                <p className="item-titulo">
                  {p.nome}{" "}
                  {!p.ativo && (
                    <span className="selo selo-neutro">Inativo</span>
                  )}
                </p>
                <p className="item-detalhe">
                  {[
                    p.especialidade,
                    p.conselho && p.registro && `${p.conselho} ${p.registro}`,
                    p.valorPadraoCentavos &&
                      formatarReais(p.valorPadraoCentavos),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="acoes">
                {p.telefone && (
                  <a
                    href={linkWhatsApp(p.telefone)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp {formatarTelefone(p.telefone)}
                  </a>
                )}
                <Link
                  href={`/profissionais/${p.id}`}
                  aria-label={`Editar ${p.nome}`}
                >
                  Editar
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
