# 01 Lastenheft – dfg-nrw

Version 0.1 · 13.12.2026 · Status: Entwurf zur Freigabe (Gate G0)
Auftraggeber: Schulleitung Sonnenschule Hamm · Verfasser: Projektleitung

## 1 Ausgangslage

Die Schule nutzt ein selbst entwickeltes Diagnostik-Dashboard (PWA auf GitHub Pages, Datenbank Supabase
Region Frankfurt, Rollen Schulleitung und Lehrkraft, Login mit E-Mail und Passwort). Es importiert:

| Verfahren | Bereich | Zeitpunkt | Format | Risikoregel heute |
|---|---|---|---|---|
| HSP (Klett) | Rechtschreibung | Mitte/Ende Schuljahr | PDF-Klassenauswertung | Strategie unter T 40 |
| LRP (Klett) | Mathematik | Schuljahresbeginn | PDF-Klassenauswertung | PR unter 15 |
| SLS | Lesen | Aug/Sep, Apr/Mai | xlsx | LQ unter 90 |
| STOLLE | Lesen | Ende Kl. 1–3 | xlsx | PR 24 und darunter |
| Rostocker Rechentest | Mathematik | [INFORMATION FEHLT] | [INFORMATION FEHLT] | PR unter 15 [ANNAHME: wie Mathematik allgemein] |

Hinweis aus dem Bestand: Die Förderliste des Dashboards nutzt einheitlich „T unter 40“ (aus PR geschätzt, wenn T fehlt). Die Abweichung zu den Regeln oben ist zu klären (I-11).

Ampel je Klasse/Jahrgang nach Anteil der Risikogruppe: unter 20 % Grün, 20–30 % Gelb, über 30 % Rot.
Das Dashboard berechnet Risikogruppen, Jahrgangsspiegel, Analysen und Förderlisten und exportiert eine
Arbeitsmappe für IServ Office. Ablauf heute: Lehrkraft → PDF an Schulleitung → Import → Excel-Export → IServ-Wolke.
Eine IServ-Integration über die Administration ist nicht möglich.

Schule: 4 Jahrgänge × 4 Klassen (a–d), rund 350 Kinder. Im System nur pseudonyme Kennungen.

Lücken heute: kein Verlauf über mehrere Zeitpunkte je Kind, keine eigene Lernverlaufsdiagnostik zwischen den
Testterminen, Förderpläne entstehen außerhalb des Systems, Sprachgebrauch wird nicht erfasst.

## 2 Ziele

| ID | Ziel | Messbar an |
|---|---|---|
| Z-1 | Fähigkeiten in Lesen, Rechtschreibung, Sprachgebrauch und Mathematik der Klassen 1–4 diagnostisch erfassen | alle Importverfahren + eigene Kurzaufgaben in allen vier Bereichen verfügbar |
| Z-2 | Ergebnisse je Kind, Klasse, Jahrgang und im Verlauf auswerten | Verlaufsansicht über ≥ 3 Zeitpunkte je Kind |
| Z-3 | Je Kind einen Förderplanvorschlag erzeugen, den die Lehrkraft prüft, ändert und freigibt | Förderplan mit Zielen, Maßnahmen, Material, Zeitraum, Überprüfungstermin; Freigabevermerk |
| Z-4 | Weniger Handarbeit für die Schulleitung | Import ohne Umweg über Schulleitung möglich [ANNAHME: Lehrkräfte importieren selbst] |

Nicht-Ziele: Notengebung, Zeugnisse, Entscheidungen über Versetzung, Schullaufbahn oder sonderpädagogischen
Unterstützungsbedarf, Normierung eigener Aufgaben, Ersatz der lizenzierten Tests, Integration in die IServ-Administration.

## 3 Verbindliche Rahmenbedingungen und Fundstellen

### 3.1 Fachlich

