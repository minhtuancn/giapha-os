# Monitoring & Alerting Plan — giapha.go7s.net

**Server:** Coolify Proxmox LXC `10.20.10.100` (2GB RAM)  
**Production URL:** `https://giapha.go7s.net`  
**Date:** 2026-07-26  
**Status:** Phase 1 implemented (2026-07-27), Phase 2 cron health-check deployed

---

## 1. Current State Assessment

### 1.1 Existing Health Check

| Endpoint | Location | Checks | Returns |
|----------|----------|--------|---------|
| `GET /api/health` | `app/api/health/route.ts` | PostgreSQL (required), Redis (best-effort) | 200 OK, 503 degraded |

The existing endpoint is suitable for Docker `HEALTHCHECK` and load balancer probes, but lacks the liveness/readiness separation recommended for production.

### 1.2 Infrastructure Summary

```
Cloudflare (SSL + CDN)
  ↓
coolify-proxy (Traefik v3.6, ports 80/443)
  ↓ HTTP (Docker DNS)
app:3000  (Next.js 16, giapha-os container)
  ↓
postgres:5432  (PostgreSQL 16)
redis:6379     (Redis 7, MaxMemory 256MB)
minio:9000     (MinIO S3, port 9001 console)
cron           (Alpine, crond)
```

### 1.3 Gaps Identified

| Gap | Impact |
|-----|--------|
| No `/api/health/live` endpoint | Cannot distinguish between app startup and runtime crashes |
| No `/api/health/ready` endpoint | Cannot detect DB connection loss after initial startup |
| No external uptime monitoring | No awareness of outages from outside the server |
| No alerting for service crashes | Manual discovery only |
| No log aggregation | Container logs only on `docker logs`, no central search |
| Backup schedule not verified | `schedule-backup.sh` exists but may not be installed |
| No MinIO backup integrity check | MinIO data may silently degrade |
| Coolify sentinel metrics disabled | No built-in visibility into container resource usage |

---

## 2. Health Check Endpoints (Phase 1)

### 2.1 Add Two New Endpoints

**`/api/health/live`** — Liveness probe (does the app process exist?)

- Always returns 200 if the process is running
- No database or external dependency check
- Used by Docker `HEALTHCHECK` in `docker-compose.yml` and Coolify restart policy

**`/api/health/ready`** — Readiness probe (is the app ready to serve traffic?)

- Checks PostgreSQL connectivity (required)
- Checks Redis connectivity (best-effort, like existing endpoint)
- Returns 503 if DB is unreachable
- Used by Coolify sentinel / Traefik to decide whether to route traffic

### 2.2 Update Docker HEALTHCHECK

Add a `healthcheck` block to the `app` service in `docker-compose.yml`:

```yaml
app:
  healthcheck:
    test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health/live"]
    interval: 30s
    timeout: 5s
    retries: 3
    start_period: 10s
```

Docker will restart the container automatically via `restart: unless-stopped` when the health check fails repeatedly.

### 2.3 Update Coolify Traefik Routing

Add a Traefik file-provider rule for the health endpoints in `/data/coolify/proxy/dynamic/tkb.yaml`:

```yaml
# Allow Coolify health checks through Traefik
http:
  routers:
    giapha-go7s-http:
      entryPoints:
        - http
      service: giapha-go7s-svc
      rule: "Host(`giapha.go7s.net`)"
    giapha-go7s-health:
      entryPoints:
        - http
      service: giapha-go7s-svc
      rule: "Host(`giapha.go7s.net`) && PathPrefix(`/api/health`)"
  services:
    giapha-go7s-svc:
      loadBalancer:
        servers:
          - url: "http://app:3000"
```

---

## 3. Uptime Monitoring (Phase 1 — External)

### 3.1 Recommended: UptimeRobot (Free Tier)

| Feature | Details |
|---------|---------|
| Cost | Free (50 monitors, 5-minute intervals) |
| Monitors | HTTP(s) ping |
| Alert channels | Email, Telegram bot, webhook |
| Resource usage | Zero — purely external |
| Setup time | 5 minutes |

