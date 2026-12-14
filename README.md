# reembolso

Controle pessoal de reembolso médico. Para cada sessão paga a um profissional particular (psicólogo, fisioterapeuta, médico etc.), o app guarda o comprovante, o recibo e o encaminhamento e acompanha as etapas até a operadora do plano pagar: pagamento, recibo, solicitação com protocolo e crédito. A tela inicial mostra o que está pendente e quanto ainda falta receber. Serve para o titular e os dependentes do plano.

O projeto foi construído com agentes de IA, seguindo Spec-Driven Development.

## Especificação

Tudo começa em [`specs/`](specs/). Nenhum código de feature é escrito sem spec aprovada.

- [Constituição](specs/constitution.md): princípios que valem para todas as features (dados do usuário, dinheiro exato, simplicidade).
- Feature 001, controle de reembolsos:
  - [spec](specs/001-controle-reembolsos/spec.md): o quê e por quê;
  - [plano](specs/001-controle-reembolsos/plan.md): como;
  - [tarefas](specs/001-controle-reembolsos/tasks.md);
  - [revisão de segurança](specs/001-controle-reembolsos/revisao-seguranca.md).

## Stack

- Next.js 16 (App Router), React 19 e JavaScript, sem TypeScript.
- PostgreSQL 17 com Drizzle ORM.
- Better Auth para login com e-mail e senha.
- Zod para validação.
- Arquivos em disco local (desenvolvimento) ou em bucket S3 privado (produção), sempre entregues por streaming autenticado.
- Vitest e Playwright para os testes.

## Como rodar

### No devcontainer (recomendado)

Abra o repositório no VS Code e escolha **Reopen in Container**. O `docker-compose.yml` sobe o app e um PostgreSQL 17 (serviço `db`), com os bancos `reembolso` e `reembolso_test`. Ao criar o container, o `post-create.sh`:

1. instala as dependências (`npm ci`);
2. cria `.env.local` e `.env.test` a partir do `.env.example`, com um segredo aleatório;
3. aplica as migrações no banco de desenvolvimento;
4. instala o Chromium do Playwright.

Depois:

```bash
npm run db:migrate:test   # uma vez, para preparar o banco de teste
npm run dev               # http://localhost:3000
```

### Fora do devcontainer

Você precisa de Node 24 e de um PostgreSQL 17 com os bancos `reembolso` e `reembolso_test`.

```bash
npm ci
cp .env.example .env.local   # ajuste DATABASE_URL e gere BETTER_AUTH_SECRET
npm run db:migrate
npm run dev
```

Para os testes, crie um `.env.test` igual ao `.env.local` com estas diferenças:

- `DATABASE_URL` apontando para `reembolso_test`;
- `BETTER_AUTH_URL=http://localhost:3100`;
- `STORAGE_DIR=./.storage-test`.

Depois rode `npm run db:migrate:test`.

## Variáveis de ambiente

| Variável                                                                            | Para quê                                                                                            |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                      | Conexão com o PostgreSQL.                                                                           |
| `DATABASE_CA_CERT`                                                                  | Só em produção: conteúdo PEM do certificado da CA do Supabase. Liga o SSL com verificação completa. |
| `BETTER_AUTH_SECRET`                                                                | Segredo das sessões. Gere com `openssl rand -base64 32`.                                            |
| `BETTER_AUTH_URL`                                                                   | URL pública do app. **Em produção, use `https://`**: só assim o cookie de sessão sai com `Secure`.  |
| `STORAGE_DRIVER`                                                                    | `local` (disco) ou `s3`.                                                                            |
| `STORAGE_DIR`                                                                       | Pasta dos arquivos no driver `local`. Padrão: `./.storage`, fora do git.                            |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Bucket privado do driver `s3`. `S3_ENDPOINT` só é preciso em serviços compatíveis, como R2 e MinIO. |

Os arquivos `.env*` ficam fora do git, exceto o `.env.example`.

## Produção: Vercel + Supabase

O app roda na Vercel. O Supabase fornece só o Postgres e o Storage; o login continua no Better Auth e o app não usa o `supabase-js` nem a API de dados do Supabase (detalhes no [plano, seção 14](specs/001-controle-reembolsos/plan.md)).

### 1. Supabase

