# Coolify Deployment Guide for giapha-os

**Prepared:** 2026-07-18  
**Repo:** https://github.com/minhtuancn/giapha-os  
**Branch:** main  
**Target:** Deploy via Coolify (Docker Compose or Dockerfile)

---

## Prerequisites

Coolify instance running at `http://10.20.10.100:8000` (or domain).

---

## Deployment Method Options

### Option A: Docker Compose (recommended — matches current local stack)

**Coolify UI Steps:**
1. **Applications** → **New Application** → **Docker Compose**
2. **Git Repository**: `https://github.com/minhtuancn/giapha-os`
3. **Branch**: `main`
4. **Docker Compose File**: `docker-compose.yml` (auto-detected)
5. **Build Pack**: `docker-compose`
6. **Port**: `3000` (internal) → expose on desired domain/port

**Environment Variables (required):**

| Variable | Value | Notes |
|----------|-------|-------|
| `POSTGRES_DB` | `giapha_os` | |
| `POSTGRES_USER` | `giapha` | |
| `POSTGRES_PASSWORD` | `<strong-random>` | Generate: `openssl rand -base64 32` |
| `JWT_SECRET` | `<strong-random>` | Generate: `openssl rand -base64 64` |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain.com` | Production URL |
| `NEXT_PUBLIC_AUTH_PROVIDER` | `local` | |
| `AUTH_PROVIDER` | `local` | |
| `DB_PROVIDER` | `prisma` | |
| `STORAGE_PROVIDER` | `minio` | |
| `MINIO_ACCESS_KEY` | `giapha_minio` | |
| `MINIO_SECRET_KEY` | `<strong-random>` | Generate: `openssl rand -base64 32` |
| `REDIS_PASSWORD` | `<strong-random>` | Generate: `openssl rand -base64 32` |
| `SITE_NAME` | `Gia Phả OS` | |
| `NEXT_PUBLIC_API_URL` | `https://your-domain.com/api/v1` | |
| `NODE_ENV` | `production` | |
| `LOG_LEVEL` | `info` | |

**Port Mappings (auto from compose):**
- App: `3000` (internal) → expose publicly
- Postgres: `5432` (internal only)
- Redis: `6379` (internal only)
- MinIO: `9000`/`9001` (internal only)

**Health Check:** `GET /` (HTTP 200)

---

### Option B: Dockerfile only (if you want Coolify to manage DB/Redis/MinIO separately)

**Coolify UI Steps:**
1. **Applications** → **New Application** → **Dockerfile**
2. **Git Repository**: `https://github.com/minhtuancn/giapha-os`
3. **Branch**: `main`
4. **Dockerfile**: `Dockerfile` (auto-detected)
5. **Build Pack**: `dockerfile`
6. **Port**: `3000`

**Then create separate resources in Coolify:**
- **PostgreSQL** database (auto-managed) → note `DATABASE_URL`
- **Redis** instance (auto-managed) → note `REDIS_URL`
- **MinIO/S3** (optional, or use local) → note credentials

---

## Post-Deploy Verification

After deployment succeeds:

```bash
# Check health
curl -I https://your-domain.com/

# Test locale switching
curl -H "Cookie: NEXT_LOCALE=en" https://your-domain.com/
curl -H "Cookie: NEXT_LOCALE=zh" https://your-domain.com/

# Test auth (if API accessible)
curl -X POST https://your-domain.com/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"Test12345!"}'
```

---

## Required Environment for API Tests

The test user `test@test.com` / `Test12345!` exists in the Docker image's embedded DB sync. For production, create a real admin user via:
1. Register via `/join` (awaits admin approval)
2. Or activate via DB directly

---

## Current Local Stack Status (as of 2026-07-18)

| Service | Port | Status |
|---------|------|--------|
| App (giapha-os) | 3000 | ✅ Running, healthy |
| Postgres | 5434 (host) | ✅ Running, healthy |
| Redis | 6379 | ✅ Running, healthy |
| MinIO | 9000/9001 | ✅ Running, healthy |
| Cron | — | ✅ Running |

**Latest image:** `giapha-os-app:latest` (254MB, built with i18n + overflow fixes)

---

## Coolify Server Access

- **API**: `http://10.20.10.100:8000/api/v1`
- **UI**: `http://10.20.10.100:8000` (or configured domain)
- **Auth**: Requires Coolify API token (generate in Coolify UI → Settings → API Tokens)

---

## Quick Start Commands (if using API with token)

```bash
export COOLIFY_TOKEN="your-api-token-here"
export COOLIFY_URL="http://10.20.10.100:8000"

# Create application (Docker Compose)
curl -X POST "$COOLIFY_URL/api/v1/applications" \
  -H "Authorization: Bearer $COOLIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "giapha-os",
    "git_repository": "https://github.com/minhtuancn/giapha-os",
    "branch": "main",
    "build_pack": "dockercompose",
    "docker_compose_file": "docker-compose.yml",
    "ports": ["3000"]
  }'

# Set environment variables
# (use Coolify UI for secure env var management)
```

---

## Notes

1. The `docker-compose.yml` uses `docker-compose.override.yml` automatically for local development (maps DB to 5433/5434, App to 3000). In Coolify production, these overrides should NOT apply — use `docker-compose.yml` directly.
2. The `Dockerfile` builds a standalone Next.js image (254MB) with all dependencies including Prisma client and tesseract OCR.
3. Startup script runs Prisma `db push` on each container start (safe for migrations).
4. Health check endpoint: `GET /` returns 200 when app is ready.
5. No Caddy/reverse proxy needed — Coolify handles SSL + domain routing.

---

**Deploy commit:** `208822b` (all tasks 1-12 + F1-F4 complete, includes auth-token + landing-overflow fixes)