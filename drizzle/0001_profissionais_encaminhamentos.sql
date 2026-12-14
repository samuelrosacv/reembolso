CREATE TABLE "encaminhamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"paciente_id" uuid NOT NULL,
	"especialidade" text NOT NULL,
	"emitido_em" date NOT NULL,
	"valido_ate" date NOT NULL,
	"arquivo_chave" text NOT NULL,
	"arquivo_nome" text NOT NULL,
	"arquivo_mime" text NOT NULL,
	"arquivo_bytes" bigint NOT NULL,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "encaminhamentos_validade_apos_emissao" CHECK ("encaminhamentos"."valido_ate" >= "encaminhamentos"."emitido_em")
);
--> statement-breakpoint
CREATE TABLE "profissionais" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"especialidade" text NOT NULL,
	"conselho" text,
	"registro" text,
	"telefone" text,
	"valor_padrao_centavos" integer,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profissionais_valor_padrao_positivo" CHECK ("profissionais"."valor_padrao_centavos" > 0)
);
--> statement-breakpoint
ALTER TABLE "encaminhamentos" ADD CONSTRAINT "encaminhamentos_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encaminhamentos" ADD CONSTRAINT "encaminhamentos_paciente_id_pacientes_id_fk" FOREIGN KEY ("paciente_id") REFERENCES "public"."pacientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "encaminhamentos_usuario_paciente" ON "encaminhamentos" USING btree ("usuario_id","paciente_id");--> statement-breakpoint
CREATE INDEX "profissionais_usuario" ON "profissionais" USING btree ("usuario_id");