CREATE TABLE "arquivos" (
	"chave" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"conteudo" "bytea" NOT NULL,
	"mime" text,
	"bytes" integer NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "arquivos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "arquivos" ADD CONSTRAINT "arquivos_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;