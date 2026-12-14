// Toda tabela tem RLS ligado e sem políticas (.enableRLS()): no Supabase, isso fecha a
// API de dados para os papéis anon e authenticated. O app conecta como dono das tabelas
// e não passa pelo RLS (plano, seção 14). tests/integration/rls.test.js confere.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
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
}).enableRLS();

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
}).enableRLS();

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
}).enableRLS();

export const verification = pgTable("verification", {
  id: uuid().primaryKey().defaultRandom(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
  createdAt: criadoEm(),
  updatedAt: atualizadoEm(),
}).enableRLS();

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
).enableRLS();

export const profissionais = pgTable(
  "profissionais",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: usuarioId(),
    nome: text().notNull(),
    especialidade: text().notNull(),
    conselho: text(),
    registro: text(),
    // Só dígitos, com DDD (10 ou 11 dígitos).
    telefone: text(),
    valorPadraoCentavos: integer(),
    ativo: boolean().notNull().default(true),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index("profissionais_usuario").on(t.usuarioId),
    check(
      "profissionais_valor_padrao_positivo",
      sql`${t.valorPadraoCentavos} > 0`,
    ),
  ],
).enableRLS();

export const encaminhamentos = pgTable(
  "encaminhamentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: usuarioId(),
    // NO ACTION (padrão): bloqueia excluir um paciente com encaminhamentos (RF07).
    pacienteId: uuid()
      .notNull()
      .references(() => pacientes.id),
    especialidade: text().notNull(),
    emitidoEm: date({ mode: "string" }).notNull(),
    validoAte: date({ mode: "string" }).notNull(),
    arquivoChave: text().notNull(),
    arquivoNome: text().notNull(),
    arquivoMime: text().notNull(),
    arquivoBytes: bigint({ mode: "number" }).notNull(),
    observacoes: text(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index("encaminhamentos_usuario_paciente").on(t.usuarioId, t.pacienteId),
    check(
      "encaminhamentos_validade_apos_emissao",
      sql`${t.validoAte} >= ${t.emitidoEm}`,
    ),
  ],
).enableRLS();

export const statusAtendimento = pgEnum("status_atendimento", [
  "agendado",
  "aguardando_pagamento",
  "aguardando_recibo",
  "pronto_para_solicitar",
  "aguardando_reembolso",
  "reembolsado",
  "cancelado",
  "negado",
]);

export const atendimentos = pgTable(
  "atendimentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: usuarioId(),
    pacienteId: uuid()
      .notNull()
      .references(() => pacientes.id),
    profissionalId: uuid()
      .notNull()
      .references(() => profissionais.id),
    encaminhamentoId: uuid().references(() => encaminhamentos.id),
    sessaoEm: timestamp({ withTimezone: true }).notNull(),
    valorPagoCentavos: integer().notNull(),
    status: statusAtendimento().notNull(),
    // Etapa: pagamento
    pagoEm: date({ mode: "string" }),
    // Etapa: solicitação na operadora
    protocolo: text(),
    solicitadoEm: date({ mode: "string" }),
    // Etapa: crédito
    creditadoEm: date({ mode: "string" }),
    valorReembolsadoCentavos: integer(),
    // Etapa: negativa
    motivoNegativa: text(),
    // Instantâneo da última transição, para desfazer (plan.md, seção 5.2).
    desfazer: jsonb(),
    observacoes: text(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index("atendimentos_usuario_status").on(t.usuarioId, t.status),
    index("atendimentos_usuario_sessao").on(t.usuarioId, t.sessaoEm.desc()),
    index("atendimentos_usuario_paciente").on(t.usuarioId, t.pacienteId),
    check("atendimentos_valor_pago_positivo", sql`${t.valorPagoCentavos} > 0`),
    check(
      "atendimentos_valor_reembolsado_valido",
      sql`${t.valorReembolsadoCentavos} BETWEEN 1 AND ${t.valorPagoCentavos}`,
    ),
  ],
).enableRLS();

export const tipoDocumento = pgEnum("tipo_documento", [
  "comprovante_pagamento",
  "recibo",
]);

export const documentos = pgTable(
  "documentos",
  {
    id: uuid().primaryKey().defaultRandom(),
    usuarioId: usuarioId(),
    tipo: tipoDocumento().notNull(),
    chave: text().notNull().unique(),
    nomeOriginal: text().notNull(),
    mime: text().notNull(),
    bytes: bigint({ mode: "number" }).notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("documentos_usuario").on(t.usuarioId)],
).enableRLS();

// Um documento pode valer para vários atendimentos (RF24).
export const atendimentoDocumentos = pgTable(
  "atendimento_documentos",
  {
    atendimentoId: uuid()
      .notNull()
      .references(() => atendimentos.id, { onDelete: "cascade" }),
    documentoId: uuid()
      .notNull()
      .references(() => documentos.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.atendimentoId, t.documentoId] }),
    index("atendimento_documentos_documento").on(t.documentoId),
  ],
).enableRLS();

// Arquivos guardados no próprio Postgres (driver "banco", plano, seção 14).
// O usuário sai da chave (usuarios/{id}/...) e a cascata a partir de "user" apaga tudo.
const bytea = customType({
  dataType: () => "bytea",
  toDriver: (valor) => Buffer.from(valor),
  fromDriver: (valor) => new Uint8Array(valor),
});

export const arquivos = pgTable("arquivos", {
  chave: text().primaryKey(),
  usuarioId: usuarioId(),
  conteudo: bytea().notNull(),
  mime: text(),
  bytes: integer().notNull(),
  criadoEm: criadoEm(),
}).enableRLS();
