# Anleitung: Migration 0007 (Förderplan überprüfen) einspielen

Für den Projektverantwortlichen, etwa 5 Minuten. Voraussetzung: 0002 bis 0006 sind eingespielt (docs/16 bis docs/19).
Die Migration legt eine einzige Funktion an: `foerderplan_ueberpruefen`. Tabellen und Daten bleiben unverändert. Freigegebene Förderpläne bleiben gesperrt; nur diese Funktion trägt einmal je Plan die Ergebnisse der Überprüfung ein.
Reihenfolge: erst die Migration, dann PR #19 freigeben. Umgekehrt meldet die App beim Speichern einer Überprüfung „Überprüfen braucht Migration 0007.“, alles andere läuft weiter.

## 0 Richtiges Projekt prüfen
SQL Editor › neue Abfrage › Run:

```sql
select to_regclass('public.klassenzuordnung') as mig_0006,
       to_regprocedure('public.foerderplan_ueberpruefen(uuid, jsonb)') as mig_0007;
```

Erwartet: `klassenzuordnung | NULL`. Steht bei `mig_0006` NULL, fehlt zuerst 0006 (docs/19). Steht bei `mig_0007` schon ein Wert, ist 0007 bereits eingespielt.

## 1 Einspielen
1. Neue Abfrage öffnen.
2. Den Inhalt von `projekt/supabase/migrations/0007_ueberpruefung.sql` (Branch `projekt-dfg`, „Raw“) einfügen, Run.
3. Erwartet: eine Zeile mit dreimal `true` (Funktion angelegt, App darf sie aufrufen, iPad ohne Anmeldung nicht).

Rückbau bei Bedarf: `0007_rueckbau.sql`. Er entfernt nur die Funktion; eingetragene Ergebnisse bleiben.

## 2 Prüfen in der App (nach Merge von PR #19), nur mit Testkonto und TESTDATEN (A-37)
1. Kinderprofil eines Testkinds › Förderplan-Vorschlag erstellen › Freigeben.
2. Je Ziel ein Ergebnis wählen › „Überprüfung speichern“. Erwartet: „überprüft, freigegeben am …“ und je Ziel „Ergebnis der Überprüfung“.
3. „Förderplan drucken“: Die Vorschau zeigt nur den Plan, ohne Namen, mit leerer Namenszeile.
4. Startseite: Pläne, deren Überprüfung in den nächsten 7 Tagen fällig ist oder überschritten wurde, erscheinen unter „Das steht an“ (ab S17; vorher „Förderpläne zur Überprüfung“).
5. Testplan danach löschen. In der App geht das nicht: Freigegebene und überprüfte Pläne sind unveränderlich. Im SQL Editor (Kennung des Testkinds einsetzen):
   ```sql
   select id, version, status, beginn from public.foerderplan where kind = 'KENNUNG';
   delete from public.foerderplan where kind = 'KENNUNG';
   ```
   Ziele und Befundbezüge werden mitgelöscht, Tests und Ergebnisse bleiben. Erst danach lassen sich die TESTDATEN-Tests unter Verwaltung › „Daten zurücksetzen“ löschen; solange ein freigegebener Plan auf ihre Ergebnisse verweist, sperrt die Datenbank das (Test L1). Die Einträge im Protokoll bleiben stehen.

Lokal geprüft: tests/sql/run.sh, UE0 bis UE8 (Fachkonferenz und fremde Klasse abgewiesen, unvollständige oder ungültige Ergebnisse abgelehnt, Entwurf nicht überprüfbar, nach der Überprüfung unveränderlich, Protokolleintrag, ohne Konto kein Aufruf, Rückbau).
