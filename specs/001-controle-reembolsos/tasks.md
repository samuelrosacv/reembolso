# Tarefas 001: Controle pessoal de reembolso médico

- **Spec:** [`spec.md`](./spec.md)
- **Plano:** [`plan.md`](./plan.md)
- **Status:** Rascunho, aguardando aprovação
- **Criado em:** 2026-12-11

## Como ler este arquivo

- Cada tarefa tem o formato `- [ ] TNNN [P] Descrição`. Abaixo dela vêm os arquivos envolvidos e o que ela atende (RF, RNF ou CA).
- **[P]** marca tarefas que podem ser feitas em paralelo com as outras [P] da mesma seção, porque mexem em arquivos diferentes e não dependem umas das outras.
- Sem [P], a tarefa depende das anteriores da mesma fase.
- **Testes primeiro:** nas regras de domínio e na DAL, o teste é escrito antes e precisa falhar antes da implementação.
- Cada fase termina num **checkpoint**. Para passar dele, `npm run lint`, `npm run format:check` e `npm test` precisam passar e o app precisa funcionar no navegador.
- Antes de escrever código do Next.js, consulte `node_modules/next/dist/docs/`, conforme o `AGENTS.md`.

---

## Fase 1: Fundação

**Objetivo:** projeto rodando no devcontainer com banco, login, cadastro e rotas protegidas.

### 1.1 Projeto e ferramentas

- [x] **T001** Criar o projeto Next.js 16.5 em JavaScript, com App Router e pasta `src/`, sem Tailwind.
  - Arquivos: `package.json`, `next.config.js`, `jsconfig.json`, `src/app/layout.js`
  - Atende: Constituição V
- [x] **T002** [P] Configurar ESLint e Prettier e criar os scripts `lint`, `lint:fix`, `format` e `format:check`.
  - Arquivos: `eslint.config.mjs`, `.prettierrc`, `.prettierignore`
- [x] **T003** [P] Configurar o Vitest e criar o script `test`, com as pastas `tests/unit` e `tests/integration`.
  - Arquivos: `vitest.config.mjs`
- [x] **T004** [P] Configurar o Playwright com Chromium e viewport de 360 px, e criar o script `test:e2e`.
  - Arquivos: `playwright.config.mjs`, `tests/e2e/`
  - Atende: RNF04
- [x] **T005** [P] Criar o `.gitignore`, com `.env*.local`, `.storage/`, `.next/` e `node_modules/`, e o `.env.example` com as variáveis da seção 9 do plano.
- [x] **T006** [P] Migrar o devcontainer para Docker Compose (ainda não validado com um rebuild do container):
  - serviço `app` com Node 24 e serviço `db` com `postgres:17` e volume;
  - corrigir o nome para `reembolso`;
  - trocar o `postCreateCommand` por `npm ci && npm run db:migrate`.
  - Arquivos: `.devcontainer/devcontainer.json`, `.devcontainer/docker-compose.yml`

### 1.2 Domínio base (testes primeiro)

- [x] **T007** [P] Escrever os testes de `dinheiro.js`:
  - `parseReais('1.234,56')` retorna `123456`;
  - `formatarReais(123456)` retorna `'R$ 1.234,56'`;
  - entradas inválidas, zero e negativos.
  - Arquivos: `tests/unit/dinheiro.test.js`
  - Atende: RNF03
- [x] **T008** [P] Escrever os testes de `datas.js`:
  - "hoje" e "no futuro" no fuso `America/Sao_Paulo`, incluindo a virada da meia-noite;
  - dias decorridos;
  - formatação `dd/mm/aaaa` e `HH:mm`.
  - Arquivos: `tests/unit/datas.test.js`
  - Atende: RNF05, CA15
- [x] **T009** Implementar `dinheiro.js` e `datas.js` até os testes passarem.
  - Arquivos: `src/lib/dominio/dinheiro.js`, `src/lib/dominio/datas.js`

### 1.3 Banco e autenticação

- [x] **T010** Configurar o Drizzle (conexão e drizzle-kit) e criar os scripts `db:generate` e `db:migrate`.
  - Arquivos: `src/lib/db/index.js`, `drizzle.config.mjs`
