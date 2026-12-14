# Anleitung: Migration 0005 (Kurzaufgaben und Testsitzung) einspielen

Für den Projektverantwortlichen, etwa 10 Minuten. Voraussetzung: 0002, 0003 und 0004 sind im Supabase-Projekt der App eingespielt.
Die Migration ändert keine Tests, Ergebnisse, Förderstufen, Förderpläne oder Fallbesprechungen. Sie läuft als eine Transaktion.
Reihenfolge: erst Migration einspielen, dann PR #13 freigeben. Umgekehrt funktioniert die App weiter, zeigt unter „Testsitzung“ aber „Migration 0005 fehlt“.

## 0 Richtiges Projekt prüfen
SQL Editor › neue Abfrage › Run:

```sql
select to_regclass('public.kompetenz') as kompetenz, to_regclass('public.kind') as kind,
       (select count(*) from information_schema.columns where table_name = 'fallbesprechung' and column_name = 'bereiche') as mig_0004;
```

Erwartet: `kompetenz | kind | 1`. Steht dort NULL oder 0, fehlt eine frühere Migration (docs/16, docs/17).

## 1 Einspielen
1. Neue Abfrage öffnen.
2. Den Inhalt von `projekt/supabase/migrations/0005_kurzaufgaben.sql` (Branch `projekt-dfg`, „Raw“) einfügen und auf Run tippen.
3. Erwartet: eine Zeile mit sechsmal `true`.

Die Spalten bedeuten: Tabellen angelegt; das iPad darf eine Sitzung öffnen und Antworten senden; das iPad darf keine Sitzung starten und keine Antworten lesen; der Import läuft als Transaktion.

## 2 Demo-Aufgabenset (optional, für den ersten Versuch)
Noch gibt es keine echten Aufgabensets (B-19, Fachkonferenz). Zum Ausprobieren:
1. Neue Abfrage, Inhalt von `projekt/supabase/abfragen/demo_aufgabenset.sql` einfügen, Run.
2. Erwartet: `Demo Mathematik Klasse 2 | 4`.

Die vier Aufgaben sind eigene Beispiele der Projektleitung (Kompetenz `M-ZO-90`, als DEMO gekennzeichnet). Entfernen: der auskommentierte Block am Ende derselben Datei, ohne die Zeichen `--` ausführen.

## 3 Prüfen in der App (nach Merge von PR #13)
1. App neu laden, Startseite › „Testsitzung starten“.
2. Klasse wählen, Set „Demo Mathematik Klasse 2“, zwei Kinder, Sitzung starten. Ein sechsstelliger Code erscheint.
3. Auf einem iPad oder in einem privaten Browserfenster `…/kind.html` öffnen, Code eingeben, eine Karte antippen, Aufgaben lösen.
4. In der App „Aktualisieren“ › „Ergebnis“: Anzahl beantwortet, richtig, offen (Freitext).
5. Gegenprobe Offline-Puffer: am iPad WLAN aus, eine Aufgabe lösen (oben steht „1 Antwort wartet auf Übertragung“), WLAN an. Die Meldung wechselt zu „alles übertragen“.
6. „Beenden“ tippen. Der Code gilt danach nicht mehr.

Meldet die App „Kennung … gehört nicht zur Klasse …“: Die Klassenzuordnung des Kindes in der Datenbank (Tabelle `kind`, laufendes Schuljahr) weicht von den importierten Tests ab. Rückmeldung mit dem Wortlaut genügt, keine Kennungen nötig.

## 4 Falls etwas nicht stimmt
Inhalt von `projekt/supabase/migrations/0005_rueckbau.sql` ausführen. Aufgaben, Sitzungen und Antworten entfallen, alle übrigen Daten bleiben (Test KA13). Die App läuft danach wie vor 0005.

## 5 Rückmeldung
Nur Datum, „6 × true“ oder die Fehlermeldung im Wortlaut und das Ergebnis aus Schritt 3.
