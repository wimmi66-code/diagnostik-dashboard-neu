# 00 Annahmen und offene Informationen

Jede Annahme gilt, bis der Auftraggeber sie bestätigt oder ersetzt. Geänderte Annahmen laufen über die
Änderungssteuerung (docs/06_ueberwachung.md, Abschnitt 4). Status: offen · bestätigt · ersetzt.

## Annahmen

| ID | Annahme | Begründung | Betrifft | Bestätigen durch | Status |
|---|---|---|---|---|---|
| A-01 | Budget 0 €: nur kostenlose Tarife (GitHub Free, Supabase Free). Jede Lösung, die einen kostenpflichtigen Tarif voraussetzt, ist ausgeschlossen oder braucht eine neue Entscheidung der Schulleitung. | Vorgabe des Projektverantwortlichen vom 13.12.2026 (ersetzt „unter 25 €/Monat“). | Architektur, R-04, R-11 | Projektverantwortlicher | bestätigt |
| A-02 | Lehrkräfte arbeiten an Schul-PCs (aktueller Browser), Kinder an iPads. | Standardvorgabe. Gerätezahl und iPadOS-Version unbekannt. | UI, Tests | Schulleitung | offen |
| A-03 | Weiterentwicklung des bestehenden Dashboards: statisches Frontend (Vanilla JavaScript ohne Build-Schritt) auf GitHub Pages, Supabase Free (Frankfurt), kein eigener Server, kein IT-Personal. | Vorgabe des Projektverantwortlichen; Bestand im Repo geprüft. | ADR-001 | Projektverantwortlicher | bestätigt |
| A-04 | Förderpläne entstehen zuerst regelbasiert aus Kompetenzmodell und Maßnahmenkatalog. KI-Textvorschläge frühestens in Ausbaustufe 2, immer mit Freigabe. | Standardvorgabe; vermeidet KI-Hochrisikopflichten im Pilot. | Pflichtenheft 5, ADR-003 | Schulleitung | offen |
| A-05 | ~~Pilot im 2. Halbjahr 2026/27~~ ersetzt durch A-23. | – | Projektplan | – | ersetzt |
| A-06 | Das 2. Halbjahr beginnt Anfang Februar 2027; Weihnachtsferien NRW ca. 23.12.2026–06.01.2027, Osterferien ca. Ende März/Anfang April 2027. | Übliche Lage; Ferientermine nicht geprüft → [INFORMATION FEHLT: amtliche Ferientermine NRW 2026/27]. | Projektplan | Projektverantwortlicher | offen |
| A-07 | Verfügbare Entwicklungskapazität: 8 Stunden pro Woche (ehrenamtlich), in Ferien 4 Stunden. | Keine Angabe im Auftrag; konservativ geschätzt. | Projektplan, R-01 | Projektverantwortlicher | offen |
| A-08 | Kennungen sind die vom Verlag bzw. in den Ergebnistabellen vergebenen Schüler-IDs (wie im Bestand). Die Zuordnung Kennung ↔ Name bleibt im Verlagsportal bzw. bei der Lehrkraft, außerhalb des Systems. Für eigene Kurzaufgaben wird dieselbe Kennung verwendet. | Bestands-README; Auftrag verlangt rein pseudonyme Kennungen. | Datenschutz, Schema | DSB | offen |
| A-09 | Kinder haben keine eigenen Konten. Die Lehrkraft startet eine Testsitzung; das iPad erhält einen kurzlebigen Sitzungscode (max. 90 Min gültig). | Kein Passwortmanagement für Grundschulkinder; Datenminimierung. | Pflichtenheft 4.4 | DSB, Schulleitung | offen |
| A-10 | Kriteriumsorientierte Schwellen für eigene Kurzaufgaben: „erreicht“ ≥ 80 % Lösungsquote, „teilweise“ 50–79 %, „noch nicht“ < 50 %. | Gängige Praxis ohne Normierung; Werte sind fachlich nicht belegt und müssen von der Fachkonferenz bestätigt werden. | config/kriterien.json | Fachkonferenzen D/M | offen |
| A-11 | Standard-Förderzeitraum 8 Unterrichtswochen, Überprüfungstermin am Ende des Zeitraums. | Passt zu zwei Messzeitpunkten pro Halbjahr; Lehrkraft kann ändern. | Förderplan | Schulleitung | offen |
| A-12 | Lehrkräfte sollen nach höchstens 30 Minuten Einweisung Ergebnisse einsehen, Kurzaufgaben starten und einen Förderplan prüfen und freigeben können. | Auftragstext bricht bei „höchstens 30 Min“ ab; naheliegende Lesart. | Abnahme AK-07 | Schulleitung | offen |
| A-13 | Der Auftragstext endet nach „Bedienung“. Weitere verbindliche Rahmenbedingungen sind möglich, aber unbekannt. | Abgeschnittene Vorgabe. [INFORMATION FEHLT: Rest der Rahmenbedingungen] | alle | Auftraggeber | offen |
| A-14 | Ergebnisdaten werden am Ende des Schuljahres, das auf den Abgang des Kindes folgt, gelöscht; Förderpläne gleichfalls. | Vorläufiger Wert bis zur Klärung der Fristen nach VO-DV I. [INFORMATION FEHLT: verbindliche Löschfrist] | Löschkonzept | DSB | offen |
| A-15 | Supabase Free pausiert das Projekt nach 7 Tagen ohne Nutzung. Gegenmaßnahmen: (1) geplanter GitHub-Actions-Workflow, der alle 3 Tage eine leichte Leseabfrage ausführt (Schlüssel nur als GitHub-Secret, nie im Repo); (2) Betriebshandbuch mit Anleitung „pausiertes Projekt im Supabase-Dashboard wiederherstellen“; (3) in langen Ferien Kontrolle durch den Projektverantwortlichen. Ein Wechsel auf einen bezahlten Tarif ist ausgeschlossen (A-01). | Pausierung nach 7 Tagen: Angabe des Projektverantwortlichen. [INFORMATION FEHLT: ob Keep-alive-Abfragen nach den Supabase-Nutzungsbedingungen zulässig sind; wie lange ein pausiertes Free-Projekt wiederherstellbar bleibt; aktuelle Free-Limits für Datenbankgröße, Edge Functions, pg_cron und Backups]. Bekannt ist außerdem, dass GitHub geplante Workflows in öffentlichen Repos nach längerer Inaktivität des Repos deaktiviert [INFORMATION FEHLT: genaue Frist in der GitHub-Dokumentation prüfen]. | ADR-001, R-04, B-32 | Projektverantwortlicher | offen |
| A-16 | Projektunterlagen liegen im Repo des Bestands-Dashboards (öffentlich, seit 13.12.2026 `diagnostik-dashboard-neu`, ohne alte Historie) im Ordner `projekt/` auf Branch `projekt-dfg`. App-Änderungen nur auf Feature-Branches und per Pull Request auf `main` nach Freigabe des Projektverantwortlichen. `js/config.js` wird nie geändert oder committet. | Vorgabe des Projektverantwortlichen vom 13.12.2026. | CLAUDE.md, Projektplan | Projektverantwortlicher | bestätigt |
| A-17 | Mindestens eine Lehrkraft je Fach (Deutsch, Mathematik) prüft Kompetenzmodell und Kurzaufgaben, je ca. 2 Std. pro Iteration. | Fachliche Validität ist ohne Lehrkräfte nicht herstellbar. | R-03 | Schulleitung | offen |
| A-18 | Material im Maßnahmenkatalog: nur schuleigenes Material, frei lizenzierte Quellen (z. B. CC BY) oder Verweise auf an der Schule vorhandene Lizenzmaterialien, ohne deren Inhalte zu kopieren. | Urheberrecht. | Maßnahmenkatalog | Schulleitung | offen |
| A-19 | Einwilligung der Eltern ist für Diagnostik im Rahmen des Unterrichts nicht erforderlich, wenn die Verarbeitung auf SchulG NRW § 120 und VO-DV I gestützt wird; für optionale KI-Funktionen wird das gesondert geprüft. | Rechtliche Einschätzung, nicht belegt. [INFORMATION FEHLT: Bewertung durch DSB] | Datenschutz | DSB | offen |
| A-21 | Das Repo ist öffentlich. In Dokumenten, Code, Testdaten, Commits und Issues stehen keine Namen von Kindern oder Beschäftigten, keine Passwörter, Schlüssel oder echten Ergebnisse. Testdaten sind erfunden. | Vorgabe des Projektverantwortlichen; GitHub Pages ist im Free-Tarif nur für öffentliche Repos verfügbar (Bestands-README). | alle | Projektverantwortlicher | bestätigt |
| A-22 | Bis zur Migration bleibt das Supabase-Projekt privat und enthält nur fiktive Daten. Für den Echtbetrieb hält die Schule das Projekt als Organisation; AV-Vertrag erst dann. | Vertragspartner des AV-Vertrags muss der Verantwortliche sein. | B-04, R-18 | Schulleitung | offen |
| A-23 | Entwicklung bis zur Funktionsabnahme ausschließlich mit fiktiven Daten im privaten Supabase-Projekt; danach Migration in ein Projekt der Schule; Pilot mit echten Daten frühestens ab Schuljahr 2027/28 (je eine Klasse pro Jahrgang). | Entscheidung des Projektverantwortlichen vom 13.12.2026; Kapazität A-07. | Projektplan, G1, G4 | Projektverantwortlicher | bestätigt |
| A-24 | Demodaten bleiben für Vorführungen und Tests im Repo (fiktiv, mit Generator). Nach der Migration werden sie im Schulprojekt nicht geladen. | Veranschaulichung, Abnahmetests ohne echte Daten. | B-39 | Projektverantwortlicher | offen |
| A-25 | Förderstufen 0–3 mit den Schwellen und Intensivierungsmerkmalen aus docs/13 und config/foerderstufen.json. | Mehrebenenmodell (RIM), LRS-Erlass NRW, AO-GS § 4; Schwellenwerte selbst sind nicht belegt und müssen von den Fachkonferenzen beschlossen werden. | B-42–B-46 | Fachkonferenzen | offen |
| A-26 | Bereichsnamen im Kompetenzmodell v0.2 und Zuordnung der Bestandsskalen (HSP → Rechtschreiben, SLS/STOLLE → Lesen, LRP → Zahlen und Operationen); Pilotumfang höchstens 6 Kompetenzen (D-LES 2, D-RS 2, M-ZO 2). | Lehrplantext war aus der Projektumgebung nicht abrufbar; Namen nach Kenntnis der Projektleitung, nicht wörtlich geprüft. | B-15, B-16, ADR-004 | Fachkonferenzen Deutsch und Mathematik | offen |
| A-27 | Ein Schuljahr läuft vom 01.08. bis 31.07.; Grundlage für Halbjahr und Löschfrist. | übliche Regelung in NRW, Rechtsgrundlage nicht geprüft [INFORMATION FEHLT: Fundstelle SchulG NRW] | 0002 schuljahr_sichern, loeschen_faellig | Schulleitung | offen |
| A-28 | Lehrkraft sieht den gesamten Verlauf der Kinder, die jetzt in ihrer Klasse sind, nicht aber Kinder, die früher in ihrer Klasse waren (E-03). | LH-B2 verlangt Verlauf über alle Zeitpunkte, LH-D2 begrenzt auf eigene Klassen; Datenminimierung. | 0002 hat_kind, befund_v, Pflichtenheft 4.7 | Projektverantwortlicher, DSB | bestätigt 13.12.2026 (E-03); DSB vor Pilot informieren |
| A-20 | Rostocker Rechentest wird zunächst nicht importiert, bis Bezeichnung, Verlag und Ergebnisformat feststehen. | Angaben fehlen im Auftrag. | Backlog E2 | Schulleitung | offen |

