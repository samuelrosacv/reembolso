// Configuração do pool do Postgres a partir do ambiente (plano, seção 14).

/**
 * - `DATABASE_CA_CERT` (PEM): liga o SSL com verificação completa do certificado, como o
 *   Supabase exige. Os parâmetros `ssl*` da URL são removidos, porque o `pg` daria
 *   prioridade a eles sobre a opção `ssl`.
 * - `VERCEL`: em serverless, 1 conexão por instância (o pooler do Supabase multiplexa).
 */
export function configDoPool(env = process.env) {
  const config = {
    connectionString: env.DATABASE_URL,
    max: env.VERCEL ? 1 : 10,
  };
  if (!env.DATABASE_CA_CERT) return config;

  const url = new URL(env.DATABASE_URL);
  for (const chave of [...url.searchParams.keys()]) {
    if (chave.startsWith("ssl") || chave === "uselibpqcompat") {
      url.searchParams.delete(chave);
    }
  }
  return {
    ...config,
    connectionString: url.toString(),
    ssl: {
      ca: env.DATABASE_CA_CERT.replaceAll("\\n", "\n"),
      rejectUnauthorized: true,
    },
  };
}
