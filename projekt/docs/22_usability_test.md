# 22 Usability-Test (B-35, AK-07, NF-1)

Ziel: Drei Lehrkräfte erledigen nach höchstens 30 Minuten Einweisung (docs/21) die Aufgaben aus AK-07 selbstständig.
Kennzahl „Einweisungsdauer“ (docs/06): Minuten bis zur selbstständigen Erledigung, Ziel ≤ 30.

## 1 Rahmen
- Teilnehmende: 3 Lehrkräfte, möglichst eine aus Klasse 1/2 und eine, die die App noch nicht kennt [INFORMATION FEHLT: Namen und Termin, Auswahl durch die Schulleitung].
- Dauer je Person: 30 Min Einweisung, danach 20 Min Test, 10 Min Nachgespräch. Einzeln, nicht in der Gruppe.
- Ort und Geräte: Schul-PC und ein iPad.
- Daten: nur fiktive Testdaten. Vorschlag: ein Testkonto „Lehrkraft Test“, der eine Klasse mit den Demodaten (`demo/TESTDATEN_Demo_2025-27.csv`, Dateiname beginnt mit TESTDATEN) zugeordnet ist. Danach löscht die Schulleitung die Testdaten über Verwaltung › „Alle Testdaten löschen“ [ANNAHME A-37].
- Leitung: Projektleitung oder Schulleitung. Eine zweite Person protokolliert. Während des Tests hilft niemand ungefragt. Fragt die Testperson, zählt die Antwort als Hilfe.
- Protokoll ohne Namen: Testperson T1, T2, T3.

## 2 Aufgaben

| Nr | Aufgabe (so vorlesen) | Erfolgreich, wenn |
|---|---|---|
| U1 | „Öffnen Sie die Ergebnisse Ihrer Klasse im letzten Rechtschreibtest. Wie viele Kinder liegen unter T 40?“ | richtige Zahl genannt |
| U2 | „Suchen Sie das Kind mit der Kennung [vorher festlegen]. Wie hat es sich im Lesen seit dem letzten Schuljahr entwickelt?“ | Kinderprofil offen, Verlauf richtig beschrieben |
| U3 | „Bestätigen Sie für dieses Kind die vorgeschlagene Förderstufe in Mathematik oder ändern Sie sie mit Begründung.“ | Stufe gespeichert, ggf. mit Begründung |
| U4 | „Erstellen Sie einen Förderplan-Vorschlag, ändern Sie eine Maßnahme und geben Sie den Plan frei.“ | Plan freigegeben, Änderung sichtbar |
| U5 | „Starten Sie eine Testsitzung mit dem Demo-Set für zwei Kinder. Lösen Sie am iPad als eines der Kinder zwei Aufgaben. Sehen Sie sich das Ergebnis an und beenden Sie die Sitzung.“ | Sitzung beendet, Ergebnis gelesen |

U1 bis U5 decken AK-07 ab (Klassenansicht, Verlauf, Sitzung starten, Förderplan ändern und freigeben). U4 erzeugt einen freigegebenen Plan zu einer Testkennung. Freigegebene Pläne lassen sich in der App nicht löschen; nach dem Test im SQL Editor entfernen (docs/25, Abschnitt 2, Schritt 5). Erst danach lassen sich die TESTDATEN-Tests löschen.

## 3 Protokollbogen (je Testperson eine Kopie)

Testperson: T__ · Datum: ________ · Einweisung von __:__ bis __:__ · Gerät: ________

| Nr | Erfolg (ja / mit Hilfe / nein) | Zeit (Min) | Hilfen (Anzahl) | Beobachtung (Wortlaut, Suchwege, Fehlklicks) |
|---|---|---|---|---|
| U1 | | | | |
| U2 | | | | |
| U3 | | | | |
| U4 | | | | |
| U5 | | | | |

Nachgespräch (Stichworte, keine Namen):
1. Was war am schwierigsten?
2. Gab es Begriffe, die Sie nicht verstanden haben?
3. Hat etwas wie eine Diagnose oder eine Laufbahnempfehlung gewirkt? (R-08, R-22)
4. Würden Sie die App im Unterricht nutzen? Was fehlt dafür?

## 4 Auswertung
- AK-07 erfüllt, wenn alle drei Personen U1 bis U5 ohne Hilfe lösen. U5 darf eine Hilfe am iPad enthalten (WLAN, Geräteeinstellung).
- Jede Stelle, an der zwei von drei Personen stocken, wird ein Backlog-Eintrag mit Priorität nach Schwere: hoch (Aufgabe nicht lösbar), mittel (nur mit Hilfe), niedrig (Umweg).
- Ergebnis als Tabelle (T1–T3 × U1–U5) im Statusbericht der Iteration, Befunde mit Nummer im Backlog.

## 5 Bekannte Schwachstellen vor dem Test (Durchsicht der Projektleitung, 14.12.2026)
- Freitext-Antworten erscheinen in der Auswertung nur als „offen“. Ansehen und Bewerten fehlt in der App, obwohl die Testsitzung „Freitext-Antworten bewerten Sie selbst“ ankündigt. Die Datenbank erlaubt die Bewertung seit 0005 (Recht antwort_bewerten). Vorschlag B-55.
- Eine verschlüsselte Sicherung lässt sich prüfen, aber nicht zurückspielen. Vorschlag B-54. Das betrifft die Schulleitung, nicht den Test.