## Offene Informationen

| ID | Fehlt | Benötigt für | Bis | Verantwortlich |
|---|---|---|---|---|
| I-01 | Genaue Bezeichnung, Verlag, Ergebnisformat des Rostocker Rechentests | Import E2 | S4 | Schulleitung |
| I-02 | Rest der Rahmenbedingungen nach „Bedienung“ | Lastenheft | G0 | Auftraggeber |
| I-03 | Name und Kontakt der behördlichen Datenschutzbeauftragten | Gate G1 | S2 | Schulleitung |
| I-04 | Liegt für das Bestands-Dashboard bereits ein Verzeichnis von Verarbeitungstätigkeiten, ein AV-Vertrag mit Supabase oder eine DSFA vor? | Datenschutz | S2 | Schulleitung |
| I-05 | Verbindliche Lösch- und Aufbewahrungsfristen nach VO-DV I für Leistungs- und Förderdaten | Löschkonzept | S3 | DSB |
| I-06 | Anzahl, Modell und iPadOS-Version der iPads; MDM vorhanden? | Tablet-Modul | S3 | Schulleitung |
| I-07 | Amtliche Ferientermine NRW 2026/27 | Projektplan | S1 | Projektverantwortlicher |
| I-08 | Welche Pilotklassen (1a? 2b? …) | Pilot | S4 | Schulleitung |
| I-09 | Wortlaut der aktuellen AO-GS (Fassung ab 01.08.2025, Änderungen ab 01.08.2027) zu Förderplan | Lastenheft 3 | G0 | Projektverantwortlicher |
| I-11 | Welche Förderregel gilt? Die Förderliste des Bestands nutzt einheitlich T unter 40, die Projektvorgabe nennt LRP/Mathematik PR unter 15 und für HSP nur die Strategie-Skala unter T 40. | Regelwerk B-11 | S3 | Schulleitung |
| I-12 | ~~Enthält `js/demo-data.js` echte Ergebnisse?~~ Geklärt 13.12.2026: ja (Dateikommentar). Weiter unter R-16/B-38. | R-16 | erledigt | Projektleitung |
| I-13 | ~~Enthält das private Supabase-Projekt echte Daten?~~ Geklärt 13.12.2026: nein, keine echten Daten (Auskunft Projektverantwortlicher). | Datenschutz, R-19 | erledigt | Projektverantwortlicher |
| I-14 | Aktuelle Fassung des LRS-Erlasses (BASS 14-01 Nr. 1) geprüft? (in S2 nicht abrufbar, Host gesperrt) | docs/13 | S3 | Projektleitung |
| I-15 | Wie viele Förderstunden/Förderlehrkräfte stehen je Jahrgang zur Verfügung? | Schwellen B-46, R-21 | S2 | Schulleitung |
| I-16 | Tragen die Kinder in HSP, LRP, SLS und STOLLE dieselbe Kennung? Wenn nein: wer führt die Zuordnung und wo? | Verlauf je Kind B-12, Kinderprofil B-43, D-03 in docs/14, R-23 | S4 | Schulleitung |
| I-17 | Ist pg_cron im Supabase-Projekt verfügbar (Database › Extensions)? Sonst ruft ein geplanter GitHub-Workflow die Löschroutine auf. | Löschung B-30, Pflichtenheft 4.8 | S4 | Projektverantwortlicher |
| I-10 | Gilt die Verschiebung der KI-VO-Hochrisikopflichten (Anhang III) laut Amtsblatt? Nur Sekundärquellen geprüft. | ADR-003 | S4 | Projektverantwortlicher |
