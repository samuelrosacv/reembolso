# Constituição do projeto reembolso

Princípios que valem para todas as features. Specs, planos e tarefas devem respeitá-los; qualquer exceção precisa ser justificada no `plan.md` da feature.

## I. Spec antes de código

Toda feature nasce em `specs/NNN-nome-da-feature/` e segue o fluxo:

1. `spec.md`: **o quê** e **por quê**, sem decisões técnicas.
2. `plan.md`: **como**, com stack, modelo de dados, rotas e trade-offs.
3. `tasks.md`: passos pequenos, ordenados e verificáveis.
4. Implementação.

Nenhum código de feature é escrito antes de a spec estar aprovada. Dúvidas em aberto ficam marcadas como `[NEEDS CLARIFICATION: ...]` e precisam ser resolvidas antes do plano.

## II. Os dados são do usuário

- Cada usuário só vê e altera os próprios dados. Isso vale para todas as consultas e todos os arquivos.
- Os documentos contêm dados sensíveis de saúde (LGPD, art. 11): recibos com CPF e CID, encaminhamentos e laudos. Arquivos nunca ficam acessíveis por URL pública. O acesso é sempre autenticado, por links temporários ou streaming.
- Nenhum dado pessoal ou de saúde vai para logs ou para serviços de terceiros sem necessidade explícita.

## III. Dinheiro é exato

- Valores monetários são guardados como inteiros em centavos, nunca como ponto flutuante.
- A moeda padrão é BRL. Valores são exibidos no formato `pt-BR` (ex.: `R$ 1.234,56`).

## IV. Simplicidade

- Use a solução mais simples que atenda à spec. Abstrações e dependências novas precisam de justificativa no plano.
- O que não está na spec fica de fora.

## V. Stack e convenções

- Next.js 16 (App Router), React 19, JavaScript (sem TypeScript), conforme o `AGENTS.md`.
- ESLint e Prettier precisam passar antes de qualquer commit.
- Interface e mensagens em português do Brasil.

## VI. Verificável

- Cada requisito funcional da spec tem critérios de aceite testáveis.
- Cada tarefa em `tasks.md` aponta os requisitos que atende.
