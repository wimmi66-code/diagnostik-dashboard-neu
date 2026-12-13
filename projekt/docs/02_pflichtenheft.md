# 02 Pflichtenheft – dfg-nrw

Version 0.1 · 13.12.2026 · Status: Entwurf zur Freigabe (Gate G1) · Bezug: Lastenheft 0.1

## 1 Lösungsüberblick

Ausbau des Bestands-Dashboards in drei Modulen:

| Modul | Zweck | Nutzer | Gerät |
|---|---|---|---|
| M1 Auswertung (Bestand + Verlauf) | Import, Risikogruppen, Ampel, Verlauf, Export | Lehrkraft, Schulleitung | PC |
| M2 Kurzaufgaben | eigene Lernverlaufsdiagnostik | Kinder (Sitzung), Lehrkraft (Start, Auswertung) | iPad, PC |
| M3 Förderplanung | regelbasierter Vorschlag, Bearbeitung, Freigabe, Überprüfung | Lehrkraft | PC |

## 2 Architektur

```
 iPad (Kind)  ─┐                         ┌─ Supabase (Region Frankfurt, EU)
               ├─ PWA (statisch, GitHub ─┤   Postgres + Row Level Security
 PC (Lehrkraft)┘   Pages, HTTPS)         │   Auth (E-Mail/Passwort, nur Erwachsene)
                                         │   Edge Function „sitzung“ (Sitzungscodes Kinder)
                                         │   pg_cron: Löschroutine, Erinnerungen
                                         └─ keine weiteren Dienste
```

Entscheidungen: ADR-001 (Plattform beibehalten), ADR-002 (Kinder ohne Konto), ADR-003 (regelbasiert statt KI).

- Frontend: Vanilla JavaScript ohne Build-Schritt (js/app.js, parser.js, store.js, analysen.js, spiegel.js, tabellen.js,
  iserv-export.js). Neue Module als eigene Dateien in js/ und eigene Reiter, eingebracht nur per Pull Request.
- Bestandsschema (supabase/schema.sql): Tabellen profile, zuordnung, test, ergebnis, spiegel_notiz mit RLS; Rollen
  'leitung' und Lehrkraft. Erweiterung als additive Migration projekt/supabase/migrations/0002_additiv.sql
  (ADR-004, docs/14); 0001_schema.sql bleibt Zielbild-Referenz. Kurzaufgaben folgen in 0003.
- Tarif: nur Supabase Free und GitHub Free (A-01). Edge Functions sind im Free-Tarif enthalten (500.000 Aufrufe
  je Monat laut Supabase-Preisseite, Stand 12/2026); pg_cron: im Projekt unter Database › Extensions prüfen [INFORMATION FEHLT, I-17]; Ersatz ohne Edge Function: Sitzungscodes über eine Postgres-Funktion (security definer). PDF-/xlsx-Parsing bleibt im Browser, damit Rohdateien die Schule nicht verlassen; gespeichert werden nur
  extrahierte Werte.
- Offline: Kurzaufgaben laufen nach Sitzungsstart ohne Netz weiter; Antworten werden lokal gepuffert (IndexedDB)
  und beim nächsten Netzkontakt übertragen. Puffer wird nach erfolgreicher Übertragung gelöscht.
- Keine externen Skripte, Schriften oder Analysedienste zur Laufzeit (kein Tracking).

## 3 Datenmodell

Vollständiges Schema: supabase/migrations/0001_schema.sql. Kernobjekte:

| Tabelle | Inhalt | Personenbezug |
|---|---|---|
| schuljahr, klasse | Schuljahr, Klasse (Jahrgang 1–4, Zug a–d) | nein |
| kind | Kennung (z. B. „K7F3Q“), aktuelle Klasse, Abgangsdatum | pseudonym |
| lehrkraft_klasse | Zuordnung Benutzer ↔ Klasse | Benutzer-ID |
| messzeitpunkt | Schuljahr, Verfahren, Datum, Bezeichnung | nein |
| befund | Kind, Messzeitpunkt, Bereich, Teilbereich, Wertart (PR, T, LQ, Rohwert, Lösungsquote), Wert, Quelle (Import-ID/Sitzungs-ID) | pseudonym |
| regelversion | JSON der Risikoregeln, gültig ab, freigegeben von | nein |
| kompetenz | Knoten des Kompetenzmodells | nein |
| aufgabe, aufgabenset | eigene Kurzaufgaben (Inhalt, Kompetenz, Niveau, Lösung) | nein |
| sitzung, antwort | Testsitzung, Antworten je Aufgabe | pseudonym |
| massnahme | Maßnahmenkatalog | nein |
| foerderplan, foerderziel, foerderziel_befund | Plan, Ziele, Verweise auf Befunde | pseudonym |
| protokoll | Ereignis, Benutzer, Zeit, Objekt | Benutzer-ID |

