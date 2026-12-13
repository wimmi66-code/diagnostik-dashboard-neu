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
# Prüfabfrage und Rückbau: Schema nach 0002 + Rückbau muss dem Bestand gleichen
$P -c "create database rb"
PR="${P/-U postgres/-U postgres -d rb}"
$PR -f "$ROOT/tests/sql/00_auth_stub.sql"
$PR -f "$ROOT/../supabase/schema.sql" >/dev/null 2>&1
$PR -f "$D/demo.sql" >/dev/null
# Kennungsabgleich (nur Anzahlen) auf den Demodaten: erwartete Werte aus der Prüfung vom 13.12.2026
KA="$($PR -F'|' -f "$ROOT/supabase/abfragen/kennungsabgleich.sql" | cut -d'|' -f3 | tr '\n' ' ')"
if [ "$KA" = "460 624 624 0 40 0 264 254 " ]; then echo "OK K3 Kennungsabgleich: 624 von 624 in allen Verfahren, 40 mit Fehltermin, 254 von 264 im Folgejahr"; KF=""
else echo "FEHLER K3 Kennungsabgleich: $KA"; KF="FEHLER"; fi
DUMP="$BIN/pg_dump -h $D -p 55432 -U postgres -d rb --schema=public --schema-only --no-owner"
$DUMP | grep -v restrict > "$D/vorher.sql"
$PR -f "$ROOT/supabase/migrations/0002_additiv.sql"
OUT4="$($PR -f "$ROOT/supabase/migrations/0002_pruefung.sql" 2>&1)"
echo "$OUT4" | sed 's/^/P  /'
$PR -f "$ROOT/supabase/migrations/0002_rueckbau.sql"
$DUMP | grep -v restrict > "$D/nachher.sql"
if diff -q "$D/vorher.sql" "$D/nachher.sql" >/dev/null && [ "$($PR -c 'select count(*) from public.ergebnis')" = "7652" ]; then
  echo "OK RB Rückbau stellt Bestandsschema her, 7652 Ergebnisse erhalten"; RB=""
else echo "FEHLER RB Rückbau"; diff "$D/vorher.sql" "$D/nachher.sql" | head -20; RB="FEHLER"; fi
! echo "$OUT$OUT2$OUT3$OUT4$RB$KF" | grep -qE 'FEHLER|ERROR\b' 
