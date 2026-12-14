import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { account, session, user, verification } from "@/lib/db/schema";
import { criarTitular } from "@/lib/dal/titular";

const DIA = 60 * 60 * 24;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  // RNF02: sessões expiram em 7 dias e são renovadas pelo uso (no máximo uma vez por dia).
  session: {
    expiresIn: 7 * DIA,
    updateAge: DIA,
  },
  // RF04: exclusão de conta. A confirmação por senha é exigida na própria chamada.
  user: {
    deleteUser: { enabled: true },
  },
  advanced: {
    database: { generateId: "uuid" },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (novo) => {
          await criarTitular(novo.id, novo.name);
        },
      },
    },
  },
  // Permite que Server Actions gravem o cookie de sessão. Precisa ser o último plugin.
  plugins: [nextCookies()],
});
