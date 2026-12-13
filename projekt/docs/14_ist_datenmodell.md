# Ist-Datenmodell des Dashboards (B-02)

Stand 13.12.2026, Iteration S2. Quelle: `supabase/schema.sql`, `supabase/update-jahrgangsspiegel.sql`, `js/store.js`, `js/app.js`, `js/spiegel.js` auf `main` (Merge 8d1e956). `js/config.js` wurde nicht geöffnet.
Geprüft mit `tests/sql/20_ist_rls_test.sql` (I1–I6) gegen das unveränderte Bestandsschema in Postgres 16.

## 1 Tabellen

| Tabelle | Zweck | Schlüssel und Eindeutigkeit | Personenbezug |
|---|---|---|---|
| `profile` | 1:1 zu `auth.users`, Rolle | `id` = auth-ID; Trigger `neues_profil` legt bei jedem neuen Konto eine Zeile mit Rolle `lehrkraft` an | E-Mail und Name der Beschäftigten |
| `zuordnung` | Lehrkraft ↔ Klasse je Schuljahr | `unique (user_id, klasse, schuljahr)` | indirekt |
| `test` | eine Testdurchführung je Klasse | `unique nulls not distinct (verfahren, testversion, klasse, schuljahr, testdatum)` (ab Postgres 15) | nein |
| `ergebnis` | Einzelwert je Kind und Skala | `unique (test_id, kennung, skala)`, `on delete cascade` von `test` | pseudonyme Kennung |
| `spiegel_notiz` | Klassenleitung, Maßnahme, Jahrgangsschwerpunkt | `unique (schuljahr, halbjahr, stufe, klasse)`; `klasse = ''` steht für den Jahrgang | Name der Klassenleitung als Freitext möglich |

Spalten von `test`: verfahren, fach, testversion, klasse, stufe (int, ohne Prüfung), schuljahr (Text '2026/27'), testdatum, norm, datei, importiert_von, importiert_am.
Spalten von `ergebnis`: kennung, skala, skala_name, rw, pr, tw, ks, fq, hinweis. In den Demodaten belegt: HSP und LRP pr, tw; SLS rw (LQ), pr, tw, ks; STOLLE pr, tw, ks. `fq` (LRP-Fehlerquotient) und `ks` bei HSP sieht das Schema vor, die Demodaten füllen sie nicht.

Klasse, Schuljahr und Kind sind keine eigenen Tabellen. Ein Kind existiert nur als Text `kennung` in `ergebnis`.

## 2 Rechte (RLS)

| Tabelle | Lesen | Anlegen | Ändern | Löschen |
|---|---|---|---|---|
| profile | eigenes; Leitung alle | nur Trigger | Leitung | – |
| zuordnung | eigene; Leitung alle | Leitung | Leitung | Leitung |
| test | `darf_klasse` | `darf_klasse` | Leitung | Leitung |
| ergebnis | über Test | über Test | **niemand** | Leitung |
| spiegel_notiz | Jahrgang alle; Klasse `darf_klasse` | Jahrgang Leitung; Klasse `darf_klasse` | wie Anlegen | Leitung |

`darf_klasse(klasse, schuljahr)`: Leitung oder Zuordnung mit `lower(klasse)` und gleichem Schuljahr. Testlauf I1, I2, I5, I6: wie beschrieben.

## 3 Nutzung in der App

- Online (Supabase): `ladeAlles` lädt alle sichtbaren Tests und Ergebnisse seitenweise zu je 1000 Zeilen und setzt sie im Browser zusammen. Alle Auswertungen (Spiegel, Analysen, Ampel) rechnen im Browser.
- Lokal: `localStorage` unter `diagnostik-dashboard-v1` mit `{tests, nextId, notizen}`; Sicherung als JSON.
- Import: `findeDuplikat` → bei Treffer und „ersetzen“ erst `loescheTest`, dann Neuanlage von `test` und `ergebnis` in Blöcken zu 500. Scheitert ein Block, löscht die App den Test wieder.
- Abgeleitet, nicht gespeichert: Halbjahr (`halbjahrVon`: Monat ≥ 8 oder 1 → HJ 1), Hauptskala je Verfahren, Risiko und Ampel (`spiegel.js`), T-Werte für SLS und STOLLE (`tabellen.js`).

## 4 Befunde

