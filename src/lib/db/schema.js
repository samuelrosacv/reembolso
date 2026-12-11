import { sql } from "drizzle-orm";
import {
  boolean,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Colunas comuns. No banco os nomes ficam em snake_case (ver `casing` em db/index.js).
const criadoEm = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const atualizadoEm = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------------------------------------------------------------------------
// Autenticação (tabelas usadas pelo Better Auth; nomes e campos seguem o padrão dele)
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: criadoEm(),
  updatedAt: atualizadoEm(),
});

export const session = pgTable("session", {
  id: uuid().primaryKey().defaultRandom(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  token: text().notNull().unique(),
  ipAddress: text(),
  userAgent: text(),
  userId: uuid()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: criadoEm(),
  updatedAt: atualizadoEm(),
});

export const account = pgTable("account", {
  id: uuid().primaryKey().defaultRandom(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: uuid()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: timestamp({ withTimezone: true }),
  refreshTokenExpiresAt: timestamp({ withTimezone: true }),
  scope: text(),
  password: text(),
  createdAt: criadoEm(),
  updatedAt: atualizadoEm(),
});

export const verification = pgTable("verification", {
  id: uuid().primaryKey().defaultRandom(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: criadoEm(),
  updatedAt: atualizadoEm(),
});

// ---------------------------------------------------------------------------
// Domínio. Toda tabela tem usuario_id (RNF01): consultas sempre filtram pelo dono.
// ---------------------------------------------------------------------------

const usuarioId = () =>
  uuid()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const parentesco = pgEnum("parentesco", [
  "titular",
  "conjuge",
  "filho",
  "outro",
]);

export const pacientes = pgTable(
  "pacientes",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: usuarioId(),
    nome: text().notNull(),
    parentesco: parentesco().notNull(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    // Um único Titular por usuário (RF05).
    uniqueIndex("pacientes_um_titular_por_usuario")
      .on(t.usuarioId)
      .where(sql`${t.parentesco} = 'titular'`),
  ],
);
