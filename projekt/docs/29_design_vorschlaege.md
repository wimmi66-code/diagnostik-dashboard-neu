# Design-Vorschläge: weniger Information, klare Ampel, leichtere Bedienung

Stand 14.12.2026; Entwürfe vom Auftraggeber freigegeben, umgesetzt in PR #23 (S17). Anlass: Wunsch des Auftraggebers. Die App soll sich besser vorführen lassen, auf den ersten Blick weniger zeigen und für alle Lehrkräfte ohne Einweisung bedienbar sein. Das Kollegium ist überwiegend älter und nimmt Hürden schlechter hin.

Entwürfe (privat, nur für den Auftraggeber sichtbar, bis er sie teilt): Design-Leinwand „Diagnose-Dashboard: Design-Vorschläge“ mit vier Tafeln: Start, Klasse, Kind und Regeln. Alle Zahlen und Kennungen darin sind erfunden.

## Befund am heutigen Stand (main, Beispieldaten)
- Die Klassenansicht zeigt eine Tabelle mit 24 Zeilen × 5 T-Werten, Kürzel wie ZV, OV, AD, SU, darüber ein Diagramm mit Median und Interquartilsbereich. Wer nur wissen will, wer Förderung braucht, muss die Zahlen selbst lesen.
- Das Kinderprofil ist bei 3 Fächern etwa 2 200 px lang. Jedes Fach hat ein Diagramm, ein Formular zur Förderstufe und Fachbegriffe (PR, T, Regelversion).
- Farben: Rot, Rosa, Grau und Blau für vier Leistungsbereiche. Das ist keine Ampel, und Blau steht zugleich für Knöpfe.
- Grundschrift 14 bis 15 px, viele kleine Zweitknöpfe.

## Vorschläge
1. **Ampel mit drei Zuständen** (Farbe, Form und Wort): ■ Fördern (T unter 35 oder Risikobefund), ▲ Beobachten (T 35 bis 39), ● Im Plan (T ab 40). Die Grenzen sind dieselben wie heute in der App, nur die Darstellung ändert sich. Rot, Gelb und Grün kommen nur noch in der Ampel vor.
2. **Start nach Rolle**: drei große Wege (Meine Klasse, Ein Kind, Kurzaufgabe starten) und eine Liste „Das steht an“ mit fälligen Überprüfungen und offenen Freitexten. Die Schulauswertung steht als Textlink darunter.
3. **Klasse: Ampel zuerst.** Drei Kacheln mit der Zahl der Kinder je Zustand, darunter nur die Kinder mit Fördern oder Beobachten. Die übrigen sind eingeklappt. T-Werte erscheinen erst nach „Zahlen zeigen“.
4. **Kind: ein Satz je Fach.** Ganz oben steht „Jetzt zu tun“. Je Fach folgen Ampel, ein Satz zum Stand und der nächste Schritt. Diagramme liegen hinter „Verlauf zeigen“. Förderstufe, Fallbesprechung und Druck stehen unter „Seltener gebraucht“.
5. **Lesbarkeit**: Grundschrift 18 px, Knöpfe mindestens 48 px hoch, höchstens drei Hauptaktionen je Seite, „Zurück“ immer oben links, Kürzel ausgeschrieben (Wortliste auf Tafel 4).
6. **Beispiele zum Vorführen** (B-57, PR #22): Aufgabensets Rechtschreibung Klasse 2 und Sprachgebrauch Klasse 3 im lokalen Modus.

## Grundlage der Beispielaufgaben
Die Aufgaben sind eigene und kriteriumsorientiert, mit je 4 Aufgaben pro Kompetenz. Sie stammen aus keinem geschützten Test.
- Rechtschreibung Klasse 2: lautgetreu schreiben (Silben legen, richtige Schreibung wählen); Wortende durch Verlängern klären (b/p, d/t, g/k, z. B. „Hund – die Hunde“). Das Verlängern ist eine verbreitete Rechtschreibstrategie im Anfangsunterricht.
- Sprachgebrauch Klasse 3: Wortarten erkennen (Nomen, Verb, Adjektiv); Satzschlusszeichen setzen (Punkt, Fragezeichen, Ausrufezeichen).
- Abgleich mit den Kompetenzerwartungen des Lehrplans Deutsch Grundschule NRW: [INFORMATION FEHLT: Zuordnung je Aufgabe zur Kompetenzerwartung; prüft die Fachkonferenz, B-21, B-23].

## Entscheidungen, die nicht bei der Projektleitung liegen
- Ampelgrenzen T 35 und T 40 als Schulstandard: Fachkonferenz (Vorschlag als C6 für den 05.02.2027).
- Ob die Lehrkräfte die Ansichten so verstehen: Usability-Test B-35 mit 3 bis 5 Lehrkräften, darunter ältere Kolleginnen und Kollegen. Die Umsetzung von B-58 bis B-61 erst nach Freigabe der Entwürfe durch den Auftraggeber.

## Stories (Vorschlag, S17)
| ID | Inhalt | SP |
|---|---|---|
| B-58 | Ampel einheitlich in Klasse, Kind, Förderliste und Druck; Form und Wort zusätzlich zur Farbe | 2 |
| B-59 | Startseite nach Rolle mit „Das steht an“ | 2 |
| B-60 | Klassenansicht: Ampel-Kacheln, Kinder mit Förderung zuerst, „Zahlen zeigen“ | 2 |
| B-61 | Kinderprofil kompakt; Grundschrift 18 px, Knöpfe 48 px, Wortliste | 2 |