| Nr. | Befund | Beleg | Folge | Umgang |
|---|---|---|---|---|
| D-01 | Lehrkraft kann einen vorhandenen Test nicht ersetzen. Das Löschen trifft 0 Zeilen ohne Fehlermeldung, die Neuanlage scheitert am Eindeutigkeitsschlüssel. Die Schaltfläche „Vorhandenen Test ersetzen“ wird trotzdem angeboten. | I3, I4; `app.js` Zeile 598/620 | Fehlermeldung „duplicate key“ statt Ersatz; nur Leitung kann ersetzen | B-47 |
| D-02 | Scheitert beim Import einer Lehrkraft ein Ergebnisblock, bleibt der Test mit Teildaten stehen, weil das Aufräumen dieselbe Löschsperre trifft. | folgt aus I3 und `store.js` `speichereTest` | unvollständige Tests | B-47 (Import als eine Transaktion per Datenbankfunktion) |
| D-03 | Kein Kind-Datensatz. Verlauf und Kinderprofil setzen voraus, dass ein Kind in HSP, LRP, SLS und STOLLE dieselbe Kennung hat. In den Demodaten ist das so; für die Verlagssysteme ist es nicht belegt. | Schema | Verlauf je Kind (B-12, B-43) kann Kinder trennen oder vermischen | I-16, R-23 |
| D-04 | `kennung`, `klasse`, `schuljahr`, `stufe` ohne Formatprüfung | Schema | Tippvarianten wie „3 d“ bilden eigene Klassen | Prüfung in der Migration (B-05), Importvorschau (B-08) |
| D-05 | `spiegel_notiz.geaendert_von` wird nur beim Anlegen gesetzt; das Upsert überschreibt es nicht | `store.js` `speichereNotiz` | letzter Bearbeiter nicht nachvollziehbar | Protokoll im Zielschema (B-05) |
| D-06 | Jedes neue Konto erhält per Trigger ein Profil; ob Selbstregistrierung möglich ist, hängt von `ALLOW_SIGNUP` und der Supabase-Einstellung ab. Ohne Zuordnung sieht das Konto keine Daten. | `schema.sql`, `store.js` | geringe Gefahr; unnötige Konten | Einstellung vor der Migration prüfen (B-06) |
| D-07 | Nur zwei Rollen (`leitung`, `lehrkraft`); die Fachkonferenz fehlt | Schema | Kompetenzmodell und Maßnahmen braucht eigene Rolle | B-06 |

## 5 Abgleich mit dem Zielschema

Der Entwurf `supabase/migrations/0001_schema.sql` legt parallele Tabellen an (benutzer, klasse, kind, messzeitpunkt, befund …). Für eine verlustfreie Migration ohne Bruch der laufenden App schlage ich vor (ADR-004):

| Ist | Ziel | Weg |
|---|---|---|
| profile.rolle `leitung`/`lehrkraft` | benutzer.rolle `schulleitung`/`lehrkraft`/`fachkonferenz` | `profile` bleibt; Rolle `fachkonferenz` per `check` ergänzen; `benutzer` entfällt |
| zuordnung (Text) | klasse + lehrkraft_klasse | entfällt vorerst: `zuordnung` bleibt Quelle der Rechte; Tabelle `klasse` erst, wenn Sitzungen (0003) sie brauchen |
| ergebnis.kennung | kind | `kind` aus `distinct kennung` mit letzter Klasse; Kennungsprüfung vorher |
| test (verfahren, testdatum) | messzeitpunkt | Spalte `messzeitpunkt` in `test` ergänzen, aus Datum und Halbjahr vorbelegen |
| ergebnis | befund | **Sicht** `befund_v` über `test` und `ergebnis` statt Kopie; Bereich aus Tabelle `skala_bereich` (= `kompetenzmodell/zuordnung.yaml`), je belegtem Wert eine Zeile mit Wertart PR, T oder LQ |
| spiegel_notiz | unverändert | bleibt |
| – | regelversion, kompetenz, aufgabe, sitzung, antwort, massnahme, foerderplan, foerderziel, foerderziel_befund, foerderstufe, fallbesprechung, protokoll | neu, additiv |

`foerderziel_befund` verweist dann auf (`test_id`, `kennung`, `skala`) bzw. auf `ergebnis.id`, nicht auf eine kopierte Befundzeile.
Umgesetzt in `supabase/migrations/0002_additiv.sql` (S3, B-05/B-07) und lokal geprüft: Bestand + 104 Demotests + 0002, 27 Tests M1–M6, R1–R8, I1, F1–F4, S1–S3, K1–K2, L1–L3. `0001_schema.sql` bleibt als Zielbild-Referenz; Kurzaufgaben folgen als `0003`.
