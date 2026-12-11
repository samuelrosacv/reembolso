CREATE TYPE "public"."status_atendimento" AS ENUM('agendado', 'aguardando_pagamento', 'aguardando_recibo', 'pronto_para_solicitar', 'aguardando_reembolso', 'reembolsado', 'cancelado', 'negado');--> statement-breakpoint
CREATE TYPE "public"."tipo_documento" AS ENUM('comprovante_pagamento', 'recibo');--> statement-breakpoint
CREATE TABLE "atendimento_documentos" (
	"atendimento_id" uuid NOT NULL,
	"documento_id" uuid NOT NULL,
	CONSTRAINT "atendimento_documentos_atendimento_id_documento_id_pk" PRIMARY KEY("atendimento_id","documento_id")
);
--> statement-breakpoint
CREATE TABLE "atendimentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"paciente_id" uuid NOT NULL,
	"profissional_id" uuid NOT NULL,
	"encaminhamento_id" uuid,
	"sessao_em" timestamp with time zone NOT NULL,
	"valor_pago_centavos" integer NOT NULL,
	"status" "status_atendimento" NOT NULL,
	"pago_em" date,
	"protocolo" text,
	"solicitado_em" date,
	"creditado_em" date,
	"valor_reembolsado_centavos" integer,
	"motivo_negativa" text,
	"desfazer" jsonb,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "atendimentos_valor_pago_positivo" CHECK ("atendimentos"."valor_pago_centavos" > 0),
	CONSTRAINT "atendimentos_valor_reembolsado_valido" CHECK ("atendimentos"."valor_reembolsado_centavos" BETWEEN 1 AND "atendimentos"."valor_pago_centavos")
);
--> statement-breakpoint
CREATE TABLE "documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" "tipo_documento" NOT NULL,
	"chave" text NOT NULL,
	"nome_original" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" bigint NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documentos_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
ALTER TABLE "atendimento_documentos" ADD CONSTRAINT "atendimento_documentos_atendimento_id_atendimentos_id_fk" FOREIGN KEY ("atendimento_id") REFERENCES "public"."atendimentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimento_documentos" ADD CONSTRAINT "atendimento_documentos_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "public"."documentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_paciente_id_pacientes_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."pacientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_profissional_id_profissionais_id_fk" FOREIGN KEY ("profissional_id") REFERENCES "public"."profissionais"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atendimentos" ADD CONSTRAINT "atendimentos_encaminhamento_id_encaminhamentos_id_fk" FOREIGN KEY ("encaminhamento_id") REFERENCES "public"."encaminhamentos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "atendimento_documentos_documento" ON "atendimento_documentos" USING btree ("documento_id");--> statement-breakpoint
CREATE INDEX "atendimentos_usuario_status" ON "atendimentos" USING btree ("usuario_id","status");--> statement-breakpoint
CREATE INDEX "atendimentos_usuario_sessao" ON "atendimentos" USING btree ("usuario_id","sessao_em" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "atendimentos_usuario_paciente" ON "atendimentos" USING btree ("usuario_id","paciente_id");--> statement-breakpoint
CREATE INDEX "documentos_usuario" ON "documentos" USING btree ("usuario_id");