- [x] **T011** Configurar o Better Auth:
  - e-mail e senha;
  - adaptador Drizzle;
  - sessão de 7 dias renovada pelo uso;
  - cookie `HttpOnly`, `Secure` e `SameSite=Lax`;
  - exclusão de usuário habilitada.
  
  Depois, gerar as tabelas de autenticação e criar o handler da API.
  - Arquivos: `src/lib/auth.js`, `src/app/api/auth/[...all]/route.js`
  - Atende: RNF02
- [x] **T012** Definir o schema e a migração da tabela `pacientes`, com índice único parcial para o `titular`.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`
- [x] **T013** Criar o hook pós-cadastro do Better Auth, que cria o paciente Titular. Escrever antes o teste de integração.
  - O hook roda depois de criar o usuário, fora da transação dele. A criação é idempotente; a T025 garante o Titular também na DAL de pacientes.
  - Arquivos: `src/lib/auth.js`, `tests/integration/cadastro.test.js`
  - Atende: RF05
- [x] **T014** Implementar `verificarSessao()` na DAL, que retorna `{ usuarioId }` ou redireciona para `/entrar`.
  - Arquivos: `src/lib/dal/sessao.js`
  - Atende: RF03
- [x] **T015** Criar o `proxy.js` com a checagem otimista: sem cookie de sessão, redireciona para `/entrar`. As rotas `/entrar`, `/cadastro`, `/api/auth` e os arquivos estáticos ficam liberados.
  - Arquivos: `src/proxy.js`
  - Atende: RF03, CA01

### 1.4 Telas de acesso

- [x] **T016** [P] Criar a página de cadastro, com validação Zod, erros por campo e mensagem de e-mail duplicado.
  - Arquivos: `src/app/(publico)/cadastro/page.js`, `src/actions/conta.js`
  - Atende: RF01, CA02, RNF06
- [x] **T017** [P] Criar a página de login e a ação de sair.
  - Arquivos: `src/app/(publico)/entrar/page.js`, `src/actions/conta.js`
  - Atende: RF02
- [x] **T018** Criar o layout autenticado `(app)`:
  - navegação: Painel, Atendimentos, Encaminhamentos, Profissionais, Pacientes e Conta;
  - menu do usuário dentro de `<Suspense>`;
  - estilos base em CSS Modules, a partir do visual do `index.html`.
  
  Remover o `index.html` da raiz depois de levar o visual para o app.
  - Arquivos: `src/app/(app)/layout.js`, `src/app/globals.css`
- [x] **T019** Escrever os testes e2e de acesso: visitante redirecionado (CA01), e-mail duplicado (CA02), e o ciclo cadastro → login → logout.
  - Arquivos: `tests/e2e/acesso.spec.js`

**Checkpoint 1:** dentro do devcontainer, cadastro, login e logout funcionam; o Titular é criado; as rotas estão protegidas; lint e testes passam.

---

## Fase 2: Cadastros

**Objetivo:** pacientes, profissionais e encaminhamentos completos, incluindo o armazenamento de arquivos.

### 2.1 Armazenamento e validação de arquivos

- [x] **T020** [P] Escrever os testes de `arquivos.js`:
  - aceita PDF, PNG e JPEG pela assinatura dos bytes;
  - rejeita `.docx` renomeado para `.pdf`;
  - rejeita arquivos acima do limite (10 MB na época; 4 MB desde a T072).
  - Arquivos: `tests/unit/arquivos.test.js`
  - Atende: RF20, CA19
- [x] **T021** Implementar `arquivos.js`.
  - Arquivos: `src/lib/dominio/arquivos.js`
- [x] **T022** [P] Implementar o driver local de armazenamento (`salvar`, `ler`, `apagar`, `apagarPrefixo`) e o seletor que escolhe o driver por `STORAGE_DRIVER`. Escrever os testes de integração junto.
  - Arquivos: `src/lib/storage/index.js`, `src/lib/storage/local.js`, `tests/integration/storage-local.test.js`
- [x] **T023** [P] Implementar o driver S3, com a mesma interface, usando `@aws-sdk/client-s3`.
  - Ainda não testado contra um bucket real; validar ao definir a hospedagem (plan.md, seção 13).
  - Arquivos: `src/lib/storage/s3.js`

### 2.2 Pacientes

- [x] **T024** Escrever os testes de integração da DAL de pacientes:
  - criar e editar dependentes;
  - impedir a exclusão do Titular e de dependentes com atendimentos ou encaminhamentos;
  - usuário B não vê os pacientes do usuário A.
  - Arquivos: `tests/integration/pacientes.test.js`
  - Atende: RF06, RF07
- [x] **T025** Implementar a DAL e as Server Actions de pacientes. A listagem chama `criarTitular` (idempotente) para cobrir uma falha do hook de cadastro (T013).
  - Arquivos: `src/lib/dal/pacientes.js`, `src/actions/pacientes.js`
- [x] **T026** Criar as telas de pacientes: lista, novo e edição.
  - Arquivos: `src/app/(app)/pacientes/`
  - Atende: RF06

### 2.3 Profissionais

- [x] **T027** [P] Definir o schema e a migração de `profissionais`.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`
- [x] **T028** Escrever os testes de integração da DAL de profissionais:
  - CRUD;
  - inativos não aparecem na lista de escolha;
  - exclusão bloqueada quando há atendimentos (CA17; completado na fase 3);
  - isolamento entre usuários.
  - Arquivos: `tests/integration/profissionais.test.js`
  - Atende: RF08, RF10, RF11
