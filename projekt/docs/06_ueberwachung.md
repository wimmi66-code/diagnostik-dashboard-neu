# 06 Projektüberwachung

## 1 Kennzahlen

| Kennzahl | Definition | Ziel | Quelle | Prüfung |
|---|---|---|---|---|
| Velocity | erledigte SP / geplante SP je Iteration | ≥ 80 % | Backlog | jede Iteration |
| Muss-Fortschritt | erledigte Muss-SP / alle Muss-SP | linear bis S12 | tools/status.py | jede Iteration |
| Rote Risiken | Anzahl Risiken mit Wert ≥ 6 | ≤ 3, fallend | Risikoregister | jede Iteration |
| Offene Annahmen | Annahmen mit Status offen | 0 bis G1 für A-01–A-11, A-14, A-19 | 00_annahmen | jede Iteration |
| Fehler hoch | offene Fehler Schwere „hoch“ | 0 bei G2a, G2b und G4 | GitHub Issues | wöchentlich |
| Laufende Kosten | €/Monat | 0 € | Supabase-, GitHub-Konto | monatlich |
| Datenbank erreichbar | Keep-alive-Läufe erfolgreich / alle | 100 % | GitHub Actions | wöchentlich |
| Nutzung Pilot | Klassen mit ≥ 1 Sitzung / 4 | 4/4 bis G4b | DB-Abfrage (aggregiert) | ab Pilot |
| Freigabe ohne Änderung | Anteil Förderpläne, die unverändert freigegeben wurden | Beobachtungswert; > 80 % löst Rückfrage aus (R-08) | DB-Abfrage | ab S7 |
| Einweisungsdauer | Minuten bis Aufgabenliste AK-07 selbstständig erledigt | ≤ 30 | Usability-Test | S11 |

## 2 Berichtswesen

- Statusbericht je Iteration: docs/statusberichte/SXX.md nach Vorlage unten, an Schulleitung per IServ-Mail.
- Ampel des Projekts: Grün = Plan hält; Gelb = Verzug ≤ 1 Iteration oder ein rotes Risiko neu; Rot = Gate gefährdet.
- Eskalation: Projektampel Rot, eine Lösung erfordert einen kostenpflichtigen Tarif oder Datenbank > 24 Std. pausiert → Gespräch mit Schulleitung innerhalb einer Woche.

### Vorlage Statusbericht
```
# Statusbericht SXX (TT.MM.–TT.MM.JJJJ)
Projektampel: Grün/Gelb/Rot – Begründung in einem Satz
Iterationsziel: … erreicht ja/teilweise/nein
Erledigt: B-xx, B-yy (SP geplant/erledigt)
Nicht erledigt + Grund:
Risiken neu/geändert:
Annahmen bestätigt/ersetzt:
Änderungsanträge:
Entscheidungen benötigt von Schulleitung:
Nächste Iteration – Ziel:
```

## 3 Werkzeug
`python3 tools/status.py` gibt aus: SP je Status und Iteration, Muss-Fortschritt, rote Risiken, offene Annahmen.

## 4 Änderungssteuerung

1. Änderungswunsch als GitHub-Issue (Vorlage in projekt/github-vorlagen/), ohne Namen oder echte Ergebnisse, (Beschreibung, Grund, betroffene LH-ID).
2. Projektleitung bewertet Aufwand (SP), Auswirkung auf Termine, Datenschutz, Urheberrecht, KI-VO.
3. Entscheidung: bis 3 SP ohne Gate-Auswirkung Projektleitung; sonst Schulleitung; Datenschutzrelevantes zusätzlich DSB.
4. Eintrag im Änderungsprotokoll, Lastenheft/Pflichtenheft-Version erhöhen.

