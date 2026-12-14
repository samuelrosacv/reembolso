import Link from "next/link";
import { ROTULOS_STATUS } from "@/lib/dominio/status";
import { Campo, CampoSelecao } from "./Campo";
import estilos from "./FiltrosAtendimentos.module.css";

/**
 * RF36: filtros da lista, por GET (funcionam sem JavaScript e ficam na URL).
 * No celular, ficam recolhidos até haver algum filtro ativo.
 */
export function FiltrosAtendimentos({ filtros, pacientes, profissionais }) {
  const ativos = Object.keys(filtros).length;
  return (
    <details className={`painel ${estilos.filtros}`} open={ativos > 0}>
      <summary>Filtros{ativos > 0 && ` (${ativos})`}</summary>
      <form className="filtros" method="get" action="/atendimentos">
        <CampoSelecao
          id="status"
          rotulo="Status"
          vazio="Todos"
          opcoes={Object.entries(ROTULOS_STATUS).map(([valor, rotulo]) => ({
            valor,
            rotulo,
          }))}
          defaultValue={filtros.status ?? ""}
        />
        {pacientes.length > 1 && (
          <CampoSelecao
            id="paciente"
            rotulo="Paciente"
            vazio="Todos"
            opcoes={pacientes.map((p) => ({ valor: p.id, rotulo: p.nome }))}
            defaultValue={filtros.pacienteId ?? ""}
          />
        )}
        <CampoSelecao
          id="profissional"
          rotulo="Profissional"
          vazio="Todos"
          opcoes={profissionais.map((p) => ({
            valor: p.id,
            rotulo: p.ativo ? p.nome : `${p.nome} (inativo)`,
          }))}
          defaultValue={filtros.profissionalId ?? ""}
        />
        <Campo
          id="de"
          rotulo="Sessões de"
          type="date"
          defaultValue={filtros.de ?? ""}
        />
        <Campo
          id="ate"
          rotulo="até"
          type="date"
          defaultValue={filtros.ate ?? ""}
        />
        <div className="acoes">
          <button className="botao" type="submit">
            Filtrar
          </button>
          {ativos > 0 && (
            <Link className="botao botao-secundario" href="/atendimentos">
              Limpar filtros
            </Link>
          )}
        </div>
      </form>
    </details>
  );
}