- [x] **T029** Implementar a DAL e as Server Actions de profissionais.
  - Arquivos: `src/lib/dal/profissionais.js`, `src/actions/profissionais.js`
- [x] **T030** Criar as telas de profissionais:
  - lista com filtro Ativos/Inativos;
  - formulário com máscaras de telefone e de dinheiro;
  - link do WhatsApp (`https://wa.me/55…`).
  - Arquivos: `src/app/(app)/profissionais/`, `src/components/CampoDinheiro.js`, `src/components/CampoTelefone.js`
  - Atende: RF08, RF09, RF10, RNF06

### 2.4 Encaminhamentos

- [x] **T031** [P] Definir o schema e a migração de `encaminhamentos`, com `CHECK (valido_ate >= emitido_em)`.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`
  - Atende: RF13
- [x] **T032** Escrever os testes de integração da DAL de encaminhamentos:
  - criar com arquivo;
  - validade anterior à emissão é rejeitada;
  - situação vencido / vence em 15 dias / válido;
  - exclusão bloqueada quando há vínculo (CA09; completado na fase 3);
  - isolamento entre usuários.
  - Arquivos: `tests/integration/encaminhamentos.test.js`
  - Atende: RF12, RF13, RF15, RF16
- [x] **T033** Implementar a DAL e as Server Actions de encaminhamentos. A exclusão também apaga o arquivo depois do commit.
  - Arquivos: `src/lib/dal/encaminhamentos.js`, `src/actions/encaminhamentos.js`
- [x] **T034** Criar a rota de upload do arquivo do encaminhamento e a rota de download autenticado:
  - As rotas `/api/` ficam fora do `proxy.js`: o proxy limita o corpo a 10 MB (`proxyClientMaxBodySize`) e cortaria uploads no limite. Elas verificam a sessão por conta própria.
  - responde 404 para encaminhamentos de outro usuário;
  - envia `Cache-Control: private, no-store` e `nosniff`.
  - Arquivos: `src/app/api/encaminhamentos/route.js`, `src/app/api/encaminhamentos/[id]/arquivo/route.js`
  - Atende: RNF01
- [x] **T035** Criar as telas de encaminhamentos: lista com selo "vencido" ou "vence em N dias", filtro por paciente, novo com upload, e detalhe.
  - Arquivos: `src/app/(app)/encaminhamentos/`, `src/components/Upload.js`
  - Atende: RF12, RF15, RF21

- [x] **T035a** Teste e2e de layout: nenhuma tela com rolagem horizontal a 360 px (RNF04). Arquivo: `tests/e2e/layout.spec.js`. Novas telas devem entrar na lista.

**Checkpoint 2:** os três cadastros funcionam no celular (360 px); o arquivo do encaminhamento é enviado e baixado; acessar o arquivo de outro usuário retorna 404.

---

## Fase 3: Atendimentos e documentos

**Objetivo:** registrar sessões, anexar documentos (inclusive um documento em várias sessões) e vincular encaminhamentos.

- [x] **T036** Definir o schema e as migrações de `atendimentos`, `documentos` e `atendimento_documentos`:
  - `CHECK` dos valores;
  - índices da seção 4 do plano;
  - FKs com `NO ACTION` entre tabelas de domínio e `CASCADE` a partir de `user`.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`
  - Atende: RNF03
