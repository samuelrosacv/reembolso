import { describe, expect, it } from "vitest";
import { configDoPool } from "@/lib/db/config";

const CA = "-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----";
const URL_SUPABASE =
  "postgresql://postgres.abc:senha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres";

describe("configDoPool (plano, seção 14)", () => {
  it("sem CA, usa a URL como está e o pool padrão", () => {
    expect(
      configDoPool({ DATABASE_URL: "postgresql://u:s@localhost:5432/db" }),
    ).toEqual({
      connectionString: "postgresql://u:s@localhost:5432/db",
      max: 10,
    });
  });

  it("na Vercel, 1 conexão por instância", () => {
    expect(configDoPool({ DATABASE_URL: URL_SUPABASE, VERCEL: "1" }).max).toBe(
      1,
    );
  });

  it("com CA, verifica o certificado e ignora os parâmetros ssl* da URL", () => {
    const config = configDoPool({
      DATABASE_URL: `${URL_SUPABASE}?sslmode=require&sslrootcert=/x.crt&application_name=reembolso`,
      DATABASE_CA_CERT: CA,
    });
    expect(config.ssl).toEqual({ ca: CA, rejectUnauthorized: true });
    expect(config.connectionString).toBe(
      `${URL_SUPABASE}?application_name=reembolso`,
    );
  });

  it("aceita a CA com quebras de linha escapadas (\\n), como alguns painéis salvam", () => {
    const config = configDoPool({
      DATABASE_URL: URL_SUPABASE,
      DATABASE_CA_CERT: CA.replaceAll("\n", "\\n"),
    });
    expect(config.ssl.ca).toBe(CA);
  });
});