## 4 Funktionen

### 4.1 Import (LH-A1–A4)
- Parser je Verfahren als eigenes Modul mit Eingabeprüfung: unbekanntes Layout → Abbruch mit Meldung, kein Teilimport.
- Vor dem Speichern Vorschau mit Anzahl Kinder, unbekannten Kennungen, Wertebereich-Verstößen.
- Doppelter Import für Kind + Messzeitpunkt + Teilbereich: Abfrage „ersetzen / überspringen“.
- Gespeichert werden nur Ergebniswerte, nie die Datei.

### 4.2 Risikoregeln (LH-B3, LH-B4)
Datei config/risikoregeln.json, in die Tabelle regelversion übernommen. Regel = Verfahren, Teilbereich, Wertart,
Vergleich, Schwelle. Ampel = Anteil Kinder mit ≥ 1 Risikobefund im Bereich je Klasse/Jahrgang.
Grenzwerte exakt wie heute: Anteil < 20 % Grün, 20–30 % Gelb, > 30 % Rot. Randfall 30,0 %: Gelb (Lesart „über 30 %“).

### 4.3 Verlauf (LH-B1, B2, B6)
- Zeitachse je Kind und Bereich. Normierte Werte (PR/T/LQ) und kriteriumsorientierte Werte (Lösungsquote) in
  getrennten Diagrammen, nie auf einer gemeinsamen Achse.
- Hinweis bei kriteriumsorientierten Werten: „Eigene Aufgaben, nicht normiert. Vergleich nur mit früheren Ergebnissen dieses Kindes.“

### 4.4 Kurzaufgaben (LH-A5, A6)
- Lehrkraft wählt Klasse, Kinder, Aufgabenset → System erzeugt Sitzungscode (6 Zeichen, gültig 90 Min, A-09).
- iPad: Code eingeben, Kind tippt seine Kennungskarte an (Liste der Kennungen der Sitzung mit Symbol, keine Namen) [ANNAHME].
- Aufgabentypen v1: Auswahl (Multiple Choice), Zuordnen, Zahleneingabe, Wort aus Silben/Buchstaben legen.
  Audio-Instruktion für Klasse 1–2 (Aufnahme durch Lehrkraft oder Sprachsynthese des Geräts [ANNAHME]).
- Auswertung automatisch: Lösungsquote je Kompetenz; Stufen nach config/kriterien.json (A-10).
- Freie Texteingaben (z. B. Diktat) werden nicht automatisch bewertet, sondern der Lehrkraft zur Bewertung vorgelegt.
- Aufgaben werden von der Schule selbst entwickelt, je Aufgabe Kompetenz-ID und Niveau 1–3 [ANNAHME]. Keine
  Übernahme aus geschützten Verfahren; Prüfvermerk „Eigenentwicklung bestätigt“ ist Pflichtfeld.

### 4.5 Förderplanvorschlag (LH-C1–C4)
Algorithmus (deterministisch, erklärbar):
1. Sammle Befunde des Kindes aus den letzten 2 Messzeitpunkten je Bereich.
2. Markiere Befunde als „Förderbedarf“, wenn eine Risikoregel greift oder eine Kompetenz „noch nicht“ erreicht ist.
3. Ordne jedem markierten Befund über die Zuordnungstabelle (kompetenzmodell/zuordnung.yaml) eine Kompetenz zu.
4. Je Kompetenz ein Förderziel aus der Zielformulierung des Kompetenzmodells; höchstens 3 Ziele je Plan,
   priorisiert nach Bereich (Lesen vor Rechtschreibung vor Sprachgebrauch; Mathematik parallel) [ANNAHME, fachlich zu bestätigen].
5. Je Ziel 1–3 Maßnahmen aus dem Maßnahmenkatalog, gefiltert nach Kompetenz und Jahrgang.
6. Zeitraum 8 Wochen, Überprüfungstermin = Ende Zeitraum (A-11).
7. Speichere Vorschlag mit Status „Entwurf“, Regelversion und Verweisen foerderziel_befund.

Status: Entwurf → in Bearbeitung → freigegeben → überprüft (erreicht/teilweise/nicht) → fortgeschrieben.
Freigabe nur durch Rolle Lehrkraft der Klasse oder Schulleitung; Freigabe setzt Benutzer-ID und Zeit, danach
sind Änderungen nur als neue Version möglich.

Sperrliste: Ausgabetexte dürfen die Begriffe „sonderpädagogisch“, „Förderschule“, „AO-SF“, „Versetzung“,
„Wiederholung“, „Schulform“ nicht automatisch erzeugen (Test T-KI-03).

