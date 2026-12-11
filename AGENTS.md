# reembolso

Aplicação para auxiliar o controle de solicitação de reembolso, construída com o auxílio de agentes de IA.

## Stack

- Next.js 16 (App Router) — versão com breaking changes; consulte `node_modules/next/dist/docs/` antes de escrever código (ver seção "This is NOT the Next.js you know" abaixo).
- React 19
- JavaScript (sem TypeScript)

## Spec-Driven Development

O projeto segue SDD no estilo Spec Kit. Antes de implementar qualquer coisa, leia `specs/constitution.md` e a spec da feature em `specs/NNN-nome/` (`spec.md` → `plan.md` → `tasks.md`). Nenhum código de feature é escrito sem spec aprovada.

## Comandos

- `npm run dev` — servidor de desenvolvimento
- `npm run build` — build de produção
- `npm start` — servir o build de produção
- `npm run lint` / `npm run lint:fix` — verificar / corrigir com o ESLint
- `npm run format` / `npm run format:check` — formatar / verificar com o Prettier

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
