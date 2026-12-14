import estilos from "./publico.module.css";

export default function LayoutPublico({ children }) {
  return (
    <main className={estilos.pagina}>
      <div className={estilos.cartao}>
        <div className={estilos.marca} aria-hidden="true">
          🩺
        </div>
        {children}
      </div>
    </main>
  );
}
