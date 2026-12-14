# Anleitung: Migration 0006 (Schuljahreswechsel und Löschung) einspielen

Für den Projektverantwortlichen, etwa 10 Minuten. Voraussetzung: 0002 bis 0005 sind im Supabase-Projekt der App eingespielt (docs/16 bis docs/18).
Die Migration ändert keine Tests, Ergebnisse, Förderstufen, Förderpläne, Fallbesprechungen oder Antworten. Sie legt die Tabelle `klassenzuordnung` an und ersetzt zwei Funktionen. Alles läuft als eine Transaktion.
Reihenfolge: erst die Migration einspielen, dann PR #16 freigeben. Umgekehrt läuft die App weiter, zeigt in der Verwaltung aber „Migration 0006 fehlt“.

## 0 Richtiges Projekt prüfen
SQL Editor › neue Abfrage › Run:

```sql
select to_regclass('public.sitzung') as mig_0005, to_regclass('public.klassenzuordnung') as mig_0006;
```

Erwartet: `sitzung | NULL`. Steht bei `mig_0005` NULL, fehlt zuerst 0005 (docs/18). Steht bei `mig_0006` schon ein Wert, ist 0006 bereits eingespielt.

## 1 Einspielen
1. Neue Abfrage öffnen.
2. Den Inhalt von `projekt/supabase/migrations/0006_schuljahr_loeschung.sql` (Branch `projekt-dfg`, „Raw“) einfügen und auf Run tippen.
3. Erwartet: eine Zeile mit fünfmal `true`.

Die Spalten bedeuten: Tabelle angelegt; die App darf den Wechsel aufrufen und den Löschlauf starten (die Datenbank lässt beides nur für die Schulleitung zu); die interne Löschfunktion ist für die App gesperrt; das iPad (ohne Anmeldung) kommt an nichts davon heran.

## 2 Löschlauf planen (optional, I-17)
Database › Extensions › nach `pg_cron` suchen.
- Lässt sich pg_cron einschalten: einschalten, dann den Inhalt von `projekt/supabase/abfragen/loeschjob_pg_cron.sql` ausführen. Der Lauf startet am 1. jedes Monats um 03:17 Uhr UTC.
- Gibt es pg_cron nicht: nichts tun. Die Schulleitung startet den Löschlauf in der App, mindestens einmal im August.

## 3 Prüfen in der App (nach Merge von PR #16)
1. Als Schulleitung anmelden, Verwaltung öffnen. Die Karte „Schuljahreswechsel und Löschung“ zeigt „Von 2026/27, Nach 2027/28“.
2. „Probelauf“ tippen. Die Zahlen (aufrücken, Abgang, Ausnahmen) prüfen. Der Probelauf ändert nichts.
3. **Den Wechsel jetzt nicht ausführen.** Er gehört an das Ende des Schuljahrs (Juli 2027) oder in die ersten Wochen danach, bis spätestens 31.10.2027.
4. „Löschung nach Frist“: Mit den bisherigen Daten sollte „0 Kinder fällig“ stehen, weil noch niemand einen Abgang hat.
5. „Protokoll“ aufklappen: Die letzten Importe stehen dort.

## 4 Der Wechsel im Sommer 2027 (Kurzfassung für die Schulleitung)
1. Vorher in der Verwaltung eine verschlüsselte Sicherung herunterladen.
2. Kennungen der Kinder, die nicht aufrücken oder die Klasse wechseln, in „Ausnahmen“ eintragen. Probelauf, Zahlen prüfen, „Wechsel ausführen“.
3. Für jede Ausnahme unter „Klasse oder Abgang von Hand“ die Klasse im Schuljahr 2027/28 festlegen. Kinder, die die Schule verlassen, bekommen dort ein Abgangsdatum.
4. Danach die Klassen-Zuordnungen der Lehrkräfte für 2027/28 eintragen (Karte „Klassen-Zuordnungen“). Erst dann sehen die Klassenleitungen ihre neuen Kinder.

Die App entscheidet nichts über Verbleib oder Bildungsgang. Sie rückt alle Kinder auf; was davon abweicht, legt die Schulleitung fest (A-35).

## 5 Falls etwas nicht stimmt
Inhalt von `projekt/supabase/migrations/0006_rueckbau.sql` ausführen. Die festgelegten Klassen entfallen, gesetzte Abgangsdaten und alle übrigen Daten bleiben (Test SJ10). Falls ein pg_cron-Auftrag angelegt wurde, vorher `select cron.unschedule('dfg-loeschen');` ausführen.

## 6 Rückmeldung
Nur Datum, „5 × true“ oder die Fehlermeldung im Wortlaut, ob pg_cron verfügbar ist, und die Zahlen aus dem Probelauf (Schritt 3.2). Keine Kennungen.