**Configuration:**
- Monitor 1: `https://giapha.go7s.net/api/health/ready` (every 5 minutes)
- Monitor 2: `https://giapha.go7s.net/api/health/live` (every 5 minutes)
- Alert: Configure Telegram bot notification in UptimeRobot dashboard

### 3.2 Alternative: Better Uptime Monitor

- Free tier: 1 monitor, 5-minute interval
- More polished UI, incident timeline
- Same alert channel options

### 3.3 Not Recommended: Self-Hosted Uptime Tools

- Uptime Kuma, Prometheus, Grafana, etc. are too heavy for 2GB RAM
- The server already runs Next.js + PostgreSQL + Redis + MinIO + Cron + Traefik
- Adding another container would risk OOM kills

---

## 4. Alerting for Service Down Scenarios (Phase 2)

### 4.1 Leverage Existing Telegram & Zalo Bots

The project already has:
- `utils/notifyTelegram.ts` — fire-and-forget Telegram notification via `family_settings` DB config
- `utils/notifyZalo.ts` — fire-and-forget Zalo OA webhook notification via `family_settings` DB config

Both are `"use server"` and never throw.

### 4.2 Create a Health Check Script

Add `scripts/health-check.sh` that runs in the cron container every 5 minutes:

```bash
#!/bin/bash
# health-check.sh — Lightweight health monitor with Telegram/Zalo alerting
# Run via cron every 5 minutes in the cron container
#   */5 * * * * /app/scripts/health-check.sh >> /var/log/health-check.log 2>&1

set -euo pipefail

SITE_URL="${SITE_URL:-https://giapha.go7s.net}"
CRON_SECRET="${CRON_SECRET:-}"
LOG_FILE="/var/log/health-check.log"

log() { printf '[$(date "+%%Y-%%m-%%d %%H:%%M:%%S")] %s\n' "$*" >> "$LOG_FILE"; }

# Check live endpoint (does the app respond?)
LIVE_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" \
  "${SITE_URL}/api/health/live" 2>/dev/null || echo "000")

# Check ready endpoint (is the app ready to serve?)
READY_STATUS=$(curl -sf -o /dev/null -w "%{http_code}" \
  "${SITE_URL}/api/health/ready" 2>/dev/null || echo "000")

# Check Docker container health
DOCKER_HEALTH=$(docker inspect --format='{{.State.Health.Status}}' app 2>/dev/null || echo "unknown")

# Check disk usage
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | tr -d '%')

# Check Redis
REDIS_STATUS=$(docker exec giapha-redis redis-cli ping 2>/dev/null | grep -c PONG || echo "0")

# Check PostgreSQL
PG_STATUS=$(docker exec giapha-postgres pg_isready -U giapha -d giapha_os 2>/dev/null | grep -c "accepting" || echo "0")

ALERTS=""

if [ "$LIVE_STATUS" != "200" ]; then
  ALERTS="${ALERTS}\n🔴 Liveness check failed (HTTP ${LIVE_STATUS})"
fi

if [ "$READY_STATUS" != "200" ]; then
  ALERTS="${ALERTS}\n🔴 Readiness check failed (HTTP ${READY_STATUS})"
fi

if [ "$DOCKER_HEALTH" = "unhealthy" ]; then
  ALERTS="${ALERTS}\n🔴 Docker container unhealthy"
fi

if [ "$DISK_USAGE" -ge 85 ]; then
  ALERTS="${ALERTS}\n🔴 Disk usage critical: ${DISK_USAGE}%"
fi

if [ "$REDIS_STATUS" != "1" ]; then
  ALERTS="${ALERTS}\n🟡 Redis not responding"
fi

if [ "$PG_STATUS" != "1" ]; then
  ALERTS="${ALERTS}\n🔴 PostgreSQL not accepting connections"
fi

if [ -n "$ALERTS" ]; then
  log "ALERT:${ALERTS}"
  # TODO: Send Telegram/Zalo alert here using notifyTelegram/notifyZalo
else
  log "OK — All checks passed (live=${LIVE_STATUS}, ready=${READY_STATUS}, disk=${DISK_USAGE}%, redis=${REDIS_STATUS}, pg=${PG_STATUS})"
fi
```

