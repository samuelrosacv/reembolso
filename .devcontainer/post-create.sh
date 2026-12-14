#!/usr/bin/env bash
# Prepara o ambiente depois que o devcontainer é criado.
set -euo pipefail

npm ci

# Cria os arquivos de ambiente na primeira vez, com um segredo aleatório.
if [ ! -f .env.local ]; then
  cp .env.example .env.local
  sed -i "s|DATABASE_URL=.*|DATABASE_URL=postgresql://reembolso:reembolso@db:5432/reembolso|" .env.local
  sed -i "s|troque-por-um-segredo-aleatorio|$(openssl rand -base64 32)|" .env.local
fi
if [ ! -f .env.test ]; then
  sed -e 's|/reembolso$|/reembolso_test|' \
      -e 's|BETTER_AUTH_URL=.*|BETTER_AUTH_URL=http://localhost:3100|' \
      -e 's|STORAGE_DIR=.*|STORAGE_DIR=./.storage-test|' .env.local > .env.test
fi

npm run db:migrate
npx playwright install --with-deps chromium