| Vorgabe | Fundstelle | Verwendung im Projekt |
|---|---|---|
| Lehrplan Deutsch Primarstufe NRW, Fassung 01.07.2021, gültig ab Schuljahr 2021/22 | Lehrplannavigator NRW, ps_lp_d_einzeldatei_2021_08_02.pdf, Abschnitt Kompetenzerwartungen; https://lehrplannavigator.nrw.de/system/files/media/document/file/ps_lp_d_einzeldatei_2021_08_02.pdf | Gliederung des Kompetenzmodells Deutsch (Lesen, Rechtschreiben, Sprachgebrauch) |
| Lehrplan Mathematik Primarstufe NRW (Fassung 2021, berichtigte Datei 18.03.2025) | https://lehrplannavigator.nrw.de/system/files/media/document/file/ps_lp_m_einzeldatei_2025_03_18.pdf | Gliederung Kompetenzmodell Mathematik (prozess- und inhaltsbezogene Kompetenzen) |
| Sammelband Lehrpläne Primarstufe NRW | https://lehrplannavigator.nrw.de/system/files/media/document/file/ps_lp_sammelband_2021_08_02.pdf | Querverweis |
| KMK-Bildungsstandards Primarbereich Deutsch und Mathematik, Beschluss 15.10.2004 i. d. F. vom 23.06.2022 | KMK-Beschluss; Fassungsangabe belegt in VERA-3-Material: https://www.schulentwicklung.nrw.de/e/upload/vera3/Allgem_Mat/V3-2022_MA-Did-Hdrg-Teil_II_MS_NRWAnp.2023.pdf · [INFORMATION FEHLT: Direktlink auf den KMK-Beschlusstext] | Abgleich Kompetenzbereiche Ende Klasse 4 |
| VERA-3-Kompetenzstufen: je fünf Stufen in Deutsch und Mathematik; Kompetenzstufenmodelle auf Basis der Standards 2004, neue Modelle auf Basis 2022 ab 2027 angekündigt | QUA-LiS NRW, Bericht VERA 3 2023: https://www.qua-lis.nrw.de/system/files/media/document/file/bericht_vera-3_2023.pdf · IQB: https://www.iqb.hu-berlin.de | Orientierung der Aufgabenniveaus der Kurzaufgaben; keine Stufenzuweisung durch das System (s. 3.3) |
| AO-GS NRW, § 4 Individuelle Förderung (Fassung ab 01.08.2025): individuelle Förderung durch die Grundschule; für Kinder mit besonderem Förderbedarf werden Art, Dauer und Umfang der Förderung in einem individuellen Förderplan festgelegt; Förderunterricht nach § 3 Abs. 2 bleibt unberührt | https://recht.nrw.de/lrgv/rechtsverordnung/01082025-ausbildungsordnung-grundschule-ao-gs/ · Fassung ab 01.08.2027: https://recht.nrw.de/lrgv/rechtsverordnung/01082027-ausbildungsordnung-grundschule-ao-gs/ · [INFORMATION FEHLT: Wortlaut geprüft, I-09] | Pflichtinhalte Förderplan: Art, Dauer, Umfang der Förderung |
| Handreichung Förderplanung (Bezirksregierung Arnsberg) | https://www.bra.nrw.de/system/files/media/document/file/handreichung_foerderplanung.pdf | fachliche Orientierung für Aufbau Förderplan |
| AO-SF § 21 Abs. 7 (Förderplan bei sonderpädagogischem Unterstützungsbedarf) | recht.nrw.de, AO-SF [INFORMATION FEHLT: geprüfte Fassung] | Abgrenzung: Das System erstellt keine AO-SF-Förderpläne |

### 3.2 Datenschutz

| Vorgabe | Fundstelle | Verwendung |
|---|---|---|
| DSGVO, insb. Art. 5, 6, 9 (nicht berührt, solange keine Gesundheitsdaten), 25, 28, 30, 32, 35 | Verordnung (EU) 2016/679 | Grundsätze, AV-Vertrag, Verzeichnis, TOM, DSFA |
| SchulG NRW §§ 120–122 (Schutz der Daten von Schülerinnen und Schülern, Lehrkräften; Verordnungsermächtigung) | Schulgesetz NRW vom 15.02.2005 i. d. g. F., recht.nrw.de · [INFORMATION FEHLT: geprüfter Wortlaut §§ 120, 121] | Rechtsgrundlage der Verarbeitung |
| VO-DV I (Verordnung über die zur Verarbeitung zugelassenen Daten von Schülerinnen, Schülern und Eltern), Rechtsgrundlage § 122 Abs. 4 SchulG, BASS 10-44 Nr. 2.1, Fassung ab 01.08.2022, Anlage 1 (u. a. Leistungsdaten) | https://recht.nrw.de/system/files/pdf/state-law-and-regulations/2007/07/04/7d9298/2022-08-01-verordnung-ueber-die-zur-verarbeitung-z.pdf | zulässige Datenkategorien, Löschung · Fristen: [INFORMATION FEHLT, I-05] |
| Speicherung in der EU, AV-Vertrag, Rollenkonzept, Löschfristen, DSFA-Prüfung, Freigabe durch Schulleitung und DSB | Auftrag | Gate G1 |

