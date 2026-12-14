# 07 Datenschutzkonzept (Entwurf zur Freigabe durch Schulleitung und DSB)

## 1 Verantwortlicher und Beteiligte
Verantwortlich: Sonnenschule Hamm, vertreten durch die Schulleitung. DSB: [INFORMATION FEHLT, I-03].
Auftragsverarbeiter: Supabase (Datenbank, Auth, Region Frankfurt) – AV-Vertrag erforderlich (B-04).
GitHub Pages: liefert nur statische Dateien aus, verarbeitet aber IP-Adressen der Aufrufenden (R-13, DSB-Bewertung offen).
Repo öffentlich: Es darf nur Code und erfundene Testdaten enthalten. Prüfauftrag R-16 (Beispieldaten des Bestands).

## 2 Zweck und Rechtsgrundlage
Zweck: Lernstandsdiagnose, Auswertung und Förderplanung im Rahmen des Bildungsauftrags.
Rechtsgrundlage: Art. 6 Abs. 1 lit. e DSGVO i. V. m. SchulG NRW § 120 und VO-DV I [ANNAHME A-19, Prüfung DSB].

## 3 Datenkategorien (Datenminimierung)
| Kategorie | Gespeichert | Nicht gespeichert |
|---|---|---|
| Kind | Kennung, Klasse, Jahrgang, Abgangsdatum | Name, Geburtsdatum, Adresse, Geschlecht, Herkunft, Gesundheitsdaten |
| Leistung | Ergebniswerte, Antworten auf eigene Aufgaben | Original-PDF/xlsx, Testhefte |
| Förderung | Ziele, Maßnahmen, Termine, Überprüfung | Diagnosen, AO-SF-Gutachten |
| Lehrkraft | E-Mail, Rolle, Klassenzuordnung, Protokolleinträge | — |

## 4 Pseudonymisierung
Kennung: vom Verlag bzw. in den Ergebnistabellen vergebene Schüler-ID wie im Bestand. Zuordnungsliste nur im
Verlagsportal bzw. bei der Lehrkraft außerhalb des Systems (A-08). Freitextfelder: Hinweis „keine Namen“, Warnung bei großgeschriebenen Wörtern, die nicht im Fachwortschatz stehen [ANNAHME: einfache Heuristik].

## 5 Rollen
Siehe Pflichtenheft 4.7. Konten nur für Erwachsene; Kinder über Sitzungscode (ADR-002).

## 6 Löschkonzept
| Daten | Frist | Mechanismus |
|---|---|---|
| Kind mit Befunden, Förderstufen, Förderplänen, Fallbesprechungen, Antworten, Klassenzuordnungen | Ende des Schuljahres nach Abgang [ANNAHME A-14; Frist nach VO-DV I: INFORMATION FEHLT] | Funktion loeschen_faellig (Migration 0006): pg_cron monatlich (I-17) oder Schulleitung in der App; Abgang setzt der Schuljahreswechsel (Klasse 4) oder die Schulleitung von Hand |
| Sitzungen ohne Antworten | 30 Tage | im selben Löschlauf |
| Lehrkraftkonto | 3 Monate nach Ausscheiden [ANNAHME] | manuell, Schulleitung |
| Protokoll | 1 Jahr [ANNAHME] | im selben Löschlauf |
| Backups | rollierend 8 Wochen [ANNAHME] | Action |

## 7 Technische und organisatorische Maßnahmen (Auszug)
TLS; Speicherung EU; Row Level Security; Passwortregeln Supabase Auth; Protokoll; kein Tracking; keine
Drittskripte; Backups verschlüsselt; Wiederherstellungstest je Halbjahr; Einweisung der Lehrkräfte.

## 8 Prüfung DSFA (Art. 35 DSGVO)
Merkmale, die für eine DSFA sprechen: Daten von Kindern (schutzbedürftige Betroffene), systematische Bewertung
von Leistungen, Verlaufsprofile. Dagegen: Pseudonymisierung, keine automatisierte Entscheidung mit Rechtswirkung,
kleiner Umfang (≈ 350 Kinder). Vorschlag Projektleitung: DSFA durchführen, weil zwei Kriterien der gängigen
Prüflisten (schutzbedürftige Betroffene, Bewertung/Profiling) erfüllt sein dürften [ANNAHME; Entscheidung DSB].
[INFORMATION FEHLT: maßgebliche DSFA-Muss-Liste der Aufsichtsbehörde NRW geprüft]

## 9 Freigabe
| Rolle | Name | Datum | Ergebnis |
|---|---|---|---|
| Schulleitung | [Name nicht im öffentlichen Repo] | | |
| DSB | [Name nicht im öffentlichen Repo] | | |
