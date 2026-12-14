// Erros de regra de negócio que a interface mostra ao usuário.

export class ErroDeNegocio extends Error {
  /** @param {string} mensagem @param {{ campo?: string }} [opcoes] */
  constructor(mensagem, { campo } = {}) {
    super(mensagem);
    this.name = "ErroDeNegocio";
    this.campo = campo;
  }
}

// O Drizzle embrulha o erro do Postgres em `cause`.
const codigoPg = (erro) => erro?.code ?? erro?.cause?.code;

/** Violação de chave estrangeira: o registro está em uso por outro. */
export const estaEmUso = (erro) => codigoPg(erro) === "23503";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** IDs vêm da URL; um valor que não é UUID simplesmente não existe. */
export const ehUuid = (valor) => typeof valor === "string" && UUID.test(valor);