- [x] **T037** Escrever os testes de integração da DAL de atendimentos:
  - As sugestões de encaminhamento são uma função pura (`sugerirEncaminhamentos` em `dominio/encaminhamentos.js`), usada no formulário. A comparação sem acentos é feita na aplicação, sem a extensão `unaccent`. Além da validade, o encaminhamento precisa ter sido emitido até a data da sessão.
  - status inicial pela data (CA04, CA05);
  - valor sugerido pelo profissional (CA03);
  - paciente padrão é o Titular;
  - encaminhamento precisa ser do mesmo paciente;
  - sugestões de encaminhamento (mesmo paciente, válido na data, mesma especialidade, sem diferenciar acentos) (CA08, CA21);
  - edição bloqueada a partir de Aguardando reembolso (RF23);
  - completar os bloqueios de exclusão de CA09 e CA17;
  - isolamento entre usuários.
  - Arquivos: `tests/integration/atendimentos.test.js`
  - Atende: RF14, RF17, RF19, RF23
- [x] **T038** Implementar a DAL e as Server Actions de atendimentos: criar, editar, excluir enquanto Agendado ou Aguardando pagamento, vincular e desvincular encaminhamento, e as sugestões.
  - Arquivos: `src/lib/dal/atendimentos.js`, `src/actions/atendimentos.js`
- [x] **T039** Escrever os testes de integração da DAL de documentos:
  - Decisão: um documento exigido pode ser removido se houver outro do mesmo tipo no atendimento; o bloqueio vale para o último.
  - `documentosExigidos` já foi implementado em `status.js` (sem stub); a fase 4 completa o módulo com as transições.
  - um arquivo vinculado a vários atendimentos do mesmo profissional e paciente;
  - desvincular mantém os outros vínculos (CA20);
  - o arquivo é apagado quando fica sem vínculos;
  - a remoção é bloqueada quando o status exige o documento (RF22; a regra vem de `status.js`, da fase 4; por enquanto usar um stub);
  - isolamento entre usuários.
  - Arquivos: `tests/integration/documentos.test.js`
  - Atende: RF18, RF22, RF24, CA20
- [x] **T040** Implementar a DAL de documentos.
  - Arquivos: `src/lib/dal/documentos.js`
- [x] **T041** Criar a rota de upload de documento (`POST /api/documentos`):
  - um arquivo por requisição;
  - tamanho verificado pelo `Content-Length` e durante a leitura;
  - tipo verificado pela assinatura dos bytes;
  - o arquivo é gravado primeiro e o banco depois; se o banco falhar, o arquivo é apagado;
  - recebe a lista de `atendimento_ids`.
  
  Escrever também o teste de integração da rota (CA19).
  - Arquivos: `src/app/api/documentos/route.js`, `tests/integration/upload.test.js`
  - Atende: RF18, RF20, RF24, CA19
- [x] **T042** [P] Criar a rota de download de documento, por streaming autenticado, com 404 para documentos de outro usuário.
  - Arquivos: `src/app/api/documentos/[id]/route.js`
  - Atende: RF22, RNF01
- [x] **T043** Criar as telas de atendimentos:
  - novo e editar: paciente, profissional ativo, data/hora, valor sugerido e encaminhamento sugerido, com aviso de vencido;
  - detalhe: dados, encaminhamento, documentos por tipo, e "Anexar" → tipo → arquivo em até 3 toques;
  - ao anexar, opção "aplicar também a" outras sessões do mesmo profissional e paciente.
  - Arquivos: `src/app/(app)/atendimentos/novo/`, `src/app/(app)/atendimentos/[id]/`, `src/app/(app)/atendimentos/[id]/editar/`
  - Atende: RF17–RF24, RNF04, CA03, CA08
