# Multi-stage build for Nexium RPG Discord Bot
# 1. Builder stage compiles TypeScript
# 2. Production stage runs compiled JS with a minimal set of deps

ARG NODE_VERSION=18-alpine
FROM node:${NODE_VERSION} AS base
LABEL org.opencontainers.image.source="https://example.com/nexium-rpg" \
      org.opencontainers.image.description="Nexium RPG Discord Bot"

# Enable corepack (pnpm) in modern Node images
RUN corepack enable

WORKDIR /app

# Install dependencies separately to maximize layer caching
COPY server/package.json server/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy the rest of the source
COPY server/ ./

# Generate Prisma client & build
RUN pnpm prisma generate && pnpm run build

# Production image
FROM node:${NODE_VERSION} AS prod
ENV NODE_ENV=production
WORKDIR /app
RUN corepack enable

# Copy only necessary artifacts
COPY --from=base /app/package.json ./
COPY --from=base /app/pnpm-lock.yaml ./
COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/dist ./dist
COPY --from=base /app/prisma ./prisma
COPY --from=base /app/.env.example ./.env.example
COPY server/docker/entrypoint.sh ./entrypoint.sh

# Non-root user (node user exists in official image)
USER node

# Expose nothing (Discord bot initiates outbound only) but keep for metrics if added
EXPOSE 3000

ENTRYPOINT ["/bin/sh", "./entrypoint.sh"]
