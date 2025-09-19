#!/bin/sh
set -e

echo "[entrypoint] Starting Nexium RPG Bot in $NODE_ENV mode"

if [ -f ./prisma/schema.prisma ]; then
  echo "[entrypoint] Running prisma generate"
  pnpm prisma generate
fi

if [ "$RUN_MIGRATIONS" = "true" ]; then
  echo "[entrypoint] Applying database migrations"
  pnpm prisma migrate deploy || echo "[entrypoint] Migration deploy failed (continuing)"
fi

if [ "$RUN_SEED" = "true" ]; then
  echo "[entrypoint] Seeding database"
  pnpm prisma:seed || echo "[entrypoint] Seed failed (continuing)"
fi

# Start bot
echo "[entrypoint] Launching bot"
node dist/index.js
