# 03 Projektplan

Stand 13.12.2026 · Iterationen à 2 Wochen, Beginn montags · Kapazität 8 Std./Woche, Ferien 4 Std. [ANNAHME A-07]
Ferienlage nicht amtlich geprüft [ANNAHME A-06, I-07].

## Phasen (Entscheidung des Projektverantwortlichen vom 13.12.2026, Ä-04)

1. **Demo-Entwicklung:** Alle Funktionen nach Lasten- und Pflichtenheft werden im bestehenden, privaten Supabase-Projekt
   ausschließlich mit fiktiven Daten (demo/, B-39) gebaut und vorgeführt. Keine echten Daten.
2. **Migration:** Erst wenn alle Muss-Funktionen stehen: Supabase-Projekt der Schule (Organisation), AV-Vertrag,
   DSFA, Freigabe DSB, Übernahme der Anwendung.
3. **Pilot mit echten Daten** nach der Migration.

## Meilensteine und Gates

| Gate | Inhalt | Kriterium | Entscheider | Termin |
|---|---|---|---|---|
| G0 | Projektauftrag | Lastenheft freigegeben, Annahmen bestätigt | Schulleitung | 08.01.2027 |
| D1 | Demo Auswertung | Messzeitpunkte, Importvorschau, Verlauf je Kind, Kinderprofil, Regelversion mit Demodaten vorführbar | Projektverantwortlicher | 22.02.2027 |
| D2 | Demo Förderplanung | Vorschlag, Bearbeitung, Freigabe, Förderstufen, Fallbesprechung mit Demodaten vorführbar | Projektverantwortlicher | 22.03.2027 |
| D3 | Demo Kurzaufgaben | Sitzung am iPad, Auswertung mit fiktiven Kindern | Projektverantwortlicher | 28.05.2027 |
| G4a | Funktionsabnahme Demo | AK-01–AK-07 mit Demodaten erfüllt (AK-03 ohne Pilotnutzung) | Schulleitung | 25.06.2027 |
| G1 | Datenschutzfreigabe | Schul-Organisation in Supabase, AV-Vertrag, DSFA, Freigabe DSB | Schulleitung + DSB | vor Migration, Ziel 30.06.2027 [ANNAHME] |
| M | Migration | Anwendung im Schulprojekt, Demodaten entfernt, Konten eingerichtet | Projektverantwortlicher | Sommerferien 2027 [ANNAHME] |
| G4b | Abnahme nach Pilot | AK-03 und AK-08 mit echten Daten; Pilot ab SLS Aug/Sep 2027 | Schulleitung | [ANNAHME: Ende 1. Halbjahr 2027/28] |

Folge: Ein Pilot mit echten Daten im 2. Halbjahr 2026/27 entfällt (A-05 ersetzt durch A-23). Die Kapazität reicht für die
Muss-Funktionen erst bis Ende Mai 2027; ein früherer Wechsel wäre nur mit Teilumfang möglich.

## Iterationen

Kapazität in Storypoints (1 SP ≈ 2 Std.): 8 SP je Iteration, Ferien 4 SP, S1 und S13 je 6 SP. Summe 100 SP (mit S14, E-02).

