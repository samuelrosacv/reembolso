import { ACCEPT } from "@/lib/dominio/arquivos";

/**
 * Campo de arquivo para PDF, JPG ou PNG (RF20, RF21).
 * Sem `capture`: no celular o sistema oferece câmera, galeria e arquivos.
 */
export function CampoArquivo({
  id,
  rotulo,
  erro,
  ajuda = "PDF, JPG ou PNG, até 10 MB.",
  ...props
}) {
  const ids = [erro && `${id}-erro`, ajuda && `${id}-ajuda`]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        name={id}
        type="file"
        accept={ACCEPT}
        aria-invalid={erro ? "true" : undefined}
        aria-describedby={ids || undefined}
        {...props}
      />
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
