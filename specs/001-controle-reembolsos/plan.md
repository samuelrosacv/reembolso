# Plano 001: Controle pessoal de reembolso médico

- **Spec:** [`spec.md`](./spec.md)
- **Status:** Rascunho, aguardando aprovação
- **Criado em:** 2026-12-11
- **Próximo artefato:** `tasks.md`

Este documento descreve **como** a spec será implementada. Toda escolha aqui precisa respeitar a [Constituição](../constitution.md). As exceções estão justificadas na seção 12.

Referências consultadas na documentação do Next.js 16.5 (`node_modules/next/dist/docs/`):
- `app/guides/authentication.md`
- `app/getting-started/proxy.md`
- `app/guides/upgrading/version-16.md`
- `app/api-reference/config/next-config-js/serverActions.md`

## 1. Resumo técnico

Aplicação Next.js 16 (App Router) em JavaScript:
- **Páginas e leituras:** Server Components.
- **Formulários:** Server Actions.
- **Upload e download de arquivos:** Route Handlers.
- **Dados:** PostgreSQL, acessado com Drizzle ORM.
- **Autenticação:** Better Auth, com e-mail e senha e sessões guardadas no banco.
- **Arquivos:** módulo de armazenamento com três drivers: disco local em desenvolvimento, o próprio Postgres em produção e S3 compatível como alternativa. Os arquivos nunca são servidos por URL pública.

## 2. Stack

| Camada | Escolha | Por quê |
| --- | --- | --- |
| Framework | Next.js 16.5, React 19, JavaScript | Definido no `AGENTS.md`. |
| Banco | PostgreSQL 17 | Relacional, com integridade referencial para as regras de bloqueio de exclusão (RF07, RF11, RF16) e agregações para o painel. |
| Acesso a dados | Drizzle ORM + drizzle-kit (migrações) | Leve, próximo do SQL e funciona sem TypeScript. As migrações em SQL são versionadas no repositório. |
| Autenticação | Better Auth (e-mail e senha) | A doc do Next recomenda usar uma biblioteca de autenticação em vez de implementar a própria (`authentication.md`). Better Auth está na lista recomendada, guarda sessões no Postgres via adaptador Drizzle, faz hash das senhas e já tem exclusão de usuário (RF04). |
| Validação | Zod | Schemas compartilhados entre formulário e servidor. |
| Arquivos | Disco local (dev), Postgres (prod) ou S3 compatível, via `@aws-sdk/client-s3` | Ver as seções 6 e 14. |
| Estilo | CSS Modules | Não precisa de dependência e segue o visual da página atual (`index.html`). |
| Testes | Vitest (unidade e integração) + Playwright (ponta a ponta) | Ver seção 10. |
| Qualidade | ESLint + Prettier | Definido no `AGENTS.md`. |

Pontos do Next.js 16 que afetam o código:
- **Proxy:** `middleware` agora se chama `proxy` (`src/proxy.js`). Ele só faz a checagem otimista de sessão. A autorização de verdade fica na camada de dados (DAL), como a doc recomenda.
- **APIs assíncronas:** `params`, `searchParams` e `cookies()` só funcionam de forma assíncrona e precisam de `await`.
- **Limite de Server Actions:** o corpo de uma Server Action é limitado a 1 MB por padrão. Por isso, uploads vão por Route Handler, e não por Server Action.
- **Turbopack:** é o padrão em `next dev` e `next build`. Não usaremos configuração de webpack.
- **Cache Components desligado:** o `create-next-app` 16.5 liga `cacheComponents` por padrão. Com ele, toda leitura de sessão precisa ficar atrás de `<Suspense>` (`authentication-with-cache-components.md`). Como todas as telas são autenticadas e dinâmicas, desligamos a opção para manter a simplicidade (Constituição IV).

## 3. Estrutura do projeto