### 4.3 Alert Scenarios and Triggers

| Scenario | Detection | Action |
|----------|-----------|--------|
| App container crash | Docker health check `unhealthy` OR liveness endpoint returns non-200 | Send Telegram/Zalo alert; Coolify auto-restarts via `restart: unless-stopped` |
| PostgreSQL down | `pg_isready` fails | Send Telegram/Zalo alert + page admin |
| Redis down | `redis-cli ping` fails no PONG | Telegram alert (soft — app degrades gracefully) |
| Disk space >85% | `df /` exceeds threshold | Telegram alert + auto-trigger `docker system prune` |
| MinIO unreachable | curl MinIO console health endpoint | Telegram alert |
| Traefik/proxy down | External uptime monitor detects site unreachable | UptimeRobot alert → email/Telegram |
| Backup failure | `schedule-backup.sh` exit code non-zero | Telegram alert next run cycle |

### 4.4 Coolify Built-In Alerts

Coolify 4.1.2 already has:
- **Server disk usage notification**: threshold 80%, checks daily at 23:00 (`server_disk_usage_check_frequency: "0 23 * * *"`)
- **Sentinel**: disabled for this app — enable it for container-level metrics
- **Docker cleanup**: daily at 00:00 at 80% threshold (`force_cleanup: true`)

To enable sentinel metrics for the giapha-os app:

```
Coolify Dashboard → Application giapha-os → Settings → Enable Sentinel Metrics
```

This adds ~10MB RAM overhead — acceptable for 2GB server.

---

## 5. Log Aggregation (Phase 2)

### 5.1 Current State

Docker container logs go to JSON file logging driver, accessible via:
```bash
docker logs -f giapha-os
docker logs --since 1h giapha-os
```

### 5.2 Problem

No central log search, no log rotation, logs fill up disk over time.

### 5.3 Lightweight Solution: Docker Logrotate + File-Based Aggregation

**Option A: Docker `log-opts` (simplest, zero overhead)**

Add to `docker-compose.yml` app service:

```yaml
app:
  logging:
    driver: json-file
    options:
      max-size: "10m"
      max-file: "5"
      compress: "true"
```

This rotates logs at 10MB per file, keeps 5 files (50MB total), compresses old files. Same config should be applied to all containers.

**Option B: Cron-based log collector (medium)**

A simple script that tails logs and forwards to Telegram when errors are detected:

```bash
#!/bin/bash
# log-watch.sh — Watch Docker logs for error patterns, alert via Telegram
# Run every 5 minutes from cron container

docker logs --since 5m giapha-os 2>&1 | grep -iE "error|fatal|exception|out of memory|OOM" | tail -20 | while read -r line; do
  # Send to Telegram via notifyTelegram (via HTTP to the app's own telegram webhook endpoint)
  curl -s -X POST "${SITE_URL}/api/telegram/webhook/internal" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${CRON_SECRET}" \
    -d "{\"message\": \"🚨 Log error detected: ${line}\"}"
done
```

**Option C (not recommended): Loki + Promtail**

Too heavy for 2GB RAM. Skip.

### 5.4 Recommendation

Use **Option A** (Docker log-opts) as the foundation. Add **Option B** only if error pattern detection is needed. The overhead of log-opts is negligible and it prevents disk exhaustion from uncontrolled log growth.

---

## 6. Backup Strategy (Phase 3 — Harden Existing)

### 6.1 PostgreSQL Backup

**Existing:** `scripts/backup.sh` handles `pg_dump --format=custom` with 30-day retention and max 10 backups.

**Hardening:**
1. Ensure `schedule-backup.sh --install --daily` is actually running on the server
2. Verify backup integrity weekly by restoring to a temp DB:
   ```bash
   pg_restore --list latest.dump | head -5  # verify dump is valid
   ```
