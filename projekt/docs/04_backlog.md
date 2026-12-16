# 04 Backlog

Status: offen · in Arbeit · fertig · blockiert. SP = Storypoints (1 SP ≈ 2 Std., A-07). Prio: M/S/K wie Lastenheft.
Kapazität je Iteration: 8 SP, S1 6, S2 4, S8 4, S13 6, S14 8 → 100 SP (E-02). Muss = 81 SP. Soll-Stories mit „nach G4“ passen nicht in die Kapazität (Entscheidung E-01).
`python3 tools/status.py` wertet diese Tabelle aus. Spaltenformat nicht ändern.

## Epics
E1 Plattform & Datenschutz · E2 Import · E3 Auswertung & Verlauf · E4 Kurzaufgaben · E5 Förderplanung · E6 Betrieb & Löschung · E7 Einführung

## Stories

| ID | Epic | Story | Prio | SP | Iteration | Status |
|---|---|---|---|---|---|---|
| B-01 | E1 | Als Projektleitung will ich das Bestands-Repo und dieses Repo zusammenführen, damit es eine Codebasis gibt. | M | 2 | S1 | fertig |
| B-02 | E1 | Als Projektleitung will ich das Ist-Datenmodell des Dashboards dokumentieren, damit die Migration verlustfrei ist. | M | 2 | S2 | fertig |
| B-03 | E1 | Als DSB will ich Verzeichnis der Verarbeitungstätigkeiten, TOM und DSFA-Schwellwertprüfung erhalten, damit ich freigeben kann. | M | 3 | S1 | fertig |
| B-04 | E1 | Als Schulleitung will ich den AV-Vertrag mit Supabase abgeschlossen und abgelegt haben. | M | 1 | Migration | offen |
| B-05 | E1 | Als Projektleitung will ich Schema v1 mit RLS lokal testen, damit Rechte in der DB greifen. | M | 4 | S3 | fertig |
| B-06 | E1 | Als Lehrkraft will ich nur meine Klassen sehen (RLS-Test grün). | M | 2 | S4 | fertig |
| B-07 | E2 | Als Lehrkraft will ich jeden Import einem Messzeitpunkt zuordnen. | M | 2 | S3 | fertig |
| B-08 | E2 | Als Lehrkraft will ich vor dem Speichern eine Importvorschau mit Warnungen sehen. | M | 3 | S4 | fertig |
| B-09 | E2 | Als Lehrkraft will ich die Ergebnisse meiner Klasse selbst importieren. PR #18. | S | 2 | S14 | Review |
| B-10 | E2 | Als Schulleitung will ich den Rostocker Rechentest importieren. | K | 3 | – | blockiert |
| B-11 | E3 | Als Schulleitung will ich Risikoregeln versioniert pflegen und jede Auswertung mit Regelversion sehen. | M | 3 | S4 | fertig |
| B-12 | E3 | Als Lehrkraft will ich das Verlaufsdiagramm eines Kindes je Bereich sehen. | M | 4 | S5 | fertig |
| B-13 | E3 | Als Schulleitung will ich die Entwicklung der Risikogruppe je Klasse zwischen zwei Zeitpunkten sehen. PR #19. | S | 3 | S15 | Review |
| B-14 | E3 | Als Schulleitung will ich die xlsx-Arbeitsmappe um Verlauf und freigegebene Förderpläne ergänzt bekommen. | M | 2 | S11 | fertig |
| B-15 | E4 | Als Fachkonferenz will ich Kompetenzmodell-Gliederung D/M prüfen und ergänzen. | M | 3 | S2 | Prüfung FK |
| B-16 | E4 | Als Lehrkraft will ich eine Testsitzung mit Code für ausgewählte Kinder starten. | M | 4 | S9 | fertig |
| B-17 | E4 | Als Kind will ich am iPad Aufgaben mit Vorlesefunktion bearbeiten. | M | 5 | S10 | fertig |
| B-18 | E4 | Als Kurzaufgaben-Engine will ich Antworten offline puffern und nachsenden. | M | 3 | S9 | fertig |
| B-19 | E4 | Als Fachkonferenz will ich je ein Aufgabenset Lesen und Mathematik für Klasse 1–4 anlegen (8 Sets). | M | 6 | S11 | Prüfung FK |
| B-20 | E4 | Als Lehrkraft will ich Lösungsquote und Stufe je Kompetenz sehen. | M | 3 | S10 | fertig |
| B-21 | E4 | Als Fachkonferenz will ich Aufgabensets Rechtschreibung Kl. 1–4 anlegen. | S | 4 | nach G4 | offen |
| B-22 | E4 | Als Lehrkraft will ich Freitextantworten manuell bewerten. Erledigt durch B-55 (Ä-30). | S | 3 | nach G4 | fertig |
| B-23 | E4 | Als Fachkonferenz will ich Aufgabensets Sprachgebrauch Kl. 2–4 anlegen. | S | 4 | nach G4 | offen |
| B-24 | E5 | Als Fachkonferenz will ich den Maßnahmenkatalog (Kompetenz, Jahrgang, Material, Lizenz) pflegen. | M | 3 | S7 | blockiert |
| B-25 | E5 | Als Lehrkraft will ich einen Förderplanvorschlag mit Begründung je Ziel erhalten. | M | 5 | S6 | fertig |
| B-26 | E5 | Als Lehrkraft will ich den Vorschlag ändern und freigeben; danach nur neue Version. | M | 4 | S6 | fertig |
| B-27 | E5 | Als Lehrkraft will ich zum Überprüfungstermin erinnert werden und das Ergebnis dokumentieren. Braucht Migration 0007 (freigegebene Pläne sind sonst unveränderlich). PR #19. | S | 3 | S15 | Review |
| B-28 | E5 | Als Lehrkraft will ich eine Druckansicht des Förderplans ohne Namen. PR #19. | S | 2 | S15 | Review |
| B-29 | E5 | Als Schulleitung will ich, dass Sperrbegriffe (Laufbahn, AO-SF) nie automatisch erzeugt werden (Test). | M | 1 | S1 | fertig |
| B-30 | E6 | Als DSB will ich eine automatische Löschroutine nach Frist mit Protokoll. | M | 3 | S12 | fertig |
| B-31 | E6 | Als Schulleitung will ich den Schuljahreswechsel (Jahrgang +1) per Knopfdruck. | M | 3 | S12 | fertig |
| B-32 | E6 | Als Projektleitung will ich eine Keep-alive-Action und wöchentliches Backup-Export (PR #12, gemergt 14.12.2026: Workflow, verschlüsselte Sicherung in der Verwaltung). | M | 2 | S8 | fertig |
| B-33 | E6 | Als Projektleitung will ich ein Betriebshandbuch (Wartung ≤ 2 Std./Monat). | M | 2 | S13 | Review |
| B-34 | E7 | Als Pilotlehrkraft will ich eine 30-Minuten-Einweisung mit Kurzanleitung (1 Seite). | M | 2 | S13 | Review |
| B-35 | E7 | Als Projektleitung will ich einen Usability-Test mit 3 Lehrkräften durchführen. | M | 2 | S13 | Durchführung offen |
| B-36 | E7 | Als Schulleitung will ich ein Abnahmetestprotokoll. Vorlage docs/24 mit Probelauf Teil A. | M | 2 | S14 | fertig |
| B-38 | E1 | Als Schulleitung will ich, dass keine echten Ergebnisse im öffentlichen Repo stehen (Beispieldaten ersetzen, Historie bereinigen). | M | 2 | S1 | fertig |
| B-39 | E1 | Als Projektverantwortlicher will ich einen vollständig fiktiven Demodatensatz aller 16 Klassen für 2025/26 und 2026/27, damit alle Funktionen ohne echte Daten vorführbar sind. | M | 3 | S1 | fertig |
| B-40 | E6 | Als Lehrkraft will ich, dass die Demodaten (ca. 1 MB) nur im lokalen Modus geladen werden, damit die App im Echtbetrieb schneller startet. | S | 1 | S3 | fertig |
| B-41 | E2 | Als Entwickler will ich die Demodaten um eigene Kurzaufgaben-Ergebnisse und Förderpläne ergänzen, sobald diese Funktionen stehen. | M | 2 | S12 | fertig |
| B-42 | E5 | Als Lehrkraft will ich je Kind und Bereich eine vorgeschlagene Förderstufe mit Begründung erhalten (Regel-Engine). | M | 2 | S1 | fertig |
| B-43 | E5 | Als Lehrkraft will ich ein Kinderprofil mit Befunden, Verlauf, Förderstufe und Förderplan sehen und die Stufe bestätigen oder ändern. | M | 4 | S5 | fertig |
| B-44 | E5 | Als Schulleitung will ich in Förderliste und Jahrgangsspiegel die Anzahl Kinder je Förderstufe sehen. | S | 2 | S7 | fertig |
| B-45 | E5 | Als Lehrkraft will ich eine Fallbesprechung (Stufe 3) ohne Namen dokumentieren. | M | 2 | S7 | fertig |
| B-46 | E5 | Als Fachkonferenz will ich Schwellen der Förderstufen und Maßnahmenrichtungen (docs/13) prüfen und beschließen. | M | 1 | S3 | Prüfung FK |
| B-47 | E2 | Als Lehrkraft will ich einen eigenen Test ersetzen können; ein abgebrochener Import hinterlässt keine Teildaten (docs/14 D-01, D-02). | M | 1 | S9 | fertig |
| B-48 | E1 | Als Projektverantwortlicher will ich Migration 0002 im privaten Supabase-Projekt einspielen (Sicherung vorher, Tests danach). | M | 1 | S4 | fertig |
| B-49 | E5 | Als Lehrkraft will ich in der Förderliste je Kind eine Förderempfehlung sehen und drucken: Förderstufe 0–2 je Bereich, bis zu 3 Förderrichtungen mit Befund, Verlauf (PR #5, gemergt 13.12.2026). | S | 2 | S5 | fertig |
| B-37 | E5 | Als Lehrkraft will ich einen KI-Formulierungsvorschlag (nur nach separater Freigabe). | K | 5 | – | offen |
| B-52 | E5 | Als Schulleitung will ich nach dem Öffnen zuerst wählen, ob ich auswerte (Analysen, Statistiken) oder einen Einzelfall bespreche; danach sehe ich nur die Reiter dieses Bereichs (Wunsch 13.12.2026, PR #11, gemergt 13.12.2026). | M | 3 | S8 | fertig |
| B-54a | E6 | Als Schulleitung will ich eine Anleitung zum Zurückspielen einer verschlüsselten Sicherung und eine erprobte Probe mit Demodaten, bevor echte Daten gespeichert werden (Bedingung für den Echtbetrieb, R-11). Werkzeug projekt/werkzeuge/rueckspielen.html, Anleitung docs/23, lokale Probe grün; Probe im echten Supabase offen (A-38). | M | 1 | S14 | Review |
| B-54 | E6 | Als Schulleitung will ich eine verschlüsselte Sicherung in der App in ein neues Supabase-Projekt zurückspielen können (Werkzeug; Anleitung und Probe in B-54a). Umsetzung: Verwaltung › Sicherung prüfen erzeugt bei einer Online-Sicherung die SQL-Teile und die Prüfabfrage, gleiche Ausgabe wie das Werkzeug; keine Migration, keine neuen Rechte. PR #21, Browsertest B18; gemergt 14.12.2026 (bc27050). | S | 2 | S16 | Review |
| B-55 | E4 | Als Lehrkraft will ich Freitext-Antworten einer Sitzung lesen und als richtig oder nicht richtig bewerten; die Lösungsquote zählt sie danach mit. Vorschlag aus S13 (docs/22, Abschnitt 5). PR #18. | M | 2 | S14 | Review |
| B-56 | E7 | Als Projektleitung will ich automatische Browsertests der Hauptabläufe (Start, Auswertung, Entwicklung, Förderplan mit Druck und Überprüfung, Freitext, Import), damit Fehler vor jedem Pull Request auffallen. projekt/tests/browser/run.cjs, 17 Prüfungen. | S | 3 | S16 | fertig |
| B-57 | E4 | Als Schulleitung will ich die App mit Beispiel-Aufgabensets für Rechtschreibung (Kl. 2) und Sprachgebrauch (Kl. 3) vorführen können, eigene kriteriumsorientierte Aufgaben, als Vorschlag gekennzeichnet (docs/29, PR #22, Browsertest B19; gemergt 14.12.2026, 215dd28). | S | 1 | S16 | Review |
| B-58 | E3 | Als Lehrkraft will ich überall dieselbe Ampel (■ Fördern, ▲ Beobachten, ● Im Plan) mit Farbe, Form und Wort sehen (docs/29), PR #23, gemergt 14.12.2026). | S | 2 | S17 | Review |
| B-59 | E3 | Als Lehrkraft will ich auf der Startseite drei große Wege und „Das steht an“ sehen; Schulauswertung nur für die Schulleitung (docs/29), PR #23, gemergt 14.12.2026). | S | 2 | S17 | Review |
| B-60 | E3 | Als Lehrkraft will ich in der Klassenansicht zuerst sehen, wer Förderung braucht; Zahlen nur auf Wunsch (docs/29), PR #23, gemergt 14.12.2026). | S | 2 | S17 | Review |
| B-61 | E5 | Als Lehrkraft will ich ein kompaktes Kinderprofil mit einem Satz und dem nächsten Schritt je Fach, größere Schrift und Knöpfe (docs/29), PR #23, gemergt 14.12.2026). | S | 2 | S17 | Review |
| B-62 | E4 | Als Schulleitung will ich die Beispielsets mit einem Knopf ins Online-Projekt übernehmen, damit Lehrkräfte in der Erprobung Kurzaufgaben ausprobieren können; eigene Kompetenz-Nummern 91/92 (docs/30, PR #24, gemergt 14.12.2026). | S | 1 | S18 | Review |
| B-63 | E7 | Als Lehrkraft will ich auf jeder Seite eine kurze Hilfe in Alltagssprache öffnen können (Knopf „Hilfe“, PR #24, Browsertest B23, gemergt 14.12.2026). | S | 2 | S18 | Review |
| B-64 | E7 | Als Projektleitung will ich die Erprobung durch 2–3 Lehrkräfte mit eigenem Konto und Testdaten vorbereiten und auswerten (Anleitung, Testauftrag, Rückmeldebogen: docs/30). | S | 1 | S18 | In Durchführung: Testklassen A 4a, B 3b (15.12.2026), Rückmeldungen ausstehend |
| B-65 | E7 | Als Präsentierende will ich die App mit erfundenen Daten vorführen, ohne Anmeldung und ohne Datenbank, auch ohne Netz (Adresse mit ?vorfuehrung, eigener Browser-Speicher, Hinweisband; PR #25, Browsertest B24). Anlass: Lehrerkonferenz 18.12.2026, docs/31; gemergt 16.12.2026. | S | 2 | S18 | Review |
| B-66 | E7 | Als Vertretung der Projektleitung will ich eine Übergabeseite (Konten und Zuständigkeiten ohne Passwörter, wiederkehrende Aufgaben, wo was liegt), damit das Projekt bei Ausfall weiterläuft (R-01). Umgesetzt in docs/33. | S | 1 | S18 | Review |
| B-67 | E1 | Als Schule will ich, dass App und Keep-alive nach dem Ende der Legacy-Schlüssel weiterlaufen: Umstellung auf den publishable key, supabase-js aktualisieren, Keep-alive sendet den Schlüssel nur im apikey-Header; Online-Probe vor dem Abschalten der Legacy-Schlüssel (R-26). Befund 16.12.2026: keine Codeänderung nötig, beide Bibliotheksversionen senden dieselben Header; Anleitung und Probe P1–P5: docs/32. Bibliotheks-Update nur, falls die Probe scheitert. | S | 1 | S18 | Online-Probe offen (nach 18.12.2026) |
