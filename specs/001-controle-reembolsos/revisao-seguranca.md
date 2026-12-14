# Revisão de LGPD e segurança: feature 001 (T064)

- **Data:** 2026-12-14
- **Escopo:** código da branch `feat/001-controle-reembolsos` ao fim da fase 6.
- **Referências:** Constituição II, RNF01, RNF02 e plano, seções 6 e 7.

## Resultado

| Item | Situação | Evidência |
| --- | --- | --- |
| Logs sem dados pessoais | OK | Só há dois logs no código. A falha na limpeza de arquivos da exclusão de conta registra só o tipo e o código do erro, sem mensagem, id, nome ou e-mail (teste em `excluir-conta.test.js`). O script de órfãos registra só a contagem. Nenhum log tem nome, e-mail, protocolo ou conteúdo de arquivo. |
| Cabeçalhos dos downloads | OK | `respostaDeArquivo`: `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline` com nome codificado (RFC 5987) e `Content-Type` vindo da assinatura dos bytes, não do que o navegador enviou. |
| Acesso a arquivos | OK | Só por streaming autenticado. Para documento de outro usuário, a resposta é 404, sem diferença para um id inexistente (`isolamento.test.js` e `privacidade.spec.js`, CA18). |
| Isolamento entre usuários | OK | A varredura chama todas as funções exportadas da DAL e todas as rotas de API com os ids de outro usuário e compara os dados dele antes e depois. Ela falha quando surge uma função ou rota sem caso; isso foi confirmado injetando um vazamento de propósito. |
| Exclusão de conta | OK | A senha é sempre exigida: o Better Auth aceitaria uma sessão recente sem ela, então a DAL recusa senha vazia. O banco fica sem linhas do usuário e o armazenamento sem `usuarios/{id}/` (CA22). Se a limpeza de arquivos falhar, `npm run storage:limpar-orfaos` remove as sobras. |
| Senhas e sessões | OK | Hash do Better Auth (scrypt), com 8 a 128 caracteres. Sessões no banco, expiram em 7 dias e são renovadas pelo uso (RNF02). |
| Cookies | OK, com condição | `HttpOnly` e `SameSite=Lax`. `Secure` e o prefixo `__Secure-` dependem de `BETTER_AUTH_URL` começar com `https://`. **Em produção, a URL tem de ser https.** |
| `.storage/` fora do git | OK | `/.storage/` e `/.storage-test/` estão no `.gitignore`, assim como `.env*` (exceto `.env.example`). Nenhum deles está versionado. |
| Nada em `public/` | OK | A pasta `public/` não existe. Os arquivos ficam em `STORAGE_DIR`, na tabela `arquivos` do Postgres (produção) ou num bucket privado. |
| Chaves de arquivo | OK | `usuarios/{id}/{uuid}`: o nome original fica só no banco. A chave é validada contra path traversal. |
| Uploads | OK | O tipo é conferido pela assinatura (PDF, JPG ou PNG) e o tamanho pelo `Content-Length` e na leitura (CA19). |

## Hospedagem: Vercel + Supabase (adendo de 2026-12-14, plano, seção 14)

| Item | Situação | Evidência |
| --- | --- | --- |
| API de dados do Supabase | OK | RLS ligado e sem políticas em todas as tabelas, mais a revogação dos privilégios de `anon` e `authenticated` (inclusive os padrões). Validado num Postgres com esses papéis e os privilégios padrão do Supabase: `anon` recebe "permission denied" e, mesmo com o `GRANT` devolvido, vê 0 linhas. O app (dono) continua lendo. `rls.test.js` falha se uma tabela nova vier sem RLS. |
| SSL do banco | OK | Com `DATABASE_CA_CERT`, a conexão usa `rejectUnauthorized: true` e a CA do Supabase. Os parâmetros `ssl*` da URL são ignorados, para não enfraquecer a verificação. |
| Arquivos no banco | OK | Tabela `arquivos` com RLS, sem acesso de `anon`/`authenticated`, dona = `user` com `ON DELETE CASCADE`: a exclusão de conta apaga os arquivos no mesmo `DELETE`. A criptografia em repouso é a do disco do Supabase. Testes em `storage-banco.test.js`. |
| Limite de upload | OK | 4 MB por arquivo, abaixo dos 4,5 MB da Vercel. Fotos reduzidas no navegador; o servidor valida tipo pelos bytes e tamanho de todo jeito. |
| Driver S3 (alternativa) | OK | Só envia `ServerSideEncryption` e `If-None-Match` na AWS, porque provedores compatíveis rejeitam os cabeçalhos. |

## Pendências para a publicação

1. `BETTER_AUTH_URL` com `https://` e um `BETTER_AUTH_SECRET` aleatório só de produção.
2. Acompanhar o espaço do banco, que agora guarda os arquivos.
3. Conferir o Security Advisor do Supabase depois das migrações.
4. Só se o driver for `local` ou `s3`: rodar `storage:limpar-orfaos` de vez em quando (no `banco` não há órfãos).

## Melhorias consideradas e deixadas de fora

- **`Content-Security-Policy: sandbox` nos downloads:** isolaria ainda mais o conteúdo aberto `inline`. Fica de fora porque o visualizador de PDF do Chrome não abre em contexto sandbox, e os tipos aceitos (PDF, JPG e PNG) já são validados pela assinatura.
