#!/usr/bin/env bash
# Startet eine temporäre Postgres-Instanz, spielt Schema ein und führt RLS-Tests aus.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"
D="$(mktemp -d)"; trap '"$BIN/pg_ctl" -D "$D/data" stop -m fast >/dev/null 2>&1 || true; rm -rf "$D"' EXIT
"$BIN/initdb" -D "$D/data" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$D/data" -o "-k $D -p 55432 -c listen_addresses=''" -l "$D/log" start >/dev/null
P="psql -h $D -p 55432 -U postgres -q -X -v ON_ERROR_STOP=1 -At"
$P -f "$ROOT/tests/sql/00_auth_stub.sql"
$P -f "$ROOT/supabase/migrations/0001_schema.sql"
OUT="$($P -f "$ROOT/tests/sql/10_rls_test.sql" 2>&1)"
echo "$OUT" | grep -E 'OK|FEHLER' | sed 's/^.*NOTICE:  //'
# Ist-Schema des Bestands in eigener Datenbank (nur lesend aus supabase/schema.sql)
$P -c "create database ist"
PI="${P/-U postgres/-U postgres -d ist}"
$PI -f "$ROOT/tests/sql/00_auth_stub.sql"
$PI -f "$ROOT/../supabase/schema.sql"
OUT2="$($PI -f "$ROOT/tests/sql/20_ist_rls_test.sql" 2>&1)"
echo "$OUT2" | grep -E 'OK|FEHLER' | sed 's/^.*NOTICE:  //'
# Migration 0002 auf Bestand + fiktive Demodaten
$P -c "create database mig"
PM="${P/-U postgres/-U postgres -d mig}"
$PM -f "$ROOT/tests/sql/00_auth_stub.sql"
$PM -f "$ROOT/../supabase/schema.sql"
python3 "$ROOT/tools/demo_sql.py" > "$D/demo.sql"
$PM -f "$D/demo.sql" >/dev/null
$PM -f "$ROOT/supabase/migrations/0002_additiv.sql"
OUT3="$($PM -f "$ROOT/tests/sql/30_migration_test.sql" 2>&1)"
echo "$OUT3" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
! echo "$OUT$OUT2$OUT3" | grep -qE 'FEHLER|ERROR\b' 