- [x] **T044** Escrever os testes e2e:
  - registrar um atendimento com valor sugerido (CA03);
  - status inicial Agendado ou Aguardando pagamento (CA04, CA05);
  - anexar um PDF pelo celular;
  - erro de tamanho e de formato (CA19);
  - aviso de encaminhamento vencido (CA08).
  - Arquivos: `tests/e2e/atendimentos.spec.js`

**Checkpoint 3:** é possível registrar uma sessão, anexar comprovante e recibo, aplicar um recibo a várias sessões e vincular um encaminhamento, tudo no celular.

---

## Fase 4: Etapas do reembolso

**Objetivo:** máquina de estados, transições individuais e em lote, e desfazer.

- [x] **T045** Escrever os testes de `status.js`, cobrindo todas as transições da seção 5.1 do plano:
  - pré-requisitos e mensagens: "falta o comprovante de pagamento" (CA06), protocolo obrigatório (CA10);
  - encaminhamento não bloqueia (CA07);
  - valor reembolsado entre 1 centavo e o valor pago (CA13);
  - instantâneo de desfazer de cada transição; desfazer `creditar` (CA16); desfazer `reenviar` devolve o protocolo; `reenviar` limpa o protocolo (CA14);
  - transições inválidas, como Agendado → Reembolsado;
  - `documentosExigidos(status)`, usado pelo RF22.
  - Arquivos: `tests/unit/status.test.js`
  - Atende: RF25–RF30, CA06, CA07, CA10, CA13, CA14, CA16
- [x] **T046** Implementar `status.js`: `TRANSICOES`, `verificarTransicao`, `aplicarTransicao` (que retorna as novas colunas e o instantâneo), `desfazer` e `documentosExigidos`. Trocar o stub da T039 por `documentosExigidos`.
  - Feito: `documentosExigidos` já existia desde a T039. Entraram também `acoesPossiveis` e `pendenciasDaAcao` (o que falta além dos campos do formulário, para a tela) e `resumoReembolso` em `dinheiro.js` (CA12).
  - Arquivos: `src/lib/dominio/status.js`, `src/lib/dal/documentos.js`
- [x] **T047** Escrever os testes de integração das transições na DAL:
  - transição individual grava as colunas e o `desfazer`;
  - desfazer restaura o estado anterior e zera o `desfazer`;
  - lote com 4 atendimentos e o mesmo protocolo (CA11);
  - lote misto: os válidos avançam e os inválidos voltam com o motivo;
  - lote só com atendimentos no mesmo status;
  - valor reembolsado sugerido (último do mesmo profissional, ou o valor pago);
  - diferença e percentual reembolsado (CA12).
  - Arquivos: `tests/integration/transicoes.test.js`
  - Atende: RF26, RF27, RF30, RF31, CA11, CA12
- [x] **T048** Implementar as transições na DAL (individual, lote e desfazer, numa transação) e as Server Actions.
  - Arquivos: `src/lib/dal/atendimentos.js`, `src/actions/status.js`, `src/lib/validacao/status.js`
  - Decisão: o valor reembolsado sugerido nunca passa do valor pago do atendimento.
- [x] **T049** Criar a interface de etapas no detalhe do atendimento:
  - só aparecem as ações possíveis;
  - o que falta é mostrado em lista;
  - formulários de protocolo, crédito (com valor sugerido) e negativa;
  - "Desfazer última mudança";
  - diferença e percentual quando o reembolso é parcial.
  - Arquivos: `src/app/(app)/atendimentos/[id]/`, `src/components/AcoesStatus.js`
  - Atende: RF25–RF30, CA12
- [x] **T050** Criar a seleção em lote na lista de atendimentos: marcar vários do mesmo status, escolher a ação, informar os dados comuns e ver o resumo de quais avançaram e quais foram pulados.
  - Decisão: "Cancelar" fica fora do lote; continua um a um, no detalhe, com confirmação.
  - Arquivos: `src/app/(app)/atendimentos/page.js`, `src/components/SelecaoLote.js`
  - Atende: RF31, CA11