3. Store backups on MinIO (not just local disk) for off-server safety
4. Add `--compress-level 9` flag to `pg_dump` (already set in the script)

### 6.2 MinIO Backup

**Existing:** `backup.sh` mirrors `avatars`, `photos`, `documents` buckets to local disk.

**Hardening:**
1. Add `gallery` bucket to the mirror list (the `minio-init` container creates it but `backup.sh` doesn't back it up)
2. Copy backups to an external location periodically (e.g., a second server or S3-compatible remote)
3. Verify MinIO bucket integrity monthly using `mc admin bucket-quota` and `mc ls`

### 6.3 Configuration Backup

**Missing:** `.env` file and Coolify application configuration are not backed up.

**Add to backup.sh:**
```bash
backup_config() {
  mkdir -p "$BACKUPS_DIR/config"
  cp "$PROJECT_ROOT/.env" "$BACKUPS_DIR/config/env-$BACKUP_ID"
  # Save Coolify compose overrides
  cp "$PROJECT_ROOT/docker-compose.yml" "$BACKUPS_DIR/config/docker-compose-$BACKUP_ID.yml"
  cp "$PROJECT_ROOT/docker-compose.override.yml" "$BACKUPS_DIR/config/docker-compose-override-$BACKUP_ID.yml" 2>/dev/null || true
  cp "$PROJECT_ROOT/Caddyfile" "$BACKUPS_DIR/config/Caddyfile-$BACKUP_ID" 2>/dev/null || true
}
```

### 6.4 Backup Monitoring

Add a check to the health-check script (`Section 4.2`) that verifies a backup was created within the last 25 hours (daily schedule):

```bash
LAST_BACKUP=$(find "$BACKUPS_DIR/db" -name '*.dump' -mtime -1 2>/dev/null | head -1)
if [ -z "$LAST_BACKUP" ]; then
  ALERTS="${ALERTS}\n🟡 No backup found in last 24h — backup may have failed"
fi
```

---

## 7. Resource Budget (2GB RAM Constraint)

### 7.1 Current RAM Usage Estimate

| Container | Estimated RAM |
|-----------|---------------|
| Next.js app (app:3000) | 400–700MB |
| PostgreSQL 16 | 200–400MB |
| Redis 7 | 50–100MB (MaxMemory 256MB) |
| MinIO | 100–200MB |
| Cron (Alpine) | 5–10MB |
| Traefik proxy | 50–100MB |
| **Total estimated** | **~800MB–1.5GB** |

### 7.2 Monitoring Overhead (what we're adding)

| Tool/Feature | RAM Cost | Verdict |
|-------------|----------|---------|
| UptimeRobot (external) | 0 MB on server | ✅ No impact |
| New `/api/health/live` & `/api/health/ready` endpoints | Negligible (reuses existing Next.js process) | ✅ No impact |
| Docker log-opts rotation | 0 MB (built-in) | ✅ No impact |
| Coolify sentinel metrics | ~10–20MB | ✅ Acceptable |
| Cron-based health check script | Runs in existing cron container (~5MB) | ✅ No impact |
| Telegram/Zalo alert calls | Zero additional services | ✅ No impact |
| Prometheus + Alertmanager | ~200–400MB | ❌ Skip — too heavy |
| Grafana | ~300–500MB | ❌ Skip — too heavy |
| Loki + Promtail | ~100–200MB | ❌ Skip — not worth it |
| Uptime Kuma self-hosted | ~100–200MB | ❌ Skip — use external service instead |

### 7.3 Total with Monitoring Additions

Estimated peak RAM with all additions: **~900MB–1.6GB** — safely within 2GB limit with ~400MB headroom.

---

## 8. Implementation Phases

### Phase 1 — Quick Wins (1–2 days)

| # | Task | Effort |
|---|------|--------|
| 1 | Add `/api/health/live` and `/api/health/ready` endpoints | Small code change |
| 2 | Add `healthcheck` block to `docker-compose.yml` app service | Docker config change |
| 3 | Sign up for UptimeRobot, monitor liveness + readiness endpoints | External setup |
| 4 | Enable Coolify sentinel metrics for giapha-os app | Coolify dashboard |
| 5 | Add Docker `logging` options to all containers in `docker-compose.yml` | Docker config change |
| 6 | Verify `schedule-backup.sh --install --daily` is running on server | One-time check |

### Phase 2 — Alerting (1–2 days)

| # | Task | Effort |
|---|------|--------|
| 7 | Create `scripts/health-check.sh` (cron-based, every 5 min) | Shell script |
| 8 | Wire up Telegram/Zalo alerting in the health check script | Integrate existing utils |
| 9 | Add backup integrity check to health check script | Small addition |
| 10 | Add MinIO `gallery` bucket to backup.sh mirror list | One-line change |
| 11 | Add `.env` + compose file backup to `backup.sh` | Small addition |

### Phase 3 — Hardening (ongoing)

| # | Task | Effort |
|---|------|--------|
| 12 | Configure log rotation for all containers | Docker config |
| 13 | Monthly backup restore test (PG restore + MinIO verify) | Procedure |
| 14 | Document incident response runbook | Documentation |
| 15 | Review and tune thresholds (disk 85%, memory, etc.) | Ongoing |

---

## 9. Monitoring Dashboard (Coolify Built-in)

Coolify 4.1.2 provides a built-in dashboard for each application:
- **Deployment history** — rollback capability
- **Container logs** — streaming + filter
- **Resource usage** — when sentinel is enabled
- **Port mapping** — exposes internal ports for debugging
- **Environment variables** — view (masked)

Enable sentinel metrics (Phase 1) to get CPU/RAM charts per container.

---

## 10. Summary Architecture

```
                    External
                   ┌──────────┐
                   │ UptimeRobot│ (every 5 min)
                   └────┬─────┘
                        │
                        ▼
                 ┌──────────────┐
                 │ Cloudflare    │ (SSL, CDN)
                 └──────┬───────┘
                        │
                        ▼
                 ┌──────────────┐
                 │ coolify-proxy │ (Traefik v3.6)
                 └──────┬───────┘
                        │
          ┌─────────────┼─────────────┐
          ▼             ▼             ▼
   ┌────────────┐ ┌──────────┐ ┌─────────┐
   │ app:3000   │ │ postgres │ │ redis   │
   │ (Next.js)  │ │ 16       │ │ 7       │
   │            │ │          │ │         │
   │ /api/health│ │          │ │         │
   │   /live    │ │          │ │         │
   │   /ready   │ │          │ │         │
   └────────────┘ └──────────┘ └─────────┘
                        │
          ┌─────────────┼─────────────┐
          ▼             ▼             ▼
   ┌────────────┐ ┌──────────┐ ┌─────────┐
   │ cron       │ │ minio    │ │ (other  │
   │ (5-min     │ │ S3       │ │  coolify│
   │  health    │ │          │ │  infra  │
   │  check     │ │          │ │         │
   │  + alert)  │ │          │ │         │
   └────────────┘ └──────────┘ └─────────┘
                        │
                        ▼
                 ┌──────────────┐
                 │ Telegram/Zalo│ (alert delivery)
                 └──────────────┘
```

---

## 11. Rollback Plan

If any monitoring addition causes issues:

1. **Health check endpoints**: Revert the route files; they don't affect existing `/api/health`
2. **Docker healthcheck**: Remove the `healthcheck` block from `docker-compose.yml`; `restart: unless-stopped` still works
3. **UptimeRobot**: Delete monitor from dashboard; no server-side impact
4. **Sentinel metrics**: Disable in Coolify dashboard; zero server impact
5. **Cron health check**: Remove crontab entry; no server impact
6. **Log-opts**: Remove `logging` block; reverts to default JSON logging (no data loss)

All changes are additive or reversible with no data loss risk.