```
src/
  app/
    (publico)/
      entrar/page.js
      cadastro/page.js
    (app)/
      layout.js                  # shell: navegação e menu do usuário (o menu fica em <Suspense>)
      page.js                    # painel de pendências (RF32–RF34)
      atendimentos/
        page.js                  # lista + filtros (RF35, RF36)
        novo/page.js
        [id]/page.js             # detalhe, documentos e ações de status
        [id]/editar/page.js
      profissionais/…            # lista, novo, [id]
      pacientes/…                # lista, novo, [id]
      encaminhamentos/…          # lista, novo, [id]
      conta/page.js              # dados da conta e exclusão (RF04)
    api/
      auth/[...all]/route.js     # handler do Better Auth
      documentos/route.js        # POST: upload (comprovante ou recibo)
      documentos/[id]/route.js   # GET: download autenticado
      encaminhamentos/[id]/arquivo/route.js  # GET: download autenticado
  proxy.js                       # redireciona para /entrar quando não há cookie de sessão
  lib/
    auth.js                      # configuração do Better Auth (server-only)
    db/
      index.js                   # conexão
      schema.js                  # tabelas Drizzle
    dal/                         # Data Access Layer: TODA leitura e escrita passa por aqui
      sessao.js                  # verificarSessao(): retorna usuarioId ou redireciona
      pacientes.js
      profissionais.js
      encaminhamentos.js
      atendimentos.js
      documentos.js
      painel.js
    dominio/                     # regras puras, sem I/O, 100% testadas em unidade
      status.js                  # máquina de estados e pré-requisitos
      dinheiro.js                # centavos <-> "R$ 1.234,56"
      datas.js                   # fuso America/Sao_Paulo, "hoje", dias decorridos
      arquivos.js                # validação de tipo (assinatura de bytes) e tamanho
    storage/
      index.js                   # escolhe o driver por variável de ambiente
      local.js
      s3.js
  actions/                       # Server Actions ('use server'), que só chamam a DAL
drizzle/                         # migrações SQL geradas
tests/
  unit/ integration/ e2e/
```

## 4. Modelo de dados

Convenções:
- Todas as chaves são UUID (`gen_random_uuid()`).
- Todas as tabelas de domínio têm `usuario_id`. Isso permite filtrar qualquer consulta pelo dono sem joins e garante o RNF01.
- Valores em dinheiro são `integer` em centavos.
- `criado_em` e `atualizado_em` são `timestamptz`.

As tabelas `user`, `session`, `account` e `verification` são geradas pelo Better Auth. O `user.id` é referenciado como `usuario_id`.

### pacientes
| Coluna | Tipo | Regras |
| --- | --- | --- |
| id | uuid PK | |
| usuario_id | FK → user, `ON DELETE CASCADE` | |
| nome | text | obrigatório |
| parentesco | enum `titular`, `conjuge`, `filho`, `outro` | um único `titular` por usuário (índice único parcial) |

### profissionais
| Coluna | Tipo | Regras |
| --- | --- | --- |
| id, usuario_id | | como acima |
| nome, especialidade | text | obrigatórios |
| conselho, registro, telefone | text | opcionais; telefone só com dígitos |
| valor_padrao_centavos | integer | opcional, > 0 |
| ativo | boolean | padrão `true` |

### encaminhamentos
| Coluna | Tipo | Regras |
| --- | --- | --- |
| id, usuario_id | | |
| paciente_id | FK → pacientes, `NO ACTION` | |
| especialidade | text | |
| emitido_em, valido_ate | date | `CHECK (valido_ate >= emitido_em)` |
| arquivo_chave, arquivo_nome, arquivo_mime, arquivo_bytes | | um arquivo por encaminhamento |
| observacoes | text | |

### atendimentos
| Coluna | Tipo | Regras |
| --- | --- | --- |
| id, usuario_id | | |
| paciente_id | FK → pacientes, `NO ACTION` | |
| profissional_id | FK → profissionais, `NO ACTION` | |
| encaminhamento_id | FK → encaminhamentos, `NO ACTION`, nullable | mesmo paciente (validado na DAL) |
| sessao_em | timestamptz | |
| valor_pago_centavos | integer | `CHECK (> 0)` |
| status | enum `agendado`, `aguardando_pagamento`, `aguardando_recibo`, `pronto_para_solicitar`, `aguardando_reembolso`, `reembolsado`, `cancelado`, `negado` | |
| pago_em | date | etapa: pagamento |
| protocolo, solicitado_em | text, date | etapa: solicitação |
| creditado_em, valor_reembolsado_centavos | date, integer | etapa: crédito; `CHECK (valor_reembolsado_centavos BETWEEN 1 AND valor_pago_centavos)` |
| motivo_negativa | text | etapa: negativa |
| desfazer | jsonb, nullable | instantâneo da última transição (ver 5.2) |
| observacoes | text | |