- [x] **T051** Escrever o teste e2e do ciclo completo: Aguardando pagamento → bloqueio sem comprovante (CA06) → anexar → … → Reembolsado parcial → desfazer.
  - Arquivos: `tests/e2e/etapas.spec.js`
  - Atende: CA06, CA12, CA16

**Checkpoint 4:** um atendimento percorre todas as etapas, incluindo Negado → reenviar, Cancelado e desfazer; o lote funciona.

---

## Fase 5: Painel e consulta

**Objetivo:** ver pendências e quanto há a receber.

- [x] **T052** Escrever os testes de integração da DAL do painel:
  - quantidade e valor por grupo de pendência;
  - lista de Aguardando reembolso com protocolo e dias, da mais antiga para a mais recente (CA15);
  - total a receber;
  - reembolsado no mês e no ano, pela data do crédito;
  - encaminhamentos que vencem em 15 dias;
  - isolamento entre usuários.
  - Arquivos: `tests/integration/painel.test.js`
  - Atende: RF32–RF34, CA15
- [x] **T053** Implementar a DAL do painel com agregações em SQL.
  - Arquivos: `src/lib/dal/painel.js`
- [x] **T054** Criar a tela do painel: cartões por pendência (cada um leva à lista filtrada), lista de protocolos com dias decorridos, totais e encaminhamentos a vencer.
  - Arquivos: `src/app/(app)/page.js`
  - Atende: RF32–RF34
- [x] **T055** Escrever os testes de integração e implementar a listagem com filtros (status, paciente, profissional e período) pelos `searchParams` (com `await`), ordenada da sessão mais recente, com total pago e total reembolsado dos itens filtrados.
  - Arquivos: `src/lib/dal/atendimentos.js`, `src/lib/validacao/filtros.js`, `tests/integration/lista.test.js`
  - Decisão: o período usa o dia inteiro em São Paulo; filtros inválidos na URL são ignorados. Os totais vêm de `totaisAtendimentos`, com a mesma condição da lista.
  - Atende: RF35, RF36
- [x] **T056** Criar a tela da lista com os filtros, as colunas do RF35, o selo de reembolso parcial e a integração com a seleção em lote da T050.
  - Arquivos: `src/app/(app)/atendimentos/page.js`, `src/components/FiltrosAtendimentos.js`
  - Decisão: no celular, os filtros ficam recolhidos e abrem sozinhos quando há algum ativo.
  - Atende: RF35, RF36
- [x] **T057** Escrever o teste e2e com dependente: cadastrar a filha Ana, registrar uma sessão para ela, ver só os encaminhamentos de Ana e filtrar a lista por Ana (CA21).
  - Arquivos: `tests/e2e/dependentes.spec.js`
  - Inclui também o e2e dos cartões do painel levando à lista filtrada.
  - Atende: CA21

**Checkpoint 5:** o painel mostra os valores corretos e a lista filtra; os critérios CA15 e CA21 passam.

---

## Fase 6: Conta e privacidade

**Objetivo:** exclusão de conta e garantia de isolamento entre usuários.

- [x] **T058** Escrever os testes de integração da exclusão de conta:
  - confirmação por senha;
  - o banco fica sem nenhuma linha do usuário;
  - nenhum arquivo sob `usuarios/{id}/`;
  - outro usuário não é afetado.
  - Arquivos: `tests/integration/excluir-conta.test.js`
  - Atende: RF04, CA22
- [x] **T059** Implementar `excluirConta`: exclusão pelo Better Auth (cascata a partir de `user`) e depois `storage.apagarPrefixo`. Se a limpeza de arquivos falhar, o erro vai para o log sem dados pessoais.
  - Arquivos: `src/lib/dal/conta.js`, `src/actions/conta.js`
  - Decisão: a DAL recusa senha vazia, porque o `deleteUser` do Better Auth aceitaria uma sessão recente sem senha.
  - Atende: RF04