1. Crie o projeto (de preferência na região `sa-east-1`, São Paulo).
2. **Banco:**
   - em Project Settings → Database, baixe o certificado SSL (`prod-ca-2021.crt`) e guarde fora do repositório;
   - em Connect, copie duas strings: o **Transaction pooler** (porta 6543), que vai para a Vercel, e o **Session pooler** (porta 5432), que serve para as migrações.
3. **Migrações**, da sua máquina, com o Session pooler:
   ```bash
   DATABASE_URL="<session pooler>?sslmode=verify-full&sslrootcert=/caminho/prod-ca-2021.crt" npm run db:migrate
   ```
   As migrações ligam o RLS em todas as tabelas e tiram o acesso dos papéis `anon` e `authenticated`, o que fecha a API de dados do Supabase. Depois, o Security Advisor do painel deve mostrar as tabelas como "RLS enabled, no policy". Isso é o esperado: o app acessa o banco como dono das tabelas.
4. **Storage:**
   - crie um bucket **privado** (por exemplo, `documentos`);
   - em Storage → Settings, ative a conexão S3 e gere um par de chaves de acesso;
   - anote o endpoint (`https://<projeto>.storage.supabase.co/storage/v1/s3`) e a região do projeto.

### 2. Vercel

Em Settings → Environment Variables (ambiente **Production**):

| Variável                                   | Valor                                                 |
| ------------------------------------------ | ----------------------------------------------------- |
| `DATABASE_URL`                             | Transaction pooler (porta 6543), sem `sslmode`        |
| `DATABASE_CA_CERT`                         | conteúdo do `prod-ca-2021.crt`, colado inteiro        |
| `BETTER_AUTH_SECRET`                       | `openssl rand -base64 32` (um segredo só da produção) |
| `BETTER_AUTH_URL`                          | a URL `https://` do app                               |
| `STORAGE_DRIVER`                           | `s3`                                                  |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`    | o bucket, a região e o endpoint S3 do Supabase        |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | as chaves S3 do Supabase                              |

O `vercel.json` já configura o projeto como Next.js. Depois de salvar as variáveis, faça um redeploy.

**Previews:** os deploys de preview têm URLs próprias, diferentes de `BETTER_AUTH_URL`, e o login neles falha. Para testar em preview, use um banco e um bucket separados e defina as variáveis também no ambiente Preview, com a URL do preview.

## Scripts

| Comando                                          | O que faz                                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                    | Servidor de desenvolvimento.                                                                                                                                                        |
| `npm run build` / `npm start`                    | Build e servidor de produção.                                                                                                                                                       |
| `npm run lint` / `npm run lint:fix`              | ESLint.                                                                                                                                                                             |
| `npm run format` / `npm run format:check`        | Prettier.                                                                                                                                                                           |
| `npm test`                                       | Testes de unidade e integração (Vitest). Usa o `.env.test`.                                                                                                                         |
| `npm run test:e2e`                               | Testes ponta a ponta (Playwright, celular de 360 px). Faz o build e sobe o app na porta 3100 com o `.env.test`.                                                                     |
| `npm run db:generate`                            | Gera uma migração a partir de `src/lib/db/schema.js`.                                                                                                                               |
| `npm run db:migrate` / `npm run db:migrate:test` | Aplica as migrações no banco de desenvolvimento ou de teste.                                                                                                                        |
| `npm run storage:limpar-orfaos`                  | Remove os arquivos de usuários que não existem mais (sobras de uma exclusão de conta em que a limpeza falhou). Usa o `.env.local`; para outro arquivo, defina `DOTENV_CONFIG_PATH`. |

Antes de cada commit, `lint`, `format:check` e `test` precisam passar (Constituição V).

## Organização do código

```
src/
  app/(publico)/     login e cadastro
  app/(app)/         telas autenticadas: painel, atendimentos, encaminhamentos, profissionais, pacientes, conta
  app/api/           upload e download de arquivos (Route Handlers)
  actions/           Server Actions dos formulários
  components/        componentes compartilhados
  lib/dal/           acesso a dados: toda função confere a sessão e filtra pelo usuário
  lib/dominio/       regras puras: status e etapas, dinheiro, datas, arquivos
  lib/validacao/     schemas Zod
  lib/storage/       drivers de armazenamento (local e S3)
tests/
  unit/  integration/  e2e/
```

As páginas, actions e rotas nunca acessam o banco diretamente, só pela DAL. O teste `tests/integration/isolamento.test.js` garante que nenhuma função da DAL nem rota de API alcança os dados de outro usuário, e falha se aparecer uma função ou rota sem verificação.
