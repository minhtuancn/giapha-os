#!/usr/bin/env bash
# Every check a release needs, on this machine: lint, vulnerable libraries, types, translations, unit
# tests, build, schema and seed on a fresh database, tests against that
# database, and the browser tests. No CI service is involved.
#
#   pnpm verify                 everything
#   SKIP_BUILD=1 pnpm verify    reuse .next
#   SKIP_E2E=1 pnpm verify      no browser tests
#
# Needs a PostgreSQL it may create databases on. Uses TEST_PG_URL (a server URL
# without a database name, e.g. postgresql://user:pass@localhost:5432), or
# starts throwaway PostgreSQL and Redis containers. It creates and drops the
# database giapha_verify_test and touches no other.
set -euo pipefail
cd "$(dirname "$0")/.."

LOGS=$(mktemp -d)
CONTAINERS=()
SERVER_PID=
finish() {
  status=$?
  [ -n "$SERVER_PID" ] && kill -- "-$SERVER_PID" 2>/dev/null
  [ ${#CONTAINERS[@]} -gt 0 ] && docker rm -f "${CONTAINERS[@]}" >/dev/null
  if [ $status -eq 0 ]; then echo "All checks passed"; else echo "FAILED (logs: $LOGS)"; fi
}
trap finish EXIT

# Runs one check, prints its output only when it fails.
check() {
  local name=$1 start=$SECONDS
  shift
  if "$@" >"$LOGS/$name.log" 2>&1; then
    echo "ok    $name ($((SECONDS - start))s)"
  else
    echo "FAIL  $name"
    # Without the progress lines of Playwright, which would push the error out of view.
    grep -vE '^\s+at |^\[[0-9]+/[0-9]+\]' "$LOGS/$name.log" | tail -80
    return 1
  fi
}

messages() {
  node -e '
    const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => typeof v === "object" ? keys(v, p + k + ".") : [[p + k, v]]);
    const all = ["vi", "en", "zh"].map((l) => [l, new Map(keys(require(`./messages/${l}.json`)))]);
    let bad = 0;
    for (const [l, m] of all) for (const [r, base] of all) for (const k of base.keys())
      if (!m.has(k)) { bad++; console.log(`${l}: missing ${k} (in ${r})`); }
    for (const [l, m] of all) for (const [k, v] of m) if (v === "") { bad++; console.log(`${l}: empty ${k}`); }
    process.exit(bad ? 1 : 0);'
}

if [ -z "${TEST_PG_URL:-}" ]; then
  CONTAINERS+=("$(docker run -d --rm -e POSTGRES_PASSWORD=verify -p 127.0.0.1::5432 postgres:16-alpine)")
  TEST_PG_URL="postgresql://postgres:verify@$(docker port "${CONTAINERS[0]}" 5432)"
  until docker exec "${CONTAINERS[0]}" pg_isready -h localhost >/dev/null 2>&1; do sleep 0.5; done
fi
if [ -z "${TEST_REDIS_URL:-}" ]; then
  CONTAINERS+=("$(docker run -d --rm -p 127.0.0.1::6379 redis:7-alpine)")
  TEST_REDIS_URL="redis://$(docker port "${CONTAINERS[-1]}" 6379)"
fi

DB=giapha_verify_test
export DATABASE_URL="$TEST_PG_URL/$DB" DIRECT_URL="$TEST_PG_URL/$DB" TEST_DATABASE_URL="$TEST_PG_URL/$DB"
export REDIS_URL=$TEST_REDIS_URL AUTH_PROVIDER=local DB_PROVIDER=prisma STORAGE_PROVIDER=local
export JWT_SECRET=verify-only-0123456789abcdef0123456789abcdef CRON_SECRET=verify-only
# All browser tests share one address.
export API_READS_PER_MINUTE=100000
# The assistant is answered by e2e/assistant.spec.ts itself.
export LOCAL_AI_URL=http://127.0.0.1:8799/v1 LOCAL_AI_KEY=verify-only LOCAL_AI_MODEL=verify
# Never send anything from a test run.
export VNPAY_TMN_CODE=VERIFY01 VNPAY_HASH_SECRET=verify-only-vnpay
export RESEND_API_KEY="" FIREBASE_SERVICE_ACCOUNT=""

prisma() { (cd apps/api && npx prisma "$@"); }
sql() { echo "$1" | (cd apps/api && npx prisma db execute --stdin --url "$2"); }
sql_file() { prisma db execute --file "../../$1" --url "$DATABASE_URL"; }
fresh_database() {
  sql "DROP DATABASE IF EXISTS $DB WITH (FORCE)" "$TEST_PG_URL/postgres"
  sql "CREATE DATABASE $DB" "$TEST_PG_URL/postgres"
  prisma db push --skip-generate
  # The migrations must be repeatable, and must agree with the Prisma schema.
  for _ in 1 2; do
    sql_file docs/migrations/v2.9.0_schema_alignment.sql
    sql_file docs/migrations/v2.10.0_family_notifications.sql
    sql_file docs/migrations/v2.11.0_payment_orders.sql
    sql_file docs/migrations/v2.17.0_family_history.sql
    sql_file docs/migrations/v2.20.0_family_channels.sql
    sql_file docs/migrations/v2.21.0_cemetery_design.sql
    sql_file docs/migrations/v2.22.0_shared_cemeteries.sql
    sql_file docs/migrations/v2.23.0_cemetery_drawing.sql
    sql_file docs/migrations/v2.24.0_site_photos.sql
    sql_file docs/migrations/v2.25.0_event_replies.sql
    sql_file docs/migrations/v2.26.0_person_proposals.sql
    sql_file docs/migrations/v2.27.0_notices_and_assistant.sql
    sql_file docs/migrations/v2.28.0_visits.sql
    sql_file docs/migrations/v2.29.0_grave_care.sql
    sql_file docs/migrations/v2.30.0_payments.sql
  done
  prisma db push --skip-generate
  sql_file scripts/seed_sample_data.sql
  sql_file e2e/seed-isolation.sql
}

# In the background, together; `wait -n` would hide which one failed.
run_together() {
  local pids=() failed=0
  for name in "$@"; do "do_$name" & pids+=($!); done
  for pid in "${pids[@]}"; do wait "$pid" || failed=1; done
  return $failed
}
do_lint() { check lint npx eslint . --ext .ts,.tsx,.js,.jsx --max-warnings 0; }
do_messages() { check messages messages; }
do_database() { check database fresh_database; }
do_schema() { check schema-sql scripts/generate-schema-sql.sh --check; }
# Known holes in the libraries, from the npm registry.
do_audit() { check audit pnpm audit --audit-level=high; }
# The unit tests check the default limit on API reads.
do_unit() { check unit env -u API_READS_PER_MINUTE npx jest --silent; }

check prisma prisma generate
run_together lint audit messages schema database unit
check database-tests npx jest -c jest.db.config.js --silent
api_tests() { (cd apps/api && env -u API_READS_PER_MINUTE npx jest --silent); }
check api-tests api_tests
if [ -z "${SKIP_BUILD:-}" ]; then
  check build pnpm build # includes the type check
fi

if [ -z "${SKIP_E2E:-}" ]; then
  if curl -s -o /dev/null http://localhost:8765; then
    echo "FAIL  port 8765 is in use; the browser tests would run against the wrong server"
    exit 1
  fi
  PORT=8765 setsid pnpm start >"$LOGS/server.log" 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 60); do curl -sf -o /dev/null http://localhost:8765/api/health/ready && break; sleep 0.5; done
  check health curl -sf http://localhost:8765/api/health/ready
  check browser npx playwright test --trace off --reporter=line --output="$LOGS/playwright"
fi
