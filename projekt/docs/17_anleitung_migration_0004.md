# Anleitung: Migration 0004 (Fallbesprechung) einspielen

Für den Projektverantwortlichen, etwa 5 Minuten. Voraussetzung: 0002 und 0003 sind im Supabase-Projekt der App eingespielt.
Die Migration ändert keine Tests, Ergebnisse, Förderstufen oder Förderpläne. Sie läuft als eine Transaktion.

## 0 Richtiges Projekt prüfen
SQL Editor › neue Abfrage › Run:

```sql
select to_regclass('public.fallbesprechung') as tabelle_fall;
```

Erwartet: `fallbesprechung`. Steht dort NULL, fehlt 0002 in diesem Projekt (siehe docs/16, Ä-20).

## 1 Einspielen
1. Neue Abfrage öffnen.
2. Den Inhalt von `projekt/supabase/migrations/0004_fallbesprechung.sql` (Branch `projekt-dfg`, „Raw“) einfügen und auf Run tippen.
3. Erwartet: eine Zeile mit fünfmal `true`.

## 2 Prüfen in der App
1. App neu laden. Ein Kinderprofil öffnen und unter „Fallbesprechung“ eine fiktive Besprechung mit zwei Rollen und „Stufe 3 beschlossen für: Lesen“ speichern.
2. Im Bereich Lesen lässt sich jetzt „Stufe 3 (Fallbesprechung)“ auswählen und bestätigen. In Mathematik bleibt Stufe 3 gesperrt.
3. Förderliste und Jahrgangsspiegel zeigen die Karte „Kinder je Förderstufe“.
4. Testeintrag löschen ist nicht nötig, das Projekt enthält nur Demodaten (A-22). Wer ihn entfernen will: im SQL Editor `delete from public.foerderstufe where kind = 'KENNUNG' and bestaetigt = 3;` und `delete from public.fallbesprechung where kind = 'KENNUNG';` (KENNUNG ersetzen).

## 3 Falls etwas nicht stimmt
Inhalt von `projekt/supabase/migrations/0004_rueckbau.sql` ausführen. Fallbesprechungen und Förderstufen bleiben erhalten, nur die Spalte `bereiche` und die Prüfungen entfallen (Test FB8).

## 4 Rückmeldung
Nur Datum, „5 × true“ oder die Fehlermeldung im Wortlaut und das Ergebnis aus Schritt 2.