### Änderungsprotokoll
| Nr. | Datum | Änderung | Antragsteller | Aufwand | Entscheidung | Dokumente |
|---|---|---|---|---|---|---|
| Ä-00 | 13.12.2026 | Projektgrundlage erstellt | Projektleitung | – | – | alle v0.1 |
| Ä-01 | 13.12.2026 | Iterationsplan auf Kapazität 92 SP angepasst; G2 geteilt in G2a (22.02.) und G2b (22.03.), G3 auf 14.05.; R-15 neu | Projektleitung | – | Projektleitung (keine Abnahmeverschiebung) | 03, 04, 05, 06 |
| Ä-02 | 13.12.2026 | Ablage im Bestands-Repo (`projekt/`, Branch `projekt-dfg`); Budget 0 € (nur Free-Tarife); Supabase-Pausierung nach 7 Tagen berücksichtigt; R-04, R-11 neu bewertet, R-16, R-17 neu; Namen entfernt (öffentliches Repo) | Projektverantwortlicher | – | Projektverantwortlicher | 00, 01, 02, 03, 05, 06, 07, ADR-001, CLAUDE.md |
| Ä-03 | 13.12.2026 | B-38 (echte Ergebnisse aus öffentlichem Repo entfernen) als dringende Story in S1 aufgenommen; S1 damit 8 SP bei 6 SP Kapazität, ausgeglichen durch B-04 (wartet auf Schulleitung) | Projektleitung | 2 SP | Projektleitung (Datenschutzvorfall, keine Gate-Auswirkung) | 04, 05 |
| Ä-04 | 13.12.2026 | Demo zuerst: Entwicklung und Funktionsabnahme nur mit fiktiven Daten im privaten Supabase-Projekt, danach Migration und Pilot (frühestens 2027/28). Gates neu (D1–D3, G4a, G1 vor Migration, G4b). B-39, B-40, B-41 neu; B-04 in Migrationsphase | Projektverantwortlicher | 6 SP | Projektverantwortlicher | 00, 03, 04, 05 |
| Ä-05 | 13.12.2026 | I-13 geklärt (keine echten Daten im privaten Supabase-Projekt), R-19 geschlossen | Projektverantwortlicher | – | – | 00, 05 |
| Ä-06 | 13.12.2026 | PR #1 (B-38, B-39) gemergt. Neues Repo mit bereinigtem Stand angelegt; altes Repo wird nach Umstellung gelöscht. DSB wird nach erfolgreichem Test der Demo informiert | Projektverantwortlicher | – | Projektverantwortlicher | 04, 05, S01 |
| Ä-07 | 13.12.2026 | Altes Repo gelöscht; neues Repo `diagnostik-dashboard-neu` bleibt unter diesem Namen; App-Adresse https://wimmi66-code.github.io/diagnostik-dashboard-neu/; Supabase Site URL und Redirect URL umgestellt | Projektverantwortlicher | – | Projektverantwortlicher | README, CLAUDE.md, 00, 04, 05, S01 |
| Ä-08 | 13.12.2026 | Demo-Test erfolgreich: App läuft unter neuer Adresse, CSV-Import der Demodaten funktioniert; DSB-Information jetzt fällig | Projektverantwortlicher | – | – | 05, S01 |
| Ä-09 | 13.12.2026 | DSB-Rückmeldung: keine Bedenken für das Pilotvorhaben, weiter mit Testdaten (R-16 geschlossen, R-02 gesenkt). Neu: Einzelfall und Förderstufen (docs/13, LH-C8–C10, B-42–B-46, A-25, R-21, R-22); Einplanung von B-43–B-45 (8 SP) offen, Entscheidung E-02 | Projektverantwortlicher | 11 SP | E-02 offen | 00, 01, 02, 04, 05, 13 |
| Ä-10 | 13.12.2026 | E-02 entschieden: Variante (a). B-43–B-45 in S5–S7, Kurzaufgaben eine Iteration später, neue Iteration S14; D3 28.05., G4a 25.06.2027; B-29 als erledigt (Sperrbegriff-Prüfung mit Test seit Projektgrundlage) | Projektverantwortlicher | – | Projektverantwortlicher | 03, 04 |
| Ä-11 | 13.12.2026 | S2: B-47 neu (Bestandsfehler Ersetzen/Teilimport, 1 SP, S9); ADR-004 Befund als Sicht statt Kopie (vorgeschlagen); I-14 auf S3 | Projektleitung | – | Projektverantwortlicher | 04, adr |
| Ä-12 | 13.12.2026 | S3: Migration 0002 statt Neuanlage (ADR-004 umgesetzt); B-48 neu (Einspielen in Supabase, 1 SP, S4); offene Entscheidung E-03 (Verlauf über Klassen); A-27, A-28, I-17 | Projektleitung | – | Projektverantwortlicher | 02, 03, 04, adr |
| Ä-13 | 13.12.2026 | S4: PRs #2–#4 bauen aufeinander auf (Merge-Reihenfolge #1 → #4), damit `sw.js` und `index.html` konfliktfrei bleiben; Förderliste bleibt bei festen T-Bändern bis I-11 | Projektleitung | – | Projektverantwortlicher | 04 |
| Ä-14 | 13.12.2026 | E-03 entschieden: Variante (a), lesender Zugriff auf frühere Klassen der eigenen Kinder | Projektverantwortlicher | – | Projektverantwortlicher | 00, 03 |
| Ä-15 | 13.12.2026 | PR #1–#4 gemergt, Migration 0002 im Supabase-Projekt eingespielt (Prüfung 6 × OK) | Projektverantwortlicher | – | Projektverantwortlicher | 04 |
| Ä-16 | 13.12.2026 | B-49 neu (individuelle Förderempfehlung, 2 SP, S5, PR #5); Kennungsabgleich als Abfrage und Test K3; A-29 neu, I-16 auf ersten Echtimport verschoben | Projektverantwortlicher | +2 SP S5 | Projektleitung | 00, 04, 05 |
| Ä-17 | 13.12.2026 | S5 vorgezogen: B-12 und B-43 als PR #6. Profil liest frühere Klassen aus `befund_v`; Förderplan- und Fallbesprechungsteil des Profils folgen mit B-25 (S6) und B-45 (S7). Pages-Deployment von PR #5 hängt bei GitHub, wird mit dem nächsten Merge nachgeholt | Projektverantwortlicher | – | Projektleitung | 04 |
| Ä-18 | 13.12.2026 | PR #7 (Korrektur): Service Worker fragt jede Datei beim Server nach, damit Safari nach Updates keine alten und neuen Dateien mischt; Zeilenklick in der Förderliste öffnet das Kinderprofil | Projektverantwortlicher | – | Projektleitung | – |
| Ä-19 | 13.12.2026 | S6: B-26 aus S7 vorgezogen (Vorschlag ohne Bearbeiten und Freigabe ist nicht nutzbar); B-24 nach S7 und blockiert, bis die Fachkonferenz Kompetenzen eingetragen hat (B-15). Förderziele vorerst ohne Kompetenz-ID, Befundbezug über foerderziel_befund; A-30 neu | Projektleitung | S6 9 SP, S7 −1 SP | Projektverantwortlicher | 00, 04 |
| Ä-20 | 13.12.2026 | Online-Rückmeldung: Förderstufe und Förderplan nicht bedienbar. Ursache (geklärt 13.12.2026): Migration 0002 war im Supabase-Projekt der App nicht eingespielt; die frühere Prüfung lief nicht in diesem Projekt. 0002, Prüfung und 0003 nachgeholt, Förderplan online freigegeben. Zusätzlich vorsorglich: Migration 0003_rechte.sql (Rechte, anon gesperrt, Schema-Cache neu laden), Test V0–V6; PR #9 zeigt Datenbankfehler statt „Migration fehlt“ | Projektverantwortlicher | – | Projektleitung | 05 |
| Ä-21 | 13.12.2026 | S7: Fallbesprechung mit Bereichen und Stufe 3 erst danach (B-45), Anzahl Kinder je Förderstufe in Förderliste und Jahrgangsspiegel (B-44). Migration 0004_fallbesprechung.sql (Spalte `bereiche`, Inhaltsprüfung, Trigger `stufe3_pruefen`), Rückbau 0004_rueckbau.sql, Tests FB0–FB8; A-31 und R-25 neu; Anleitung docs/17. Die Zählung im Jahrgangsspiegel ist nicht im Excel-Export. | Projektleitung | – | Projektverantwortlicher (PR #10) | 00, 04, 05, 17 |
| Ä-22 | 13.12.2026 | Wunsch der Schulleitung: mehr Übersicht. Neue Story B-52 (Startseite mit Bereichen Auswerten, Einzelfall, Daten; 3 SP) in S8. B-34 Einweisungsunterlage von S8 nach S13 (beschreibt dann die fertige Oberfläche), B-27 Überprüfung Förderplan (Soll) von S13 nach S14 (Puffer von 4 auf 1 SP). S8 liegt mit 5 SP über der Ferienkapazität von 4 SP; der Überhang ist bereits erledigte Arbeit. | Projektverantwortlicher | 3 SP | Projektverantwortlicher (13.12.2026) | 03, 04 |
| Ä-23 | 14.12.2026 | S9: Testsitzung (B-16), Offline-Puffer (B-18), Import als Transaktion (B-47). Migration 0005_kurzaufgaben.sql mit Rückbau, Tests KA0–KA14, Demo-Aufgabenset (supabase/abfragen), Anleitung docs/18; A-32, R-26, R-27 neu. Für den Ende-zu-Ende-Test enthält S9 eine schlichte Kinderseite (kind.html: Code, Karte, Aufgaben mit Vorlesen). B-17 bleibt in S10 und ergänzt die Aufgabentypen Zuordnen und Legen sowie die kindgerechte Gestaltung; kein SP-Wechsel. | Projektleitung | – | Projektverantwortlicher (PR #13, 14.12.2026) | 00, 03, 04, 05, 10, 18 |
| Ä-24 | 14.12.2026 | S10: Kinderoberfläche (B-17) mit Rückfrage nach der Karte, Zuordnen, Legen, Vorlesen; Lösungsquote und Stufe je Kompetenz (B-20). Ohne Story zusätzlich: Kennungskärtchen zum Ausdrucken (Maßnahme zu R-27, R-27 von 6 auf 4); Demo-Aufgabenset um eine Zuordnen-Aufgabe erweitert (5 Aufgaben, damit eine Stufe berechnet wird). Test KA15 neu, A-33 neu. Keine neue Migration. | Projektleitung | – | Projektverantwortlicher (PR #14, 14.12.2026) | 00, 04, 05, 18 |
| Ä-25 | 14.12.2026 | S11: B-19 als Werkzeug umgesetzt (Aufgabenpflege), die 8 Sets selbst liefern die Fachkonferenzen; B-19 gilt erst mit den Sets als fertig. Zusätzlich ohne Story: Kompetenz anlegen in der App (A-34), weil das Kompetenzmodell leer ist. B-14: Blätter „Verlauf“ und „Förderpläne“ in der IServ-Arbeitsmappe. | Projektleitung | – | Projektverantwortlicher (PR #15, 14.12.2026) | 00, 04, 05 |
| Ä-26 | 14.12.2026 | S12: Migration 0006 (Klassenzuordnung je Schuljahr, Schuljahreswechsel, Löschung mit Protokoll, Löschvorschau für die Schulleitung). Abweichend vom Pflichtenheft 4.8 kein GitHub-Workflow für die Löschung (bräuchte den Service-Schlüssel): pg_cron, sonst Löschlauf in der App (I-17). Korrektur der Löschgrenze aus 0002 nach A-14. Ohne Story: festes Ausgangsjahr beim Wechsel (A-35), Lehrkraft sieht nach dem Wechsel die neue Klasse. B-41 mit Beispiel-Freigaben (A-36). R-28 neu. | Projektleitung | – | Projektverantwortlicher (PR #16) | 00, 04, 05, 07, 10, 19 |
| Ä-27 | 14.12.2026 | S13: Betriebshandbuch (docs/20), Kurzanleitung mit Einweisungsablauf (docs/21), Testplan Usability-Test (docs/22). B-35 bleibt offen, bis drei Lehrkräfte getestet haben. Ohne Story: Eintipp-Bestätigung vor dem Schuljahreswechsel (PR #17, R-28). Neue Vorschläge B-54 (Sicherung zurückspielen) und B-55 (Freitext bewerten), ohne Iteration; Entscheidung des Auftraggebers nötig, weil S14 voll ist. A-37 neu. | Projektleitung | – | Projektverantwortlicher | 00, 04, 05, 20, 21, 22 |
| Ä-28 | 14.12.2026 | S14 neu geplant: B-55 (Freitext lesen und bewerten, 2 SP, Muss) statt B-27 (nach G4); B-54 geteilt in B-54a (Anleitung und Probe, 1 SP, S14, Bedingung für den Echtbetrieb) und B-54 (Werkzeug, 2 SP, nach G4). S14: B-36, B-09, B-55, B-54a = 7 SP, 1 SP Puffer für Befunde aus dem Usability-Test. | Projektleitung | – | Projektverantwortlicher (Zustimmung 14.12.2026) | 03, 04 |
| Ä-29 | 14.12.2026 | S14 umgesetzt: Abnahmetestprotokoll (docs/24), Rückspielwerkzeug und Anleitung (docs/23, lokal erprobt), PR #18 mit B-09 und B-55. Online-Probe des Rückspielens als Bedingung für echte Daten (A-38, R-11). Puffer nicht gebraucht. | Projektleitung | – | Ergebnis der Iteration, keine Planänderung | 00, 04, 05, 10, 20, 21, 23, 24 |
| Ä-30 | 14.12.2026 | Online-Probe des Rückspielens auf später verschoben; bis dahin keine echten Daten (R-11, A-38). B-22 durch B-55 erledigt (gleicher Inhalt). Neue Iteration S15 (8 SP) mit den Soll-Stories B-28, B-27, B-13; B-27 braucht Migration 0007. | Projektverantwortlicher (Verschiebung), Projektleitung (S15) | 8 SP | Verschiebung: Projektverantwortlicher 14.12.2026; S15: Projektleitung | 03, 04, 05 |
| Ä-31 | 14.12.2026 | Fachkonferenz auf 05.02.2027, 14:00, Konferenzraum (statt 05.01., Ferien). Entwürfe Kompetenzen, Aufgabensets und Maßnahmen bis 05.03.2027 statt 22.02. B-15, B-46, B-19, B-24 bleiben bis dahin offen; G0 (08.01.) ohne Beschluss zum Kompetenzmodell, Gliederung v0.2 gilt als Vorschlag (A-34). Demos D1/D2 laufen mit Demodaten. | Projektverantwortlicher | – | Projektverantwortlicher 14.12.2026 | 15, 26, 27 |
| Ä-32 | 14.12.2026 | Neue Story B-56 (automatische Browsertests, 3 SP) und B-54 (Rückspielen in der App, 2 SP) in neue Iteration S16. Anlass: Ein Fehler im Jahrgangsspiegel fiel in S15 nur durch einen Vergleich von Hand auf; der neue Test erkennt ihn (Gegenprobe). | Projektleitung | 5 SP | Projektverantwortlicher („weiter in der Entwicklung“, 14.12.2026) | 03, 04, CLAUDE.md |
| Ä-33 | 14.12.2026 | Wunsch des Auftraggebers: Beispiele zum Vorführen, weniger Information, intuitivere Bedienung für ein älteres Kollegium, Ampelfarben. B-57 (Beispielsets, 1 SP) in den Puffer von S16; Design-Entwürfe (docs/29) und neue Iteration S17 mit B-58 bis B-61 (8 SP), Umsetzung erst nach Freigabe der Entwürfe. Ampelgrenzen als Beschlussvorschlag C6 für die Fachkonferenz. | Projektleitung | +9 SP | Projektverantwortlicher (Wunsch 14.12.2026; Freigabe der Entwürfe offen) | 03, 04, 29 |
| Ä-34 | 14.12.2026 | Auftrag: ab sofort erproben 2–3 Lehrkräfte die Rolle „Lehrkraft“ mit eigenem Konto. Neue Iteration S18 mit B-62 (Beispielsets online), B-63 (Hilfe je Ansicht), B-64 (Erprobung, docs/30). Die Erprobung läuft mit den erfundenen Testdaten; echte Daten bleiben bis zur Online-Probe des Rückspielens gesperrt (R-11). | Projektleitung | +4 SP | Projektverantwortlicher (14.12.2026) | 03, 04, 30 |
| Ä-35 | 16.12.2026 | Auftrag: Projekt in der Lehrerkonferenz am 18.12.2026 live vorstellen; kritische Rückschau. Neu B-65 (Vorführmodus, PR #25) und B-66 (Übergabeseite gegen R-01), beide aus dem Puffer von S18. Folien, Drehbuch und Fragenkatalog: docs/31. Befund der Rückschau: Umsetzung ist den Beschlüssen voraus (16 Stories in Review, G0 erst 08.01.2027); fachliche Inhalte gelten bis zur Fachkonferenz als Vorschlag. | Projektleitung | +3 SP | Projektverantwortlicher (16.12.2026) | 03, 04, 31 |