Índices: `(usuario_id, status)`, `(usuario_id, sessao_em DESC)` e `(usuario_id, paciente_id)`.

### documentos e atendimento_documentos
Um arquivo pode estar em vários atendimentos (RF24), por isso a relação é N:N.

| documentos | Tipo |
| --- | --- |
| id, usuario_id | |
| tipo | enum `comprovante_pagamento`, `recibo` |
| chave, nome_original, mime, bytes | |

| atendimento_documentos | Tipo |
| --- | --- |
| atendimento_id | FK → atendimentos, `CASCADE` |
| documento_id | FK → documentos, `CASCADE` |
| | PK composta |

O encaminhamento guarda o arquivo na própria tabela e não usa `documentos`. Assim ele não aparece duplicado como entidade e como anexo.

## 5. Regras de domínio

### 5.1 Máquina de estados (`lib/dominio/status.js`)

Um módulo puro descreve as transições. A interface e o servidor usam o mesmo módulo: a interface para mostrar só as ações possíveis e o que falta, o servidor para validar.

```js
// formato ilustrativo
TRANSICOES = {
  realizar:  { de: ['agendado'], para: 'aguardando_pagamento', exige: ['sessaoNoPassado'] },
  pagar:     { de: ['aguardando_pagamento'], para: 'aguardando_recibo', campos: ['pago_em'], exige: ['comprovante'] },
  receberRecibo: { de: ['aguardando_recibo'], para: 'pronto_para_solicitar', exige: ['recibo'] },
  solicitar: { de: ['pronto_para_solicitar'], para: 'aguardando_reembolso', campos: ['protocolo', 'solicitado_em'] },
  creditar:  { de: ['aguardando_reembolso'], para: 'reembolsado', campos: ['creditado_em', 'valor_reembolsado_centavos'] },
  negar:     { de: ['aguardando_reembolso'], para: 'negado', campos: ['motivo_negativa'] },
  reenviar:  { de: ['negado'], para: 'pronto_para_solicitar', limpa: ['protocolo', 'solicitado_em', 'motivo_negativa'] },
  cancelar:  { de: ['agendado'], para: 'cancelado' },
}
```

- `verificarTransicao(atendimento, acao, dados)` retorna `{ ok }` ou `{ ok: false, faltando: [...] }`, com mensagens em pt-BR como "falta o comprovante de pagamento" (CA06).
- O encaminhamento não aparece em nenhum `exige`, porque é opcional (RF19).

### 5.2 Desfazer (RF30)

Toda transição grava em `desfazer` um instantâneo com o status anterior e os valores anteriores das colunas que ela alterou ou limpou. Por exemplo, ao reenviar, o instantâneo guarda o protocolo apagado.

Desfazer restaura esse instantâneo e zera `desfazer`. Por isso:
- só a última transição pode ser desfeita;
- não é preciso guardar histórico, conforme a decisão 3 da spec;
- desfazer um "reenviar" devolve o atendimento a Negado com o protocolo antigo.

Editar o atendimento não apaga o instantâneo.

### 5.3 Transições em lote (RF31)

Uma Server Action recebe os IDs, a ação e os dados comuns, como o protocolo. Tudo roda numa única transação:
- cada atendimento é validado individualmente;
- os válidos avançam;
- os inválidos voltam na resposta com o motivo.

O lote não é atômico. Isso é intencional: a spec manda pular os atendimentos que não atendem aos pré-requisitos.

### 5.4 Dinheiro e datas

- **Dinheiro:** `parseReais('1.234,56')` retorna `123456`, e `formatarReais(123456)` retorna `'R$ 1.234,56'` (via `Intl.NumberFormat('pt-BR')`). Não há `float` em nenhum ponto do fluxo.
- **Datas:** "hoje", "no futuro" e "dias decorridos" são calculados no fuso `America/Sao_Paulo`. As datas de etapa são `date` (sem hora), e a sessão é `timestamptz`.