- [x] **T060** [P] Criar o script `storage:limpar-orfaos`, que remove os prefixos de usuários que não existem mais.
  - Arquivos: `scripts/limpar-orfaos.mjs`, `src/lib/storage/orfaos.js`, `src/lib/storage/driver.js`
  - Os drivers ganharam `listarUsuarios()`. A escolha do driver saiu para `driver.js`, sem `server-only`, para o script rodar direto no Node.
- [x] **T061** [P] Criar a tela da conta: dados do usuário e "Excluir conta", com aviso, confirmação por senha e saída da sessão.
  - Arquivos: `src/app/(app)/conta/page.js`
  - Atende: RF04
- [x] **T062** Escrever o teste de varredura de isolamento:
  - cria os usuários A e B com dados completos;
  - chama todas as funções exportadas da DAL e todas as rotas de API como A, usando os IDs de B;
  - espera "não encontrado" ou lista vazia em todos os casos.
  
  O teste deve falhar se uma nova função da DAL não estiver coberta.
  - Arquivos: `tests/integration/isolamento.test.js`
  - Também falha se uma rota de API não tiver caso. Levou `apagarDocumentosOrfaos` a filtrar por usuário.
  - Atende: RNF01, CA18
- [x] **T063** Escrever os testes e2e de privacidade: URL de atendimento ou recibo de outro usuário retorna 404 (CA18); depois da exclusão de conta, o login falha e o arquivo não pode mais ser baixado (CA22).
  - Arquivos: `tests/e2e/privacidade.spec.js`
  - Atende: CA18, CA22
- [x] **T064** Fazer a revisão de LGPD e segurança:
  - nenhum log com nome, e-mail, protocolo ou conteúdo de arquivo;
  - cabeçalhos dos downloads;
  - cookies;
  - `.storage/` fora do git;
  - nenhum arquivo em `public/`.
  
  Registrar o resultado no PR.
  - Resultado: [`revisao-seguranca.md`](./revisao-seguranca.md).
  - Atende: Constituição II, RNF01, RNF02

**Checkpoint 6 (MVP):** todos os critérios CA01–CA22 têm testes passando; lint, formatação, testes unitários, de integração e e2e estão verdes; a revisão de segurança está registrada.

---

## Tarefas transversais

- [x] **T065** [P] Fazer a revisão de acessibilidade das telas: navegação por teclado, rótulos, `aria-describedby` nos erros e contraste.
  - Resultado (2026-12-14):
    - axe-core (WCAG 2.1 AA e boas práticas) em 19 telas e estados: com dados, com erros de formulário e com o lote aberto. Única violação: o contraste do selo neutro (4,38:1), corrigido para 5,2:1.
    - Teclado: anexar, avançar etapa, filtros e lote funcionam só com teclado. Dois problemas de foco foram corrigidos: ao abrir "Anexar", o foco vai para o primeiro tipo (e volta ao botão ao fechar); depois de mudar o status, o foco vai para o título "Etapas do reembolso" e o novo status é anunciado pelo selo do cabeçalho (`role="status"`). Há asserções de foco nos e2e.
    - Erros: todos os campos usam `Campo`, com `aria-invalid` e `aria-describedby`.
    - O axe rodou numa verificação manual, sem virar teste permanente: o `axe-core` só existe como dependência indireta do ESLint.
  - Atende: RNF06
- [x] **T066** [P] Atualizar o `README.md`: como rodar no devcontainer, variáveis de ambiente, scripts e links para `specs/`.

## Fase 7: Hospedagem (Vercel + Supabase)

**Objetivo:** rodar em produção na Vercel com o Postgres e o Storage do Supabase, sem expor dados pela API do Supabase. Ver o plano, seção 14.

- [x] **T067** Escrever o teste de integração que falha se alguma tabela do schema `public` estiver sem RLS.
  - Arquivos: `tests/integration/rls.test.js`
  - Atende: RNF01
