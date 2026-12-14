// Campos de formulário com rótulo e erro associado (RNF06).

function descritores(id, erro, ajuda) {
  const ids = [erro && `${id}-erro`, ajuda && `${id}-ajuda`]
    .filter(Boolean)
    .join(" ");
  return {
    "aria-invalid": erro ? "true" : undefined,
    "aria-describedby": ids || undefined,
  };
}

function Moldura({ id, rotulo, erro, ajuda, children }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {ajuda && (
        <p id={`${id}-ajuda`} className="ajuda">
          {ajuda}
        </p>
      )}
      {erro && (
        <p id={`${id}-erro`} className="erro">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Props extras vão para o <input>. O `name` padrão é o `id`. */
export function Campo({ id, rotulo, erro, ajuda, ...props }) {
  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <input id={id} name={id} {...descritores(id, erro, ajuda)} {...props} />
    </Moldura>
  );
}

/** @param {{ opcoes: { valor: string, rotulo: string }[] }} props */
export function CampoSelecao({
  id,
  rotulo,
  erro,
  ajuda,
  opcoes,
  vazio,
  ...props
}) {
  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <select id={id} name={id} {...descritores(id, erro, ajuda)} {...props}>
        {vazio && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </Moldura>
  );
}

export function CampoAreaTexto({ id, rotulo, erro, ajuda, ...props }) {
  return (
    <Moldura id={id} rotulo={rotulo} erro={erro} ajuda={ajuda}>
      <textarea
        id={id}
        name={id}
        rows={3}
        {...descritores(id, erro, ajuda)}
        {...props}
      />
    </Moldura>
  );
}

export function CampoCaixa({ id, rotulo, ...props }) {
  return (
    <label className="campo-caixa" htmlFor={id}>
      <input id={id} name={id} type="checkbox" {...props} />
      {rotulo}
    </label>
  );
}

/** Mensagem de erro geral do formulário. */
export function AlertaErro({ mensagem }) {
  if (!mensagem) return null;
  return (
    <p className="alerta-erro" role="alert">
      {mensagem}
    </p>
  );
}
