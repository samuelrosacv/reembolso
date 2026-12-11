/**
 * Campo de formulário com rótulo e mensagem de erro associada (RNF06).
 * Props extras vão para o <input>.
 */
export function Campo({ id, rotulo, erro, ajuda, ...props }) {
  const idErro = `${id}-erro`;
  const idAjuda = `${id}-ajuda`;
  const descritores = [erro && idErro, ajuda && idAjuda]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        name={id}
        aria-invalid={erro ? "true" : undefined}
        aria-describedby={descritores || undefined}
        {...props}
      />
      {ajuda && (
        <p id={idAjuda} className="ajuda">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={idErro} className="erro">
          {erro}
        </p>
      )}
    </div>
  );
}