- [x] **T068** Ligar o RLS em todas as tabelas (`.enableRLS()` no schema, com a migração gerada) e criar a migração que revoga os privilégios de `anon` e `authenticated` no `public`, só quando esses papéis existem.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`
  - Validado num Postgres com os papéis e os privilégios padrão do Supabase: `anon` recebe "permission denied"; com o `GRANT` devolvido, vê 0 linhas; o app continua lendo.
  - Atende: RNF01
- [x] **T069** Configurar a conexão para o Supabase: `ssl: { ca }` a partir de `DATABASE_CA_CERT` (removendo os parâmetros `ssl*` da URL) e pool de 1 conexão na Vercel. Escrever os testes da configuração.
  - Arquivos: `src/lib/db/config.js`, `src/lib/db/index.js`, `tests/unit/db-config.test.js`
- [x] **T070** No driver S3, não enviar `ServerSideEncryption` nem `IfNoneMatch` quando houver `S3_ENDPOINT`. Escrever os testes.
  - Arquivos: `src/lib/storage/s3.js`, `tests/unit/storage-s3.test.js`
- [x] **T071** Documentar a configuração: `.env.example`, `README.md` (passo a passo do Supabase e da Vercel) e a revisão de segurança.
  - Arquivos: `.env.example`, `README.md`, `specs/001-controle-reembolsos/revisao-seguranca.md`

**Checkpoint 7:** lint, formatação e testes verdes; o deploy da Vercel passa. A validação contra um projeto Supabase real depende das credenciais e é feita por quem publica.

## Fase 8: Arquivos no banco e limite de 4 MB

**Objetivo:** guardar os arquivos no próprio Postgres e caber no limite de requisição da Vercel. Ver a spec, RF20 e a revisão 6, e o plano, seções 6 e 14.

- [x] **T072** Reduzir o limite para 4 MB (RF20) no domínio, nas rotas e nas mensagens, com uma única mensagem compartilhada. Atualizar os testes de unidade, integração e e2e (CA19).
  - Arquivos: `src/lib/dominio/arquivos.js`, `src/lib/http/arquivos.js`, `src/app/api/`, `src/components/Upload.js`, `tests/`
  - Atende: RF20, CA19
- [x] **T073** Escrever os testes de integração do driver `banco`: salvar, ler por streaming, nunca sobrescrever, apagar, apagar por prefixo, listar usuários e cascata a partir de `user`.
  - Arquivos: `tests/integration/storage-banco.test.js`
- [x] **T074** Criar a tabela `arquivos` (com RLS) e o driver `banco`. Escolhê-lo por `STORAGE_DRIVER=banco`. O script de órfãos não tem o que limpar nesse driver.
  - Arquivos: `src/lib/db/schema.js`, `drizzle/`, `src/lib/storage/banco.js`, `src/lib/storage/index.js`, `scripts/limpar-orfaos.mjs`
- [x] **T075** Reduzir fotos no navegador antes do envio (lado maior de até 2000 px, JPEG 0,85), no anexo de documentos e no encaminhamento. Escrever o e2e: uma foto PNG de mais de 4 MB é aceita depois de reduzida.
  - Arquivos: `src/lib/cliente/imagem.js`, `src/app/(app)/atendimentos/[id]/AnexarDocumentos.js`, `src/app/(app)/encaminhamentos/novo/FormularioNovoEncaminhamento.js`, `tests/e2e/`
  - Atende: RF20, RF21
- [x] **T076** Atualizar `.env.example`, `README.md` (produção sem Storage) e a revisão de segurança.

**Checkpoint 8:** lint, formatação e todos os testes verdes; em produção, só o Postgres do Supabase.

## Cobertura dos critérios de aceite

| CA | Tarefas | CA | Tarefas |
| --- | --- | --- | --- |
| CA01 | T015, T019 | CA12 | T045, T047, T049, T051 |
| CA02 | T016, T019 | CA13 | T045 |
| CA03 | T037, T043, T044 | CA14 | T045 |
| CA04 | T037, T044 | CA15 | T008, T052 |
| CA05 | T037, T044 | CA16 | T045, T051 |
| CA06 | T045, T051 | CA17 | T028, T037 |
| CA07 | T045 | CA18 | T062, T063 |
| CA08 | T037, T043, T044 | CA19 | T020, T041, T044 |
| CA09 | T032, T037 | CA20 | T039 |
| CA10 | T045 | CA21 | T037, T057 |
| CA11 | T047, T050 | CA22 | T058, T063 |
