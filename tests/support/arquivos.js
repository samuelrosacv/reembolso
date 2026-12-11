/** Conteúdo mínimo de um PDF válido para os testes (começa com %PDF). */
export const pdf = (texto = "teste") =>
  new TextEncoder().encode(`%PDF-1.7\n${texto}\n%%EOF`);

export const arquivoPdf = (nome = "encaminhamento.pdf") => ({
  conteudo: pdf(nome),
  nome,
  mime: "application/pdf",
});
