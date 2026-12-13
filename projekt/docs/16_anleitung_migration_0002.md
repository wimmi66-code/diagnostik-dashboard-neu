# Anleitung: Migration 0002 im Supabase-Projekt einspielen (B-48)

Für den Projektverantwortlichen. Dauer etwa 15 Minuten. Voraussetzung: Das Supabase-Projekt enthält nur Demodaten (A-22) und ADR-004 ist bestätigt.
Die Migration ändert keine vorhandenen Tests, Ergebnisse oder Notizen. Sie läuft als eine Transaktion: Bricht sie ab, bleibt alles wie vorher.

## 1 Sicherung
Die Demodaten liegen im Repo (`demo/TESTDATEN_Demo_2025-27.csv`) und lassen sich jederzeit neu importieren.
Falls im Jahrgangsspiegel Klassenleitungen oder Maßnahmen eingetragen sind: Supabase › Table Editor › `spiegel_notiz` › Export › „Export table as CSV“.
[INFORMATION FEHLT: ob der Free-Tarif im Dashboard eine herunterladbare Datenbanksicherung anbietet]

## 2 Einspielen
1. Supabase öffnen › Projekt › **SQL Editor** › „New query“.
2. Im Repo die Datei `projekt/supabase/migrations/0002_additiv.sql` auf Branch `projekt-dfg` öffnen, auf „Raw“ klicken, alles markieren und kopieren.
3. In den SQL Editor einfügen › **Run**.
4. Supabase warnt eventuell vor „destructive operations“, weil die Migration eine Prüfregel der Tabelle `profile` neu anlegt. Bestätigen.
5. Erwartet: „Success. No rows returned“.
   - Meldung „Migration abgebrochen: … Kennungen mit unzulässigem Format“: Es wurde nichts geändert. Bitte mir nur die Zahl melden, keine Kennungen.

## 3 Prüfen
1. Neue Abfrage › Inhalt von `projekt/supabase/migrations/0002_pruefung.sql` einfügen › Run.
2. Erwartet sind sechs Zeilen, alle beginnen mit „OK“. Bei den Demodaten: 460 Kinder, 8 Messzeitpunkte.
3. Die App öffnen und anmelden: Übersicht, Jahrgangsspiegel und Import funktionieren wie vorher.
4. Supabase › Advisors › Security kann die Sicht `befund_v` als „Security Definer View“ melden. Das ist gewollt (ADR-004), die Sicht filtert selbst.

## 4 Falls etwas nicht stimmt
Neue Abfrage › Inhalt von `projekt/supabase/migrations/0002_rueckbau.sql` › Run. Das stellt das bisherige Schema wieder her; Tests und Ergebnisse bleiben erhalten. Lokal geprüft (Test RB).

## 5 Rückmeldung an die Projektleitung
Nur: Datum, „Prüfung 6 × OK“ oder die Fehlermeldung im Wortlaut (ohne Kennungen), Ergebnis von Schritt 3.3.