### 3.3 KI-Verordnung

| Vorgabe | Fundstelle | Verwendung |
|---|---|---|
| KI-Systeme, die bestimmungsgemäß Lernergebnisse bewerten, sind Hochrisiko-Systeme | Verordnung (EU) 2024/1689, Art. 6 Abs. 2 i. V. m. Anhang III Nr. 3 Buchst. b | Regelbasierte Vorschläge im Pilot ohne KI; jede Empfehlung erklärbar; menschliche Freigabe |
| Geltungsbeginn Anhang-III-Pflichten laut Sekundärquellen auf 02.12.2027 verschoben (Digital Omnibus, VO 2026/1744) | z. B. https://www.aiacto.eu/en/blog/digital-omnibus-ai-act-report-2027 · [INFORMATION FEHLT: Prüfung im Amtsblatt, I-10] | Zeitplan Ausbaustufe 2 |

Projektregeln daraus (verbindlich, unabhängig vom Geltungsbeginn):
- Kein Förderplan wird ohne Freigabe einer Lehrkraft wirksam.
- Jedes Förderziel verweist auf mindestens einen konkreten Befund (Verfahren, Zeitpunkt, Teilbereich, Wert).
- Das System gibt keine Aussage zu Versetzung, Schullaufbahn, Schulform oder sonderpädagogischem Unterstützungsbedarf aus.

### 3.4 Urheberrecht

HSP, SLS, STOLLE, LRP und weitere normierte Tests sind geschützt. Nicht übernommen werden Testaufgaben, Wortlisten,
Auswertungsschlüssel und Normtabellen. Erlaubt sind: (a) Import der Ergebnisse lizenzierter Tests, die die Schule
selbst durchgeführt und ausgewertet hat, (b) eigene, curriculumsbasierte Kurzaufgaben.

### 3.5 Testgüte

Eigene Aufgaben haben keine Normierungsstichprobe. Ausgabe nur kriteriumsorientiert (Lösungsquote je Kompetenz,
Stufe „erreicht/teilweise/noch nicht“) und als individueller Verlauf. Keine Prozentränge, T-Werte oder Vergleiche
mit „Normalbereich“.

## 4 Funktionale Anforderungen

Priorität: M = muss (Pilot), S = soll (Abnahme), K = kann (Ausbaustufe 2).

### LH-A Datenerfassung
| ID | Anforderung | Prio |
|---|---|---|
| LH-A1 | Bestehende Importe (HSP, LRP als PDF; SLS, STOLLE als xlsx) bleiben funktionsfähig. | M |
| LH-A2 | Jeder Import ist einem Messzeitpunkt (Schuljahr, Halbjahr, Datum) zugeordnet; Wiederholungsimport überschreibt nicht ungefragt. | M |
| LH-A3 | Lehrkräfte können Ergebnisse ihrer eigenen Klasse selbst importieren. | S |
| LH-A4 | Import Rostocker Rechentest, sobald Format bekannt. | K |
| LH-A5 | Eigene Kurzaufgaben am iPad für Lesen, Rechtschreibung, Sprachgebrauch, Mathematik, Klassen 1–4, Dauer je Einheit ≤ 10 Minuten [ANNAHME]. | M (Lesen, Mathe), S (Rechtschreibung, Sprachgebrauch) |
| LH-A6 | Lehrkraft startet eine Testsitzung für ausgewählte Kinder; Kinder brauchen kein Konto. | M |
| LH-A7 | Freie Beobachtungsnotizen der Lehrkraft je Kompetenz (kurzer Text, ohne Namen). | S |

### LH-B Auswertung
| ID | Anforderung | Prio |
|---|---|---|
| LH-B1 | Kinderprofil: alle Befunde eines Kindes je Bereich und Zeitpunkt. | M |
| LH-B2 | Verlaufsdiagramm je Kind und Bereich über alle Zeitpunkte, getrennt nach normierten Werten und kriteriumsorientierten Ergebnissen. | M |
| LH-B3 | Klassen- und Jahrgangsansicht mit Risikogruppe und Ampel nach den Regeln aus Kap. 1. | M |
| LH-B4 | Risikoregeln und Ampelgrenzen sind konfigurierbar und versioniert; jede Auswertung nennt die verwendete Regelversion. | M |
| LH-B5 | Export der Auswertungen als xlsx für IServ Office (wie bisher). | M |
| LH-B6 | Entwicklung der Risikogruppe einer Klasse zwischen zwei Zeitpunkten. | S |