### 5.5 Sugestões

- **Valor da sessão (RF17):** vem de `profissionais.valor_padrao_centavos`.
- **Valor reembolsado (RF27):** é o último `valor_reembolsado_centavos` do mesmo profissional, ou o valor pago se não houver nenhum.
- **Encaminhamentos sugeridos (RF14):** mesmo paciente, `valido_ate >= data da sessão` e especialidade igual, sem diferenciar maiúsculas, minúsculas e acentos. Isso usa a extensão `unaccent` ou normalização na aplicação.

## 6. Arquivos

### Upload
- `POST /api/documentos` recebe um arquivo por requisição (`multipart/form-data`), com o tipo e a lista de `atendimento_ids`. A interface envia vários arquivos em sequência, mostrando o progresso.
- O tamanho é limitado a 4 MB (RF20), verificado pelo `Content-Length` e durante a leitura. Com a folga do multipart, a requisição fica abaixo dos 4,5 MB que a Vercel aceita.
- **Fotos reduzidas no navegador (RF20):** antes do envio, um JPG ou PNG com mais de 2000 px no lado maior ou com mais de 1,5 MB é redesenhado num `<canvas>` (lado maior de até 2000 px, fundo branco no lugar da transparência) e exportado como JPEG de qualidade 0,85. Se o resultado ficar maior que o original, o original é enviado. PDFs não são alterados. O servidor continua validando tipo e tamanho.
- O tipo é verificado pela assinatura dos bytes (`%PDF`, `\x89PNG` ou `\xFF\xD8\xFF`), e não pela extensão (CA19).
- A chave do arquivo segue o formato `usuarios/{usuarioId}/{uuid}`. O nome original fica só no banco.
- Ordem das operações: o arquivo é gravado primeiro e o banco depois. Se o banco falhar, o arquivo é apagado.
- O upload do arquivo de encaminhamento segue o mesmo fluxo, numa rota própria usada pelo formulário de encaminhamento.

### Download
- `GET /api/documentos/{id}` verifica a sessão e busca o documento com `usuario_id = sessão`. Se não encontrar, responde 404, inclusive quando o documento é de outro usuário (CA18).
- O arquivo é entregue por streaming, com `Content-Disposition: inline`, `Cache-Control: private, no-store` e `X-Content-Type-Options: nosniff`.
- Escolhemos o **streaming autenticado em vez de URLs assinadas** porque a regra de acesso fica num lugar só e funciona igual em todos os drivers. Se o tráfego crescer, trocar por URL assinada do S3 com expiração curta muda só este Route Handler.

### Remoção
- Desvincular um documento de um atendimento apaga só a linha em `atendimento_documentos`.
- Se o documento ficar sem vínculos, a linha é apagada e o arquivo é removido do armazenamento depois do commit (RF24, CA20).
- A remoção é bloqueada quando o documento é exigido pelo status atual (RF22). A regra vem de `status.js`: por exemplo, o recibo é necessário de Pronto para solicitar em diante.

### Drivers (`lib/storage`)
Os três drivers têm a mesma interface: `salvar(chave, conteudo, meta)`, `ler(chave)`, `apagar(chave)`, `apagarPrefixo(prefixo)` e `listarUsuarios()`.
- **`banco`:** guarda o conteúdo numa tabela `arquivos` do próprio Postgres (`bytea`), com `usuario_id` e `ON DELETE CASCADE` a partir de `user`. É o driver de produção (seção 14).
- **`local`:** grava em `STORAGE_DIR` (padrão `./.storage`, no `.gitignore` e fora de `public/`).
- **`s3`:** usa um bucket privado, sem acesso público, com criptografia em repouso.

## 7. Autenticação e autorização

- **Better Auth:**
  - e-mail e senha, sem verificação de e-mail no MVP;
  - sessões no banco, com expiração de 7 dias renovada pelo uso (RNF02);
  - cookie `HttpOnly`, `Secure` e `SameSite=Lax`;
  - exclusão de usuário habilitada, pedindo a senha (RF04).
