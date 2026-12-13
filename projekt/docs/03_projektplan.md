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
| D1 | Demo Auswertung | Messzeitpunkte, Importvorschau, Verlauf je Kind, Regelversion mit Demodaten vorführbar | Projektverantwortlicher | 22.02.2027 |
| D2 | Demo Förderplanung | Vorschlag, Bearbeitung, Freigabe mit Demodaten vorführbar | Projektverantwortlicher | 22.03.2027 |
| D3 | Demo Kurzaufgaben | Sitzung am iPad, Auswertung mit fiktiven Kindern | Projektverantwortlicher | 14.05.2027 |
| G4a | Funktionsabnahme Demo | AK-01–AK-07 mit Demodaten erfüllt (AK-03 ohne Pilotnutzung) | Schulleitung | 11.06.2027 |
| G1 | Datenschutzfreigabe | Schul-Organisation in Supabase, AV-Vertrag, DSFA, Freigabe DSB | Schulleitung + DSB | vor Migration, Ziel 30.06.2027 [ANNAHME] |
| M | Migration | Anwendung im Schulprojekt, Demodaten entfernt, Konten eingerichtet | Projektverantwortlicher | Sommerferien 2027 [ANNAHME] |
| G4b | Abnahme nach Pilot | AK-03 und AK-08 mit echten Daten; Pilot ab SLS Aug/Sep 2027 | Schulleitung | [ANNAHME: Ende 1. Halbjahr 2027/28] |

Folge: Ein Pilot mit echten Daten im 2. Halbjahr 2026/27 entfällt (A-05 ersetzt durch A-23). Die Kapazität reicht für die
Muss-Funktionen erst bis Ende Mai 2027; ein früherer Wechsel wäre nur mit Teilumfang möglich.

## Iterationen

Kapazität in Storypoints (1 SP ≈ 2 Std.): 8 SP je Iteration, Ferien 4 SP, S1 und S13 je 6 SP. Summe 92 SP.

| It. | Zeitraum | Ziel | Kap. SP | Stories | SP | Ergebnis |
|---|---|---|---|---|---|---|
| S1 | 14.12.–27.12.2026 | Setup, Datenschutzunterlagen | 6 | B-01, B-03, B-04 | 6 | ein Repo, Unterlagen an DSB, AV-Vertrag |
| S2 | 28.12.2026–10.01.2027 | Bestandsaufnahme, Kompetenzmodell-Gliederung | 4 | B-02, B-15 | 5 | Ist-Datenmodell, Kompetenzmodell v0.2, G0 |
| S3 | 11.01.–24.01.2027 | Schema v1, Messzeitpunkte | 8 | B-05, B-07, B-29 | 7 | Migration auf Testprojekt |
| S4 | 25.01.–07.02.2027 | Rechte, Importvorschau, Regelversion | 8 | B-06, B-08, B-11 | 8 | – |
| S5 | 08.02.–21.02.2027 | Verlauf, Maßnahmenkatalog | 8 | B-12, B-24 | 7 | D1 |
| S6 | 22.02.–07.03.2027 | Förderplanvorschlag, Einweisung | 8 | B-25, B-34 | 7 | Vorschläge mit echten Daten (Entwurf) |
| S7 | 08.03.–21.03.2027 | Freigabe, Backup, Export | 8 | B-26, B-32, B-14 | 8 | D2 |
| S8 | 22.03.–04.04.2027 | Sitzungsstart (Ferien) | 4 | B-16 | 4 | Sitzungscodes |
| S9 | 05.04.–18.04.2027 | Kinderoberfläche iPad, Offline | 8 | B-17, B-18 | 8 | iPad-Test |
| S10 | 19.04.–02.05.2027 | Aufgabensets Lesen/Mathe, Auswertung | 8 | B-19, B-20 | 9 | Sitzungen mit fiktiven Kindern |
| S11 | 03.05.–16.05.2027 | Löschung, Schuljahreswechsel, Usability-Test | 8 | B-30, B-31, B-35 | 8 | D3 (14.05.) |
| S12 | 17.05.–30.05.2027 | Abnahmetests, Betriebshandbuch, Überprüfung | 8 | B-33, B-36, B-27 | 7 | Testprotokoll |
| S13 | 31.05.–13.06.2027 | Abnahme, Lehrkraft-Import | 6 | B-09 + Puffer | 2 | G4a (11.06.) |

Planungsergebnis: Muss-Umfang (81 SP) passt, Puffer 4 SP in S13. Nicht eingeplant sind die Soll-Stories B-13, B-21,
B-22, B-23, B-28 (16 SP). Damit fehlen bis zur Abnahme eigene Kurzaufgaben für Rechtschreibung und Sprachgebrauch;
Sprachgebrauch wäre dann gar nicht erfasst (Ziel Z-1 nur teilweise, R-15).

Entscheidung E-01 für die Schulleitung (bis G0): (a) Rechtschreibung/Sprachgebrauch nach der Abnahme liefern,
(b) eine zweite Person mit ca. 4 Std./Woche gewinnen, oder (c) Abnahme auf Ende Schuljahr verschieben.
Empfehlung Projektleitung: (a). Rechtschreibung ist über den HSP-Import abgedeckt, das Risiko bleibt beherrschbar.

## Offene Planungsentscheidung E-02 (Einzelfall/Förderstufen)
B-43 bis B-45 (8 SP) passen nicht in die Kapazität (Plan bereits über 92 SP). Varianten: (a) Kinderprofil und Förderstufen in S5–S7
vorziehen, Kurzaufgaben-Block (B-16–B-20) um eine Iteration verschieben; D3 → 28.05.2027, G4a → 25.06.2027. (b) Einzelfall nach G4a.
(c) zusätzliche Kapazität. Empfehlung Projektleitung: (a), weil Förderstufen auf vorhandenen Importdaten aufbauen und sofort Nutzen haben.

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
