# =============================================================================
# Gia Pha OS — Multi-stage Dockerfile for production deployment
# =============================================================================

# ---------------------------------------------------------------------------
# Stage 1: Install dependencies
# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps

RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@10.31.0 --activate

WORKDIR /app

# Copy dependency manifests first for better layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN mkdir -p packages/types packages/api-client
COPY packages/types/package.json packages/types/
COPY packages/api-client/package.json packages/api-client/

RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Stage 2: Build the Next.js application
# ---------------------------------------------------------------------------
FROM node:22-alpine AS builder

RUN corepack enable && corepack prepare pnpm@10.31.0 --activate

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy all source files (exclude apps/web which was consolidated to root)
COPY . .

# Generate Prisma client (mirrors the prebuild script)
RUN cd apps/api && npx prisma generate

# Build Next.js with standalone output for Docker
ENV DOCKER_BUILD=1
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_APP_VERSION
ARG NEXT_PUBLIC_API_URL

RUN pnpm build --webpack

# ---------------------------------------------------------------------------
# Stage 3: Production runner (minimal image)
# ---------------------------------------------------------------------------
# Speech recognition on the device (TinyASR): fetched pinned and checked, in a stage of its own so that
# a build of the app reuses it.
FROM node:22-bookworm-slim AS tinyasr
RUN apt-get update && apt-get install -y ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY scripts/fetch-tinyasr.sh /fetch-tinyasr.sh
RUN sh /fetch-tinyasr.sh /out && mkdir -p /out/tinyasr

FROM node:22-bookworm-slim AS runner

RUN apt-get update && apt-get install -y ca-certificates curl tesseract-ocr-vie && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy standalone output with correct ownership (avoids slow chown -R)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=tinyasr --chown=nextjs:nodejs /out/tinyasr ./public/tinyasr

# Copy Prisma generated client (needed at runtime)
COPY --from=builder --chown=nextjs:nodejs /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Copy i18n messages (needed for next-intl)
COPY --from=builder --chown=nextjs:nodejs /app/messages ./messages

# Startup script: run Prisma schema sync then start server
RUN npm install -g prisma@5.22.0 2>&1 | tail -3 && \
    chmod -R a+rX /usr/local/lib/node_modules && \
    chmod -R a+rX /usr/local/bin

# sharp native binding for the runner's glibc (bookworm): the deps/builder
# stages are Alpine (musl), so the standalone output bundles the musl sharp
# binding, which cannot load here and breaks all image uploads. Install the
# glibc variants in a scratch dir (npm cannot resolve the pnpm standalone
# tree) and copy them into place, at the versions the installed sharp asks for.
COPY --from=builder /app/node_modules/sharp/package.json /tmp/sharp.json
RUN mkdir -p /tmp/sharpfix && cd /tmp/sharpfix && npm init -y >/dev/null 2>&1 && \
    npm install --ignore-scripts $(node -p "const d = require('/tmp/sharp.json').optionalDependencies; ['@img/sharp-linux-x64', '@img/sharp-libvips-linux-x64'].map((n) => n + '@' + d[n]).join(' ')") && \
    mkdir -p /app/node_modules/@img && cp -r /tmp/sharpfix/node_modules/@img/. /app/node_modules/@img/ && \
    rm -rf /tmp/sharpfix /tmp/sharp.json && chmod -R a+rX /app/node_modules/@img

# Migrations applied on start, in name order
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.9.0_schema_alignment.sql /app/migrations/01_v2.9.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.10.0_family_notifications.sql /app/migrations/02_v2.10.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.11.0_payment_orders.sql /app/migrations/03_v2.11.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.17.0_family_history.sql /app/migrations/04_v2.17.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.20.0_family_channels.sql /app/migrations/05_v2.20.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.26.0_person_proposals.sql /app/migrations/06_v2.26.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.27.0_notices_and_assistant.sql /app/migrations/07_v2.27.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.28.0_visits.sql /app/migrations/08_v2.28.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.29.0_grave_care.sql /app/migrations/09_v2.29.0.sql
COPY --from=builder --chown=nextjs:nodejs /app/docs/migrations/v2.30.0_payments.sql /app/migrations/10_v2.30.0.sql

COPY <<"STARTUP" /app/startup.sh
#!/bin/sh
set -e

echo "Running Prisma schema sync..."
cd /app/apps/api
# Never drop columns or tables on a normal start: a schema change that would
# lose data stops the container instead. After taking a backup, start once with
# DB_PUSH_ACCEPT_DATA_LOSS=true to allow it.
FLAGS=""
# An existing database first gets the SQL migrations: they move data that a
# schema sync cannot. Each is idempotent. A new database has nothing to move.
if echo 'SELECT 1 FROM families LIMIT 1;' | HOME=/tmp prisma db execute --stdin --schema=prisma/schema.prisma >/dev/null 2>&1; then
  for FILE in /app/migrations/*.sql; do
    echo "Applying $(basename "$FILE")..."
    HOME=/tmp prisma db execute --file "$FILE" --schema=prisma/schema.prisma
  done
fi
if [ "$DB_PUSH_ACCEPT_DATA_LOSS" = "true" ]; then FLAGS="--accept-data-loss"; fi
if ! HOME=/tmp prisma db push $FLAGS --skip-generate --schema=prisma/schema.prisma; then
  echo "Schema sync failed; the application was not started. If the message above"
  echo "warns about data loss, back up the database and see docs/OPERATIONS.md."
  exit 1
fi
cd /app
echo "Starting application..."
exec node server.js
STARTUP
RUN chmod +x /app/startup.sh

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -fsS http://localhost:3000/api/health/live || exit 1

CMD ["/app/startup.sh"]
