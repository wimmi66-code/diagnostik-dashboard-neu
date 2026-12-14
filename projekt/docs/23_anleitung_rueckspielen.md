# Anleitung: Sicherung zurückspielen (B-54a)

Stand: 14.12.2026, Iteration S14. Gilt für Sicherungen aus Verwaltung › „Verschlüsselte Sicherung“ (B-32, Format `dfg-sicherung` Version 1) im Online-Betrieb.

## Wann
Nur nach Datenverlust: Das Supabase-Projekt ist gelöscht, nicht mehr wiederherstellbar oder die Daten sind unbrauchbar. Ein **pausiertes** Projekt wird nicht zurückgespielt, sondern in Supabase fortgesetzt (Betriebshandbuch, Abschnitt 4).

Wer: Schulleitung mit der Projektleitung. Dauer etwa 45 Minuten, davon 20 Minuten Neueinrichtung.

## Was zurückkommt und was nicht
| Kommt zurück | Kommt nicht zurück |
|---|---|
| Tests, Ergebnisse, Kinder (Kennungen), Klassenzuordnung der Kinder, Schuljahre, Messzeitpunkte, Notizen zum Jahrgangsspiegel, Förderstufen, Förderpläne mit Zielen und Befundbezug, Fallbesprechungen, Kurzaufgaben, Aufgabensets, Sitzungen, Antworten | Konten und Passwörter der Lehrkräfte; Zuordnung Lehrkraft ↔ Klasse (Tabelle `zuordnung`); das Protokoll; alles, was nach dem Datum der Sicherung eingegeben wurde |

Die Konten im neuen Projekt sind neu. Wo die Sicherung auf eine Person verweist (importiert von, freigegeben von, bestätigt von, bewertet von, gestartet von), steht danach das erste Leitungskonto. Datum und Inhalt bleiben, nur der Name der handelnden Person geht verloren. Das Protokoll erhält einen Eintrag „rueckspielen“ mit dem Datum der Sicherung.

