# Abnahmetestprotokoll (B-36)

Grundlage: Abnahmekriterien AK-01 bis AK-08 (docs/08). Abnahme bei G4 durch die Schulleitung. Stand der Vorlage: 14.12.2026, S14.

Das Protokoll hat zwei Teile. Teil A sind die automatischen Tests; sie laufen ohne echte Daten, und ihr Ergebnis trägt die Projektleitung vor der Abnahme ein. Teil B prüft die Schulleitung in der App am echten Projekt. Ins Protokoll kommen nur Kennungen, Zahlen und ja/nein, nie Namen von Kindern oder Beschäftigten, nie Ergebniswerte einzelner Kinder.

Ergebnis je Zeile: **bestanden**, **nicht bestanden** (mit Mangelnummer) oder **nicht geprüft** (mit Grund).

## Teil A: automatische Tests

Aufruf im Ordner `projekt/`: `npm test` (Regeln) und `tests/sql/run.sh` (Datenbank, lokales PostgreSQL mit allen Migrationen).

| Lauf | Datum | Commit | Regeltests | SQL-Prüfungen | Ergebnis |
|---|---|---|---|---|---|
| Probelauf | 14.12.2026 | projekt-dfg c292835 | 20 von 20 | 97 OK, 0 FEHLER | bestanden |
| Abnahmelauf | | | | | |

## Teil B: Prüfung durch die Schulleitung

### AK-01 Import
| Nr. | Schritt | Erwartet | Beleg aus Teil A | Ergebnis |
|---|---|---|---|---|
| 01.1 | Je eine echte Datei HSP, LRP, SLS, STOLLE einer Pilotklasse importieren | Vorschau zeigt Kennungen und Werte wie im Verlagsbogen; Stichprobe von 3 Kindern je Datei stimmt | KA12, I1 (Import und Rechte) | |
| 01.2 | Eine beschädigte Datei (z. B. umbenannte Textdatei) importieren | Datei wird mit Meldung abgewiesen, nichts gespeichert | – | |
| 01.3 | Dieselbe Datei ein zweites Mal speichern | Hinweis „Dieser Test ist bereits gespeichert“ mit Wahl ersetzen oder überspringen; keine doppelten Ergebnisse | Eindeutigkeit test (verfahren, version, klasse, schuljahr, datum) | |

### AK-02 Risikogruppe und Ampel
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 02.1 | Für 2 Klassen die Risikokinder von Hand aus den Verlagsbögen zählen (Grenzen: SLS LQ < 90, STOLLE PR < 25, HSP T < 40, LRP PR < 15) | Zahl und Kennungen stimmen mit der Klassenansicht überein | T-R-01 bis T-R-04 | |
| 02.2 | Ampel der beiden Klassen prüfen | unter 20 % grün, 20 bis 30 % gelb, über 30 % rot | T-R-05, T-R-06 | |

### AK-03 Kurzaufgaben
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 03.1 | Nutzungsabfrage: Sitzungen je Pilotklasse (Sitzung › Ergebnis) | 4 Pilotklassen mit je mindestens 1 Sitzung | – | |
| 03.2 | Auf einem iPad die Sitzung öffnen, nach 2 Aufgaben WLAN ausschalten, 2 weitere beantworten, WLAN wieder an | Alle 4 Antworten kommen an; nichts doppelt | KA7 (Puffer), KA11 | |
| 03.3 | Freitext-Antwort unter „Ergebnis“ bewerten | Quote zählt sie danach mit | KA16a–e | |

### AK-04 Förderplan
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 04.1 | Förderempfehlung für ein Kind mit Risikobefund öffnen | Jedes Ziel nennt einen Befund und die Regel | T-F-01, T-F-02, T-F-03 | |
| 04.2 | Plan als Lehrkraft einer fremden Klasse freigeben | abgewiesen | T3, F3 | |
| 04.3 | Ausdruck eines nicht freigegebenen Plans | als Entwurf gekennzeichnet, mit Zeile für Prüfung durch die Lehrkraft | – | |
| 04.4 | Freigegebenen Plan ändern | nicht möglich; nur Fortschreibung als neue Version | T6, F4, V4 | |

### AK-05 Sperrbegriffe
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 05.1 | In 5 Empfehlungen und Hinweisen nach Aussagen zu Versetzung, Schullaufbahn oder sonderpädagogischem Unterstützungsbedarf suchen | keine | T-KI-03, T-S-07 | |

### AK-06 Rechte und Löschung
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 06.1 | Mit dem Konto einer Lehrkraft anmelden | nur zugeordnete Klassen sichtbar; Import fremder Klassen gesperrt | T1, R1–R5, SJ6, B-09 | |
| 06.2 | Mit einem Fachkonferenz-Konto anmelden | keine Ergebnisse von Kindern, kein Import | K2, KA16a | |
| 06.3 | Verwaltung › „Löschung nach Frist“: Vorschau lesen | Zahl fälliger Kinder passt zu den Abgängen (A-14) | L3, SJ8 | |
| 06.4 | Löschlauf ausführen (erst nach dem Schuljahreswechsel 2027) | Kinder gelöscht, Protokolleintrag vorhanden | T8, L3 | |

### AK-07 Bedienbarkeit
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 07.1 | Usability-Test nach docs/22 mit 3 Lehrkräften | alle 5 Aufgaben U1–U5 ohne Hilfe nach höchstens 30 Minuten Einweisung | Protokolle docs/22 | |

### AK-08 Datenschutz
| Nr. | Schritt | Erwartet | Beleg | Ergebnis |
|---|---|---|---|---|
| 08.1 | Freigabe der oder des Datenschutzbeauftragten | liegt schriftlich vor | docs/07, docs/11 | |
| 08.2 | AV-Vertrag mit Supabase | abgelegt (Ort, nicht Inhalt, hier eintragen) | docs/12 | |
| 08.3 | Stichprobe: 50 zufällige Zeilen aus `kind` und `ergebnis` im SQL Editor | nur Kennungen, keine Klarnamen | M6 (Kennungsformat) | |
| 08.4 | Sicherung zurückspielen: Probe nach docs/23 in einem zweiten Projekt | Prüfabfrage überall „ok“ | B-54a, lokale Probe | |

## Mängel
| Nr. | AK | Beschreibung | Schwere (A = Abnahme verhindert, B = vor Echtbetrieb beheben, C = später) | Frist | erledigt |
|---|---|---|---|---|---|
| | | | | | |

## Erklärung
Abnahme erteilt: ja / ja mit Mängeln der Klasse B und C / nein

Datum: __________ · Schulleitung (Kürzel): ______ · Projektleitung (Kürzel): ______

Das unterschriebene Exemplar liegt in der IServ-Wolke (Diagnostik › Projekt), nicht im Repository.