- **Ao criar a conta:** o hook `databaseHooks.user.create.after` do Better Auth cria o paciente Titular (RF05). O hook roda depois de criar o usuário, fora da transação dele. Por isso a criação é idempotente (índice único parcial + `ON CONFLICT DO NOTHING`) e a DAL de pacientes também garante o Titular.
- **`proxy.js`:** faz só a checagem otimista. Sem cookie de sessão, redireciona para `/entrar` (CA01). Ele não consulta o banco, como a doc recomenda.
- **DAL:**
  - toda função começa com `const { usuarioId } = await verificarSessao()`;
  - toda consulta inclui `where usuario_id = usuarioId`;
  - Server Components, Server Actions e Route Handlers nunca importam `db` diretamente;
  - um teste de integração percorre as funções da DAL com dois usuários e garante que nenhuma vaza dados de outro usuário (CA18).
- **Layouts:** a verificação de sessão não fica nos layouts, que não são renderizados de novo a cada navegação. Ela fica na DAL, chamada por cada página.
- **Exclusão de conta:**
  1. remove o usuário, o que apaga as tabelas de domínio em cascata a partir de `user`;
  2. depois, `storage.apagarPrefixo('usuarios/{id}/')`;
  3. se a limpeza de arquivos falhar, o erro vai para o log, sem dados pessoais. O script `npm run storage:limpar-orfaos` remove os prefixos de usuários que não existem mais.

As FKs de domínio que apontam para `user` usam `ON DELETE CASCADE`. As FKs entre tabelas de domínio usam `NO ACTION`, o padrão do Postgres, e não `NO ACTION`. O `NO ACTION` só é verificado no fim do comando, então a cascata a partir de `user` apaga tudo num único `DELETE`. Fora da exclusão de conta, ele continua bloqueando a exclusão de profissional, paciente ou encaminhamento em uso (RF07, RF11, RF16).

## 8. Interface

- **Componentes:** Server Components por padrão. Client Components só onde há interação: seleção em lote, upload com progresso e máscaras de telefone e dinheiro.
- **Formulários:**
  - Server Actions com `useActionState`;
  - erros de validação devolvidos por campo e associados com `aria-describedby` (RNF06);
  - os campos funcionam sem JavaScript, exceto o upload.
- **Upload no celular (RNF04):** `<input type="file" accept="application/pdf,image/jpeg,image/png" multiple>`, sem `capture`. Assim o sistema operacional oferece câmera, galeria e arquivos. No detalhe do atendimento, o fluxo é: tocar em "Anexar" → escolher o tipo → escolher o arquivo, ou seja, 3 toques.
- **Painel (RF32–RF34):** cartões por pendência, cada um com quantidade e valor, e a lista de Aguardando reembolso ordenada pelos dias decorridos.
- **Formatação:** `Intl` em pt-BR para datas, horas e valores (RNF05).
- **WhatsApp (RF09):** link `https://wa.me/55{ddd}{numero}`.

## 9. Ambiente e configuração

### Devcontainer
O devcontainer passa a usar Docker Compose, com dois serviços:
- `app`: a imagem atual de Node 24;
- `db`: `postgres:17`, com volume.

Também vamos:
- corrigir o nome `"clone-tabnew-ia"` para `"reembolso"`;
- trocar o `postCreateCommand` por `npm ci && npm run db:migrate`.

### Variáveis de ambiente
Ficam em `.env.local`, fora do git. O repositório terá um `.env.example`.

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | conexão com o Postgres |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | autenticação |
| `STORAGE_DRIVER` | `local` ou `s3` |
| `STORAGE_DIR` | driver local |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | driver S3 |

### Scripts npm
Além dos que já estão no `AGENTS.md`:
- `db:generate` e `db:migrate` (drizzle-kit);
- `test` (Vitest);
- `test:e2e` (Playwright).

### `next.config.js`
Fica sem configuração especial. Como o upload não passa por Server Action, não é preciso mudar o `bodySizeLimit`.

## 10. Estratégia de testes

