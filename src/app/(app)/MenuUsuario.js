import { sair } from "@/actions/conta";
import { obterUsuario } from "@/lib/dal/sessao";
import estilos from "./app.module.css";

export async function MenuUsuario() {
  const usuario = await obterUsuario();

  return (
    <div className={estilos.usuario}>
      <span>{usuario.nome}</span>
      <form action={sair}>
        <button className="botao botao-secundario" type="submit">
          Sair
        </button>
      </form>
    </div>
  );
}
