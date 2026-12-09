#!/usr/bin/env bash
# Aplica as migrações num banco descartável e roda supabase/tests.
# Uso: PGURL=postgres://postgres@localhost:5432 tools/db-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PGURL:?defina PGURL (servidor Postgres 15+ com unaccent e pgcrypto)}"
DB="poptime_test_$$"
psql "$PGURL/postgres" -X -q -c "create database $DB"
trap 'psql "$PGURL/postgres" -X -q -c "drop database if exists $DB" >/dev/null' EXIT
psql "$PGURL/$DB" -X -q -v ON_ERROR_STOP=1 -f supabase/tests/00-supabase-stub.sql
for f in supabase/migrations/*.sql; do psql "$PGURL/$DB" -X -q -1 -v ON_ERROR_STOP=1 -f "$f"; done
for t in supabase/tests/[1-9]*.sql; do
  psql "$PGURL/$DB" -X -q -v ON_ERROR_STOP=1 -f "$t" 2>&1 | grep -E "NOTICE|ERROR" | sed 's/^psql:[^:]*:[0-9]*: //'
  test "${PIPESTATUS[0]}" -eq 0
done