| Nível | Ferramenta | O que cobre |
| --- | --- | --- |
| Unidade | Vitest | `dominio/*`: todas as transições, pré-requisitos, desfazer, dinheiro, datas e assinatura de arquivos. |
| Integração | Vitest + Postgres de teste | DAL: isolamento entre usuários, bloqueios de exclusão, lote, vínculo N:N de documentos e exclusão de conta. |
| Ponta a ponta | Playwright (Chromium, viewport de 360 px) | Fluxos principais e critérios de aceite visíveis na interface. |

### Critérios de aceite → testes

| CA | Nível |
| --- | --- |
| CA01 | e2e |
| CA02 | integração + e2e |
| CA03, CA04, CA05 | e2e |
| CA06, CA07, CA10 | unidade (`status.js`) + e2e (CA06) |
| CA08 | integração (sugestões) + e2e (aviso) |
| CA09, CA17 | integração |
| CA11 | integração (lote) |
| CA12, CA13 | unidade + integração |
| CA14, CA16 | unidade (desfazer e reenviar) |
| CA15 | unidade (`datas.js`) + integração (painel) |
| CA18 | integração (varredura da DAL) + e2e (URL de outro usuário) |
| CA19 | unidade (`arquivos.js`) + integração (rota de upload) |
| CA20 | integração |
| CA21 | e2e |
| CA22 | integração + e2e |

## 11. Ordem de entrega

Cada fase termina com lint, testes e o app funcionando.

1. **Fundação:**
   - `package.json`, ESLint e Prettier;
   - devcontainer com Postgres;
   - Drizzle e primeira migração;
   - Better Auth, login, cadastro e `proxy.js`;
   - a página "Em construção" passa a ser a tela pública.
   - Requisitos: RF01–RF03, RF05; CA01, CA02.
2. **Cadastros:** pacientes, profissionais e encaminhamentos, com upload do arquivo do encaminhamento e o módulo de armazenamento. Requisitos: RF06–RF16.
3. **Atendimentos e documentos:** registro, edição, upload e download, e vínculo N:N. Requisitos: RF17–RF24; CA03–CA05, CA19, CA20.
4. **Etapas:** máquina de estados, transições, desfazer e lote. Requisitos: RF25–RF31; CA06–CA16.
5. **Painel e consulta:** painel, lista e filtros. Requisitos: RF32–RF36; CA15, CA21.
6. **Conta e privacidade:** exclusão de conta, varredura de isolamento e revisão de LGPD. Requisitos: RF04, RNF01; CA18, CA22.

## 12. Verificação da Constituição

| Princípio | Como é atendido |
| --- | --- |
| I. Spec antes de código | Este plano deriva da spec 001. O `tasks.md` vem em seguida. |
| II. Os dados são do usuário | `usuario_id` em todas as tabelas, DAL obrigatória, 404 para recursos de outro usuário, arquivos só por streaming autenticado, chave do arquivo sem nome original e logs sem dados pessoais. |
| III. Dinheiro é exato | Colunas `integer` em centavos e `dominio/dinheiro.js`. |
| IV. Simplicidade | Ver as justificativas abaixo. |
| V. Stack e convenções | Next 16, JavaScript, ESLint e Prettier, interface em pt-BR. |
| VI. Verificável | Seção 10: cada CA tem um teste. |

### Justificativas de complexidade (Constituição IV)

- **Drivers de armazenamento:** em desenvolvimento não precisamos de um serviço externo, e produção não pode depender de disco local, que é efêmero na Vercel. Em produção os arquivos ficam no próprio Postgres (seção 14). O S3 continua como alternativa. A interface tem 5 funções.
- **Better Auth em vez de autenticação própria:** reduz o risco de segurança, conforme a recomendação da doc do Next. O custo é uma dependência a mais.
- **Coluna `desfazer` (jsonb):** é o mínimo para desfazer uma transição sem manter histórico, que está fora do escopo.

## 13. Decisões em aberto

1. ~~**Hospedagem de produção**~~: decidida em 2026-12-14, ver a seção 14.
2. **Limpeza de arquivos órfãos depois da exclusão de conta** (seção 7): o MVP terá um script manual. Uma rotina agendada pode vir depois.

## 14. Hospedagem: Vercel + Supabase (decidida em 2026-12-14)