| It. | Zeitraum | Ziel | Kap. SP | Stories | Ergebnis |
|---|---|---|---|---|---|
| S1 | 14.12.–27.12.2026 | Setup, Datenschutz, Demodaten, Förderstufen-Engine | 6 | B-01, B-03, B-38, B-39, B-42, B-29 (B-04 → Migration) | erledigt 13.12.2026 |
| S2 | 28.12.2026–10.01.2027 | Bestandsaufnahme, Kompetenzmodell-Gliederung | 4 | B-02, B-15 | Ist-Datenmodell, Kompetenzmodell v0.2, G0 |
| S3 | 11.01.–24.01.2027 | Schema v1, Messzeitpunkte, Demodaten nur lokal, Beschluss Förderstufen | 8 | B-05, B-07, B-40, B-46 | Migration im privaten Projekt |
| S4 | 25.01.–07.02.2027 | Rechte, Importvorschau, Regelversion | 8 | B-06, B-08, B-11 | – |
| S5 | 08.02.–21.02.2027 | Verlauf je Kind, Kinderprofil | 8 | B-12, B-43 | D1 (22.02.) |
| S6 | 22.02.–07.03.2027 | Maßnahmenkatalog, Förderplanvorschlag | 8 | B-24, B-25 | – |
| S7 | 08.03.–21.03.2027 | Freigabe, Förderstufen in Liste/Spiegel, Fallbesprechung | 8 | B-26, B-44, B-45 | D2 (22.03.) |
| S8 | 22.03.–04.04.2027 | Startseite mit Arbeitsbereichen, Keep-alive/Backup (Ferien) | 4 | B-52, B-32 | – |
| S9 | 05.04.–18.04.2027 | Sitzungsstart, Offline-Puffer, Import als Transaktion | 8 | B-16, B-18, B-47 | – |
| S10 | 19.04.–02.05.2027 | Kinderoberfläche iPad, Auswertung Kurzaufgaben | 8 | B-17, B-20 | iPad-Test |
| S11 | 03.05.–16.05.2027 | Aufgabensets Lesen/Mathe, Export | 8 | B-19, B-14 | – |
| S12 | 17.05.–30.05.2027 | Demodaten erweitert, Löschung, Schuljahreswechsel | 8 | B-41, B-30, B-31 | D3 (28.05.) |
| S13 | 31.05.–13.06.2027 | Einweisungsunterlage, Usability-Test, Betriebshandbuch | 6 | B-34, B-35, B-33 | 30-Min-Test |
| S14 | 14.06.–27.06.2027 | Abnahmetests, Lehrkraft-Import, Freitext bewerten, Rückspielprobe | 8 | B-36, B-09, B-55, B-54a + Puffer 1 (Ä-28) | G4a (25.06.) |
| S15 | 28.06.–11.07.2027 | Förderplan überprüfen und drucken, Entwicklung der Risikogruppe | 8 | B-28, B-27, B-13 (Ä-30) | vor Pilotstart |
| S16 | 12.07.–25.07.2027 | Browsertests, Rückspielen in der App | 8 | B-56, B-54, B-57 + Puffer 2 (Ä-32, Ä-33) | – |
| S17 | 26.07.–08.08.2027 | Ruhigere Oberfläche: Ampel, Start, Klasse, Kind | 8 | B-58, B-59, B-60, B-61 (Ä-33; erst nach Freigabe der Entwürfe) | – |
| S18 | 09.08.–22.08.2027 | Erprobung durch Lehrkräfte vorbereiten | 8 | B-62, B-63, B-64, B-65, B-66 + Puffer 1 (Ä-34, Ä-35) | – |

Nicht eingeplant: Soll-Stories B-21, B-23 (nach G4a, E-01); B-22 durch B-55 erledigt; B-10, B-37 (Ausbaustufe 2).
[INFORMATION FEHLT: Beginn der Sommerferien NRW 2027 – liegt er vor dem 25.06., rückt G4a vor die Ferien. Fällt S15 in die Ferien, gilt Kapazität 4 SP und B-13 rückt nach S16.]

## Entscheidung E-02 (13.12.2026, Projektverantwortlicher)
Variante (a): Kinderprofil, Förderstufen-Anzeige und Fallbesprechung in S5–S7; Kurzaufgaben-Block eine Iteration später; neue Iteration S14.

## Entscheidung E-03 (13.12.2026, Projektverantwortlicher)
Variante (a): Die Lehrkraft sieht die Befunde ihrer jetzigen Kinder auch aus früheren Klassen, nur lesend. Kinder, die ihre Klasse verlassen haben, sieht sie nicht mehr. Umgesetzt in Migration 0002 (`hat_kind`, `befund_v`, Tests R1–R5). Vor dem Pilot mit echten Daten der DSB zur Kenntnis geben.

## Arbeitsweise im Repo
- Projektunterlagen: Branch `projekt-dfg`, Ordner `projekt/`.
- App-Änderungen: je Story ein Feature-Branch `feature/B-xx-<kurz>`, Pull Request auf `main` mit Bezug auf Story und
  Abnahmetest. Merge erst nach Freigabe durch den Projektverantwortlichen. GitHub Pages veröffentlicht `main` sofort,
  deshalb wird nichts Unfertiges gemergt.
- `js/config.js` wird nie geändert oder committet.

## Iterationsablauf

| Termin in der Iteration | Was | Wer | Ergebnis |
|---|---|---|---|
| Tag 1 | Planung: Stories aus Backlog ziehen bis Kapazität | Projektleitung | Iterationsziel im Statusbericht |
| laufend | Umsetzung, Tests, Backlog-Status pflegen | Projektleitung | Commits, Status |
| Tag 10 | Review mit Schulleitung (15 Min) + Pilotlehrkraft | Projektleitung | Abnahme der Stories |
| Tag 10 | Retrospektive, Risiko- und Annahmenprüfung | Projektleitung | Statusbericht docs/statusberichte/SXX.md |

## Ausbaustufe 2 (nach G4, nicht geplant)
Rollout auf alle 16 Klassen, KI-Formulierungshilfe (LH-C7) nach eigener Rechts- und DSFA-Prüfung, Rostocker Rechentest.
