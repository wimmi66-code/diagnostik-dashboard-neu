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
# Migration 0003: Projekt ohne automatische Rechte für neue Tabellen (wie das Pilotprojekt am 13.12.2026)
$P -c "create database re"
PE="${P/-U postgres/-U postgres -d re}"
$PE -f "$ROOT/tests/sql/00_auth_stub.sql"
$PE -f "$ROOT/../supabase/schema.sql" >/dev/null 2>&1
$PE -f "$D/demo.sql" >/dev/null
$PE -c "alter default privileges in schema public revoke all on tables from anon, authenticated; alter default privileges in schema public revoke all on sequences from anon, authenticated;"
$PE -f "$ROOT/supabase/migrations/0002_additiv.sql"
V1="$($PE -c "set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false); select count(*) from public.foerderplan;" 2>&1 || true)"
if echo "$V1" | grep -q "permission denied"; then echo "OK V1 ohne 0003: Datenbank verweigert den Zugriff auf foerderplan (Fehlerbild online)"; VF=""
else echo "FEHLER V1 $V1"; VF="FEHLER"; fi
K0003="$($PE -f "$ROOT/supabase/migrations/0003_rechte.sql" 2>&1 | tail -1)"
if [ "$K0003" = "t|t|t|t|t|t" ]; then echo "OK V0 Kontrollabfrage 0003: alle Rechte gesetzt, anon gesperrt"; else echo "FEHLER V0 $K0003"; VF="FEHLER"; fi
OUT5="$($PE -f "$ROOT/tests/sql/40_rechte_test.sql" 2>&1)"
echo "$OUT5" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
# Migration 0004: Fallbesprechung, Stufe 3 nur nach Fallbesprechung
K0004="$($PE -f "$ROOT/supabase/migrations/0004_fallbesprechung.sql" 2>&1 | tail -1)"
if [ "$K0004" = "t|t|t|t|t" ]; then echo "OK FB0 Kontrollabfrage 0004"; else echo "FEHLER FB0 $K0004"; VF="FEHLER"; fi
OUT6="$($PE -f "$ROOT/tests/sql/50_fallbesprechung_test.sql" 2>&1 || true)"
echo "$OUT6" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
K0004B="$($PE -f "$ROOT/supabase/migrations/0004_fallbesprechung.sql" 2>&1 | tail -1)"
$PE -f "$ROOT/supabase/migrations/0004_rueckbau.sql" >/dev/null
RB4="$($PE -c "select count(*) from information_schema.columns where table_name = 'fallbesprechung' and column_name = 'bereiche'")|$($PE -c "select count(*) from public.fallbesprechung")"
if [ "$K0004B" = "t|t|t|t|t" ] && [ "$RB4" = "0|1" ]; then echo "OK FB8 0004 wiederholbar, Rückbau entfernt Spalte und Trigger, Fallbesprechungen bleiben"; else echo "FEHLER FB8 $K0004B $RB4"; VF="FEHLER"; fi
# Migration 0005: Kurzaufgaben und Import als Transaktion (auf 0004)
$PE -f "$ROOT/supabase/migrations/0004_fallbesprechung.sql" >/dev/null
K0005="$($PE -f "$ROOT/supabase/migrations/0005_kurzaufgaben.sql" 2>&1 | tail -1)"
if [ "$K0005" = "t|t|t|t|t|t" ]; then echo "OK KA0 Kontrollabfrage 0005"; else echo "FEHLER KA0 $K0005"; VF="FEHLER"; fi
OUT7="$($PE -f "$ROOT/tests/sql/60_kurzaufgaben_test.sql" 2>&1 || true)"
echo "$OUT7" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
OUT9="$($PE -f "$ROOT/tests/sql/65_freitext_test.sql" 2>&1 || true)"
echo "$OUT9" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
# Demo-Aufgabenset (docs/18): anlegen, zweimal ausführbar, Entfernen-Block räumt vollständig auf
DS="$($PE -f "$ROOT/supabase/abfragen/demo_aufgabenset.sql" 2>&1 | tail -1)"
DS2="$($PE -f "$ROOT/supabase/abfragen/demo_aufgabenset.sql" 2>&1 | tail -1)"
sed -n 's/^-- \(begin;\|delete \|commit;\)/\1/p' "$ROOT/supabase/abfragen/demo_aufgabenset.sql" | $PE >/dev/null
DSW="$($PE -c "select count(*) from public.aufgabe where kompetenz = 'M-ZO-90'")|$($PE -c "select count(*) from public.kompetenz where id = 'M-ZO-90'")"
if [ "$DS" = "Demo Mathematik Klasse 2|5" ] && [ "$DS2" = "$DS" ] && [ "$DSW" = "0|0" ]; then echo "OK KA14 Demo-Aufgabenset anlegen, wiederholen, entfernen"
else echo "FEHLER KA14 $DS / $DS2 / $DSW"; VF="FEHLER"; fi
# Migration 0006: Schuljahreswechsel und Löschung (auf 0005)
K0006="$($PE -f "$ROOT/supabase/migrations/0006_schuljahr_loeschung.sql" 2>&1 | tail -1)"
if [ "$K0006" = "t|t|t|t|t" ]; then echo "OK SJ0 Kontrollabfrage 0006"; else echo "FEHLER SJ0 $K0006"; VF="FEHLER"; fi
OUT8="$($PE -f "$ROOT/tests/sql/70_schuljahr_test.sql" 2>&1 || true)"
echo "$OUT8" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
# Migration 0007: Überprüfung freigegebener Förderpläne (auf 0006)
K0007="$($PE -f "$ROOT/supabase/migrations/0007_ueberpruefung.sql" 2>&1 | tail -1)"
if [ "$K0007" = "t|t|t" ]; then echo "OK UE0 Kontrollabfrage 0007"; else echo "FEHLER UE0 $K0007"; VF="FEHLER"; fi
OUT10="$($PE -f "$ROOT/tests/sql/75_ueberpruefung_test.sql" 2>&1 || true)"
echo "$OUT10" | grep -E 'OK|FEHLER|ERROR' | sed 's/^.*NOTICE:  //'
$PE -f "$ROOT/supabase/migrations/0007_rueckbau.sql" >/dev/null
RB7="$($PE -c "select (to_regprocedure('public.foerderplan_ueberpruefen(uuid, jsonb)') is null)::int")"
if [ "$RB7" = "1" ]; then echo "OK UE8 Rückbau 0007 entfernt die Funktion"; else echo "FEHLER UE8 $RB7"; VF="FEHLER"; fi
N6="$($PE -c "select count(*) from public.kind")"
$PE -f "$ROOT/supabase/migrations/0006_rueckbau.sql" >/dev/null
RB6="$($PE -c "select (to_regclass('public.klassenzuordnung') is null)::int || '|' || (to_regprocedure('public.loeschen_vorschau()') is null)::int || '|' || (select count(*) from public.kind) || '|' || (select count(*) > 0 from public.kind where abgang = '2027-07-31')")"
if [ "$RB6" = "1|1|$N6|true" ]; then echo "OK SJ10 Rückbau 0006 entfernt Klassenzuordnung und Funktionen, Kinder und Abgänge bleiben"; else echo "FEHLER SJ10 $RB6"; VF="FEHLER"; fi
$PE -f "$ROOT/supabase/migrations/0005_rueckbau.sql" >/dev/null
RB5="$($PE -c "select (to_regclass('public.sitzung') is null)::int || '|' || (select count(*) from public.test where verfahren <> 'XTEST')")"
if [ "$RB5" = "1|104" ]; then echo "OK KA13 Rückbau 0005 entfernt Kurzaufgaben, Bestand bleibt (104 Tests)"; else echo "FEHLER KA13 $RB5"; VF="FEHLER"; fi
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
! echo "$OUT$OUT2$OUT3$OUT4$RB$KF$VF$OUT5$OUT6$OUT7$OUT8$OUT9$OUT10" | grep -qE 'FEHLER|ERROR\b' 