O app roda na **Vercel**. O **Supabase** entra só como infraestrutura: o Postgres e o Storage. O app **não** usa o `supabase-js`, o `@supabase/ssr`, o Supabase Auth nem a API de dados (PostgREST/GraphQL). Todo acesso continua pela DAL (Drizzle) e pelos drivers de armazenamento, e o login continua no Better Auth. Assim a arquitetura das seções 1 a 8 não muda, e o app segue portável para qualquer Postgres e qualquer S3.

### Banco

- **Na Vercel:** pooler do Supabase em **modo transação** (porta 6543), recomendado para serverless. O pool fica com **1 conexão por instância** quando `VERCEL` está definido. O `pg` não usa prepared statements nomeados, que o modo transação não suporta.
- **Migrações:** rodam da máquina de quem publica, pelo pooler em **modo sessão** (porta 5432), com `npm run db:migrate`.
- **SSL:** o `pg` trata `sslmode=require` como `verify-full`, e o certificado do Supabase tem uma CA própria. O certificado da CA, baixado do painel do Supabase, vai em `DATABASE_CA_CERT` (conteúdo PEM). Com ela definida, o app conecta com `ssl: { ca }` e verificação completa, ignorando os parâmetros `ssl*` da URL. Para o `drizzle-kit`, a URL usa `sslmode=verify-full&sslrootcert=<arquivo>`.
- **API de dados fechada (RNF01):** no Supabase, as tabelas do schema `public` ficam acessíveis pela API de dados para os papéis `anon` e `authenticated` (a chave `anon` é pública). Por isso:
  - toda tabela tem **RLS ligado e sem políticas** (`.enableRLS()` no schema), o que nega tudo a esses papéis. O app conecta como dono das tabelas, que não passa pelo RLS;
  - uma migração revoga os privilégios de `anon` e `authenticated` no schema `public`, inclusive os padrões para tabelas futuras. Em Postgres sem esses papéis (desenvolvimento e testes), essa parte é ignorada;
  - um teste de integração falha se alguma tabela do `public` estiver sem RLS.

### Arquivos

- **Driver `banco`** (decidido em 2026-12-14, no lugar do Storage do Supabase): os arquivos ficam na tabela `arquivos` do mesmo Postgres. Por quê:
  - menos uma peça para configurar e proteger (sem bucket, chaves S3 nem endpoint);
  - o arquivo segue as mesmas regras do resto dos dados: RLS, backup e cascata a partir de `user`, de modo que a exclusão de conta apaga os arquivos no mesmo `DELETE`;
  - para uso pessoal, com recibos e comprovantes de até 4 MB (fotos reduzidas no navegador), o volume cabe com folga no banco.
- **Custo:** o banco cresce com os arquivos (no plano gratuito do Supabase, 500 MB de banco). Se o volume crescer, basta trocar `STORAGE_DRIVER` para `s3`: a interface é a mesma, mas os arquivos existentes precisam ser migrados.
- A gravação continua na ordem da seção 6: o arquivo primeiro, depois o registro, com compensação em caso de erro. O driver não participa da transação da DAL, para manter a mesma interface dos outros drivers.
- **Limite da Vercel:** a requisição tem no máximo 4,5 MB. Por isso o limite por arquivo é de 4 MB (RF20). Os downloads são respostas em streaming, que não têm esse limite.
- O driver `s3` continua disponível. Quando há `S3_ENDPOINT` (provedor compatível, como Supabase Storage, R2 ou MinIO), ele não envia `x-amz-server-side-encryption` nem `If-None-Match`, que esses provedores não aceitam ou não documentam.

### Variáveis na Vercel

`DATABASE_URL` (pooler em modo transação), `DATABASE_CA_CERT`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`https://`) e `STORAGE_DRIVER=banco`.

### Justificativa (Constituição IV)

Nenhuma dependência nova. As mudanças de código são:
- a configuração de SSL e do pool em `lib/db`;
- o RLS com a revogação de privilégios, que existe por causa da API de dados do Supabase;
- o driver `banco`, que tira da produção um serviço inteiro (o bucket);
- a redução de fotos no navegador, que usa só `<canvas>`, sem biblioteca;
- dois cabeçalhos condicionais no driver S3.