### 4.5a Förderstufen und Einzelfall (LH-C8–C10)
Regelwerk config/foerderstufen.json, Funktion `foerderstufe` in app/src/regeln.js (Tests T-S-01 bis T-S-07). Eingabe: Befunde eines
Bereichs, zuletzt bestätigte Stufe, Ergebnis der letzten Planüberprüfung. Ausgabe: Stufe, Begründungen mit Befund-IDs, Rahmen
(Gruppe, Häufigkeit, Überprüfungsintervall). Neue Tabellen: `foerderstufe` (Kind, Bereich, vorgeschlagen, bestätigt, bestätigt_von,
begruendung, datum) und `fallbesprechung` (Kind, Datum, beteiligte Rollen, Beschluss, nächster Termin; keine Namen). Fachliches
Konzept und Grenzen: docs/13.

### 4.6 Export (LH-B5, C6)
xlsx wie Bestand, ergänzt um Blätter „Verlauf“ und „Förderpläne (freigegeben)“. Druckansicht Förderplan mit Kennung
und leerem Namensfeld.

### 4.6a Verfügbarkeit (NF-4, A-15)
Geplanter Workflow alle 3 Tage: eine Leseabfrage gegen Supabase, Schlüssel als GitHub-Secret. Schlägt sie fehl, legt der
Workflow ein GitHub-Issue „Supabase nicht erreichbar“ an. Die App zeigt beim Laden einer pausierten Datenbank einen
verständlichen Hinweis statt eines leeren Bildschirms.

### 4.7 Rollen und Rechte (LH-D1, D2)

| Recht | Schulleitung | Lehrkraft | Fachkonferenz |
|---|---|---|---|
| Ergebnisse eigene Klassen lesen | ja | ja | nein |
| Ergebnisse aller Klassen lesen | ja | nein | nein |
| Importieren | alle Klassen | eigene Klassen | nein |
| Sitzung starten | ja | eigene Klassen | nein |
| Förderplan bearbeiten/freigeben | ja | eigene Klassen | nein |
| Kompetenzmodell, Aufgaben, Maßnahmen pflegen | ja | nein | ja |
| Regelversion freigeben | ja | nein | nein |
| Benutzer verwalten | ja | nein | nein |

Verlauf (E-03, [ANNAHME A-28]): Die Lehrkraft sieht alle Befunde der Kinder, die im jüngsten Schuljahr mit Daten in
ihrer Klasse sind, auch aus früheren Klassen; Kinder, die ihre Klasse verlassen haben, sieht sie nicht mehr.
Durchgesetzt per Row Level Security in Postgres, nicht nur im Frontend. Rollennamen werden an den Bestand angepasst ('leitung').

### 4.8 Löschung (LH-D4)
pg_cron-Job monatlich (falls im Free-Tarif nicht verfügbar: geplanter GitHub-Actions-Workflow ruft die Löschfunktion auf): löscht Kinder mit Abgangsdatum vor Fristende samt Befunden, Antworten und Förderplänen
(Frist nach Löschkonzept, A-14). Sitzungscodes nach Ablauf sofort ungültig, Sitzungsdaten ohne Antworten nach 30 Tagen gelöscht.

## 5 Kompetenzmodell

Struktur in kompetenzmodell/kompetenzmodell.yaml, gegliedert nach den Bereichen der Lehrpläne NRW 2021. Die
Kompetenzbeschreibungen werden aus dem Lehrplan zitiert (mit Seitenangabe) oder von der Fachkonferenz formuliert.
Version 0.1 enthält nur die Gliederung; Inhalte füllt Iteration S2 (B-15) mit den Fachlehrkräften (A-17).

## 6 Qualitätssicherung

| Prüfung | Werkzeug | Wann |
|---|---|---|
| Regeltests (Risiko, Ampel, Förderplan) | tests/ mit festen Testdaten, Python oder JS | jede Änderung (CI) |
| RLS-Tests: Lehrkraft A sieht Klasse B nicht | SQL-Testskript gegen lokale Supabase | jede Schemaänderung |
| Import-Tests mit anonymisierten Beispieldateien | — | jede Parseränderung |
| Usability-Test 30-Minuten-Kriterium | 3 Lehrkräfte, Aufgabenliste docs/08_abnahme.md | S11 |
| iPad-Test | 2 Geräte, Klasse 1 und 4 | S9 |

## 7 Rückverfolgbarkeit

| Lastenheft | Pflichtenheft | Backlog | Abnahmetest |
|---|---|---|---|
| LH-A1–A4 | 4.1 | E2 | AK-01 |
| LH-A5–A7 | 4.4 | E4 | AK-03 |
| LH-B1–B6 | 4.2, 4.3 | E3 | AK-02 |
| LH-C1–C6 | 4.5, 4.6 | E5 | AK-04, AK-05 |
| LH-D1–D5 | 4.7, 4.8 | E1, E6 | AK-06 |
| NF-1 | 6 | E7 | AK-07 |
| NF-3, 3.2 | 4.7, 4.8, docs/07 | E1 | AK-08 |
