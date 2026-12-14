// Telefones brasileiros com DDD, guardados só com dígitos (10 ou 11).

export const soDigitos = (texto) => (texto ?? "").replace(/\D/g, "");

/** Aceita fixo (10 dígitos) ou celular (11 dígitos, começando com 9 depois do DDD). */
export function telefoneValido(digitos) {
  return /^[1-9]{2}(?:9\d{8}|[2-8]\d{7})$/.test(digitos);
}

/** "11987654321" → "(11) 98765-4321"; "1133334444" → "(11) 3333-4444". */
export function formatarTelefone(digitos) {
  if (!digitos) return "";
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** Link que abre a conversa no WhatsApp (RF09). */
export const linkWhatsApp = (digitos) => `https://wa.me/55${digitos}`;