### LH-C Förderplanung
| ID | Anforderung | Prio |
|---|---|---|
| LH-C1 | Vorschlag je Kind mit Förderzielen, Maßnahmen, Material, Zeitraum, Überprüfungstermin. | M |
| LH-C2 | Jedes Ziel zeigt die auslösenden Befunde. | M |
| LH-C3 | Lehrkraft kann jedes Feld ändern, Ziele streichen und eigene ergänzen. | M |
| LH-C4 | Freigabe durch eine Lehrkraft mit Zeitstempel; nur freigegebene Pläne erscheinen in Exporten. | M |
| LH-C5 | Überprüfungstermin erzeugt Erinnerung in der Lehrkraftansicht; Ergebnis der Überprüfung wird dokumentiert (erreicht/teilweise/nicht, Fortschreibung). | S |
| LH-C6 | Förderplan als PDF/Druckansicht für Elterngespräch, nur mit Kennung, Name handschriftlich ergänzbar. | S |
| LH-C8 | Förderstufe je Kind und Bereich (0–3) als Vorschlag mit Begründung aus Befunden und Verlauf; Lehrkraft bestätigt oder ändert; Stufe 3 erst nach dokumentierter Fallbesprechung (docs/13). | M |
| LH-C9 | Kinderprofil (Einzelfallansicht): Befunde, Verlauf, Förderstufe, Förderplan, Überprüfungen, Fallbesprechungen eines Kindes. | M |
| LH-C10 | Förderliste und Jahrgangsspiegel zeigen die Anzahl Kinder je Förderstufe (Planung von Förderstunden). | S |
| LH-C7 | Optionaler KI-Textvorschlag für Formulierungen, nur nach eigener Freigabe durch Schulleitung und DSB. | K |

### LH-D Verwaltung
| ID | Anforderung | Prio |
|---|---|---|
| LH-D1 | Rollen Schulleitung, Lehrkraft; neu: Fachkonferenz-Pflege (Kompetenzmodell, Maßnahmenkatalog) [ANNAHME]. | M |
| LH-D2 | Lehrkräfte sehen nur ihre Klassen; Schulleitung sieht alle. | M |
| LH-D3 | Schuljahreswechsel: Kinder rücken in den nächsten Jahrgang, Kennung bleibt. | M |
| LH-D4 | Automatische Löschung nach Frist (Löschkonzept). | M |
| LH-D5 | Protokoll von Freigaben, Importen, Löschungen. | M |

## 5 Nichtfunktionale Anforderungen

| ID | Anforderung |
|---|---|
| NF-1 | Bedienbarkeit: Lehrkräfte bedienen die Kernfunktionen nach höchstens 30 Minuten Einweisung selbstständig [ANNAHME A-12]. |
| NF-2 | Kinderoberfläche: Bedienung ohne Lesen der Anleitung möglich (Vorlesefunktion/Audio, große Schaltflächen) ab Klasse 1. |
| NF-3 | Daten nur in der EU; keine Klarnamen; Transportverschlüsselung. |
| NF-4 | Budget 0 €: Betrieb ausschließlich mit GitHub Free und Supabase Free (A-01). Die Pausierung von Supabase Free nach 7 Tagen ohne Nutzung darf den Schulbetrieb nicht unbemerkt unterbrechen (A-15). |
| NF-5 | Betrieb ohne eigenen Server und ohne IT-Personal; Wartung durch eine Person in ≤ 2 Std./Monat. |
| NF-6 | Antwortzeit Klassenansicht ≤ 2 s bei 25 Kindern und 10 Zeitpunkten. |
| NF-7 | Barrierearmut: Kontraste und Schriftgrößen nach WCAG 2.1 AA als Ziel [ANNAHME]. |
| NF-8 | Nachvollziehbarkeit: Jede Zahl im System lässt sich auf Import oder Aufgabe und Regelversion zurückführen. |

## 6 Abnahme

Abnahme durch die Schulleitung nach Pilot, Kriterien in docs/08_abnahme.md. Voraussetzung: Freigabe Datenschutz (G1).

## 7 Freigabe

| Rolle | Name | Datum | Unterschrift |
|---|---|---|---|
| Schulleitung | [Name nicht im öffentlichen Repo] | | |
| Projektverantwortlicher | [Name nicht im öffentlichen Repo] | | |