## Ablauf
1. **Neues Projekt einrichten** wie in README.md, Abschnitt 1, Schritte 1–4 (Frankfurt, `supabase/schema.sql`). Danach die Migrationen 0002 bis 0007 in dieser Reihenfolge nach den Anleitungen docs/16 bis docs/19 und docs/25 ausführen. Jede Kontrollabfrage muss passen, bevor die nächste Migration folgt.
2. **App umstellen**: Projekt-URL und anon-Schlüssel des neuen Projekts in `js/config.js` eintragen. Das erledigt die verantwortliche Person selbst; die Datei kommt nie ins Repo.
3. **Leitungskonto**: Sich selbst einladen, einmal anmelden, dann im SQL Editor `update public.profile set rolle = 'leitung' where email = '…';` ausführen (README.md, Abschnitt 3). Ohne Leitungskonto bricht jeder Teil mit „Kein Leitungskonto im Zielprojekt“ ab, und es wird nichts geschrieben.
4. **In der App öffnen** (ab PR #21, B-54): Mit dem Leitungskonto anmelden, Verwaltung › Verschlüsselte Sicherung › „Sicherung prüfen“. Ohne App (z. B. wenn sie noch auf das alte Projekt zeigt) geht dasselbe mit `projekt/werkzeuge/rueckspielen.html`: auf den Rechner laden (GitHub, Branch `projekt-dfg`, „Download raw file“) und per Doppelklick öffnen; es arbeitet ohne Netz. Beide erzeugen dieselben Teile. Datei und Passwort verlassen den Rechner in keinem Fall.
5. **Entschlüsseln**: Sicherungsdatei aus der IServ-Wolke wählen, Passwort eingeben, „Prüfen“, dann „SQL-Teile erzeugen“ (im Werkzeug: „Entschlüsseln und SQL erzeugen“). Angezeigt werden die Zeilen je Tabelle und nummerierte Teile.
6. **Teile ausführen**: Im SQL Editor für jeden Teil der Reihe nach „New query“, mit „Kopieren“ einfügen, „Run“. Erwartet: „Success. No rows returned“. Jeder Teil läuft ganz oder gar nicht; bricht einer ab, diesen Teil nach Behebung der Ursache erneut ausführen. Ein Teil, der zweimal läuft, fügt nichts doppelt ein.
7. **Prüfen**: Die „Prüfabfrage“ ausführen. In jeder Zeile muss `befund = ok` stehen.
8. **Nacharbeit**: Lehrkräfte einladen, in der Verwaltung ihre Klassen zuordnen, Keep-alive-Secrets in GitHub auf das neue Projekt umstellen (Betriebshandbuch, Abschnitt 4), danach sofort eine neue Sicherung herunterladen.
9. **Kopie löschen**: Die heruntergeladene Datei und Kopien im Browser-Verlauf entfernen. Die SQL-Teile enthalten die Daten im Klartext und dürfen nirgends gespeichert werden.

Ist ein Teil für den SQL Editor zu groß, im Werkzeug die „Höchstgröße je Teil“ von 400 auf 200 KB senken und neu erzeugen (die App erzeugt fest 400 KB). Wo die Grenze des SQL Editors liegt, ist nicht geprüft [INFORMATION FEHLT].

## Wie das Werkzeug schreibt
- Reihenfolge nach Fremdschlüsseln: schuljahr, messzeitpunkt, regelversion, skala_bereich, kompetenz, massnahme, test, kind, ergebnis, spiegel_notiz, fallbesprechung, foerderstufe, foerderplan, foerderziel, foerderziel_befund, aufgabe, aufgabenset, aufgabenset_aufgabe, sitzung, antwort, klassenzuordnung. Förderpläne mit Vorgänger kommen nach ihrem Vorgänger.
- Während eines Teils sind die eigenen Trigger der betroffenen Tabellen aus (`disable trigger user`): Sie würden sonst die angemeldete Person verlangen, Kinder doppelt anlegen und Protokolleinträge schreiben. Fremdschlüssel und Prüfregeln (CHECK) bleiben aktiv. Am Ende des Teils sind die Trigger wieder an.
- `on conflict do nothing`: Zeilen, die schon da sind (etwa Skalen aus `schema.sql`), bleiben unverändert.
- Laufende Nummern (test, ergebnis, spiegel_notiz) werden hinter den höchsten Wert gesetzt.
- Zahlen verlieren überzählige Nullen (T-Wert 38.0 wird 38). Der Wert ist gleich.

## Probe (lokal, 14.12.2026)
Zwei lokale PostgreSQL-Datenbanken mit demselben Schema (schema.sql, 0002–0006). Quelle: erfundene Demodaten und Testdaten der SQL-Tests, ergänzt um je eine Zeile in den sonst leeren Tabellen (Notiz mit Apostroph und Dollarzeichen im Text, Maßnahme, Klassenzuordnung, Förderplan mit Vorgänger). Die Sicherung wurde mit `js/sicherung.js` verschlüsselt und im Browser mit dem Werkzeug geöffnet; die Teile liefen mit psql als Eigentümer der Tabellen.

| Prüfung | Ergebnis |
|---|---|
| Falsches Passwort | „Passwort falsch oder Datei beschädigt.“ |
| Teile bei 100 KB Höchstgröße | 13 Teile, Ergebnistabelle auf 12 Teile verteilt |
| Zeilen je Tabelle, 21 Tabellen (7 653 Ergebnisse, 460 Kinder, 105 Tests) | alle gleich |
| Inhalt je Tabelle (Prüfsumme ohne Personenspalten) | 20 gleich; Ergebnisse inhaltlich gleich, nur 38.0 → 38 |
| Teil 1 erneut ausgeführt | 0 neue Zeilen |
| Nächste Test-Nummer | über dem höchsten Wert |
| Protokoll | ein Eintrag „rueckspielen“ |
| Fehler in der Browser-Konsole | keine |

Offen ist die Probe im echten Supabase: SQL Editor, Rolle `postgres`, Größe der Teile [ANNAHME A-38]. Dafür liegt `projekt/werkzeuge/probe-demodaten.dfgbak` bei: dieselbe Sicherung wie in der lokalen Probe, nur erfundene Daten, Passwort `Probe-Passwort-2026!`. Ablauf: zweites, leeres Free-Projekt anlegen (Free erlaubt zwei aktive Projekte [INFORMATION FEHLT: im Konto prüfen]), Schritte 1, 3 und 5–7 durchspielen, Prüfabfrage vergleichen (soll: 7 653 Ergebnisse, 460 Kinder, 105 Tests), Projekt danach löschen. Eine echte Sicherung wird dafür nicht gebraucht. Erst danach gilt die Bedingung für den Echtbetrieb (R-11) als erfüllt.
