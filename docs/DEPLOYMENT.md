# Production Deployment Guide

Gia Phả OS supports self-hosted Docker deployment with PostgreSQL, MinIO, Redis, Caddy, and local JWT authentication. This guide is the operational runbook for that mode.

## Prerequisites

- Docker Engine with Docker Compose v2
- A public DNS record for the production hostname pointing at the server
- Ports TCP 80 and TCP/UDP 443 reachable from the internet
- `pg_dump`, `pg_restore`, and MinIO Client (`mc`) on the production host for backup and restore operations

## Configure production environment

1. Copy `.env.production.example` to `.env` on the production host.
2. Replace every placeholder with a unique secret.
3. Set `CADDY_SITE_ADDRESS` to the DNS hostname only, such as `genealogy.example.com`. Do not include `https://`, a path, or a port.
4. Set `NEXT_PUBLIC_SITE_URL` and `API_CORS_ALLOWED_ORIGINS` to the matching HTTPS origin.
5. Keep `MINIO_ENDPOINT=http://127.0.0.1:9000`. Compose publishes MinIO only on loopback so host-side backup commands can access it without exposing it publicly.

Generate required secrets with `openssl rand -hex 32`. Do not reuse placeholder values. `AI_CONFIG_SECRET` encrypts per-family AI and OCR provider credentials; retain it securely because rotating it makes existing encrypted credentials unreadable until reconfigured.

## First deployment

```bash
cp .env.production.example .env
# edit .env
docker compose -f docker-compose.yml config --quiet
docker compose -f docker-compose.yml up -d --build
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml logs -f app
```

Caddy receives `CADDY_SITE_ADDRESS` directly from Compose and requests TLS for that hostname. If Caddy cannot obtain a certificate, verify DNS, inbound firewall rules, and that no other process owns ports 80 or 443.

Verify the app and storage path after startup:

```bash
curl --fail --show-error https://genealogy.example.com/
curl --fail --show-error https://genealogy.example.com/storage/avatars/
docker compose -f docker-compose.yml exec postgres pg_isready -U giapha -d giapha_os
```

The application startup runs `prisma db push`; failure stops the app container. Treat a restarting or exited app container as a deployment failure and inspect its logs before retrying.

## Upgrade and database migration

1. Create and verify a backup before changing containers.
2. Pull the intended tagged release or reviewed commit.
3. Review every SQL file in `docs/migrations/` for the target release.
4. For the refresh token release, execute `docs/migrations/v2.6.0_refresh_tokens.sql` against the production database before deploying application code that depends on `refresh_tokens`.
5. Rebuild and restart the stack.
6. Verify login, refresh, logout, a storage upload, and cron health.

Example migration command:

```bash
set -a && source .env && set +a
docker compose -f docker-compose.yml exec -T postgres \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < docs/migrations/v2.6.0_refresh_tokens.sql
```

Do not rely on `prisma db push` as a substitute for reviewing release migrations. It synchronizes the Prisma schema but does not provide an audited migration history.

## Backup

Backups are fail-closed: if database backup, MinIO authentication, a required bucket, or a mirror operation fails, the command exits non-zero. A successful backup contains a PostgreSQL custom dump and a MinIO snapshot with `avatars`, `photos`, `documents`, and `MANIFEST.txt`.

```bash
./scripts/backup.sh
./scripts/backup.sh --db-only
./scripts/backup.sh --output-dir /srv/giapha-backups --retention-days 30 --retention-count 10
./scripts/schedule-backup.sh install --daily
```

Install `mc` from the official MinIO distribution before enabling scheduled storage backups. Test restore on an isolated environment periodically; a backup is not validated until it has been restored.

## Restore

Restore is destructive. Stop write traffic first, use `--dry-run`, then restore from a release directory containing both `db/` and `minio/`, or restore a single database dump or MinIO snapshot.

```bash
./scripts/restore.sh /srv/giapha-backups --dry-run
./scripts/restore.sh /srv/giapha-backups --yes
./scripts/restore.sh /srv/giapha-backups/db/db-YYYY-MM-DD-HHMMSS.dump --yes
./scripts/restore.sh /srv/giapha-backups/minio/minio-YYYY-MM-DD-HHMMSS --minio-only --yes
```

For a full restore, the script selects the newest database dump and newest valid `minio-*` snapshot under the supplied release directory. Each backup invocation creates matching DB and MinIO timestamps; preserve the matching pair together in one release directory when archiving off-host.

## Rollback

1. Stop traffic or place the site in maintenance mode.
2. Restore the database and MinIO snapshot created immediately before the failed deployment.
3. Check out or pull the previous release tag.
4. Rebuild and restart with `docker compose -f docker-compose.yml up -d --build`.
5. Verify application health, authentication, and storage URLs before reopening traffic.

Schema or data migrations may not be reversible by image rollback alone. Restore the matching backup whenever the failed release changed persistent data.

## Release verification checklist

- CI has passed lint, typecheck, Jest, production build, audit, and Playwright E2E; E2E is not bypassed on `main`.
- `docker compose -f docker-compose.yml config --quiet` exits successfully with production `.env`.
- Caddy has an issued certificate for `CADDY_SITE_ADDRESS`.
- App, PostgreSQL, MinIO, and Redis are healthy.
- `refresh_tokens` migration has been applied where required.
- A fresh database and MinIO backup completed and the manifest contains all required buckets.
- Rollback owner and prior release tag are known.
