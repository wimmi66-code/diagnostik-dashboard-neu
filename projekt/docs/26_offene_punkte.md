# Offene Punkte beim Auftraggeber (Stand 14.12.2026)

Alle Punkte, die die Projektleitung nicht selbst erledigen kann: Sie brauchen Zugänge (Supabase, GitHub), Personen oder Beschlüsse. Reihenfolge nach Frist. Erledigtes bitte kurz melden, dann trägt die Projektleitung es in Backlog, Annahmen und Statusbericht ein.

## A Vor den Weihnachtsferien (bis 21.12.2026)

| Nr. | Was | Wie | Dauer | Erledigt, wenn |
|---|---|---|---|---|
| 1 | ~~**Keep-alive einrichten.**~~ **Erledigt 16.12.2026, erster Lauf grün.** Ohne ihn pausiert Supabase das Projekt nach 7 Tagen ohne Nutzung, also mitten in den Ferien (A-15). Bisher ist kein Lauf des Workflows sichtbar. | GitHub › Repository › Settings › Secrets and variables › Actions › „New repository secret“: `SUPABASE_URL` und `SUPABASE_ANON_KEY` (Supabase › Project Settings › API). Dann Actions › „Keep-alive Supabase“ › „Run workflow“. | 10 Min | grüner Haken beim Lauf |
| 2 | **Erste verschlüsselte Sicherung** (R-11) | App › Verwaltung › „Verschlüsselte Sicherung“, Passwort mit mindestens 12 Zeichen, Datei in IServ › Wolke › Diagnostik › Sicherungen, Passwort getrennt aufbewahren. Dann „Sicherung prüfen“. | 10 Min | „Sicherung lesbar“ |
| 3 | **pg_cron prüfen** (I-17) | Supabase › Database › Extensions › „pg_cron“. Vorhanden: einschalten und `projekt/supabase/abfragen/loeschjob_pg_cron.sql` ausführen. Nicht vorhanden: nichts tun, Löschlauf jeden August in der App. | 5 Min | Rückmeldung „ja“ oder „nein“ |

## B Bis 31.12.2026

| Nr. | Was | Wie | Dauer | Erledigt, wenn |
|---|---|---|---|---|
| 4 | **Supabase-Bedingungen ab 01.01.2027** (I-18) | Hinweis im Supabase-Dashboard öffnen, neue Nutzungsbedingungen und DPA lesen. Prüffragen: Speicherort EU bleibt? Neue Unterauftragnehmer? Gilt der DPA für Free-Projekte? Sind Keep-alive-Abfragen erlaubt? | 20 Min | vier Antworten an die Projektleitung |
| 5 | **AV-Vertrag** (B-04) | Checkliste docs/12, Schritte 1–5. Ablage in der IServ-Wolke, nicht im Repo. | 30 Min | Datum und Fassung im Verarbeitungsverzeichnis (docs/09) |

## C Bis G0 (08.01.2027)

| Nr. | Was | Wie | Dauer | Erledigt, wenn |
|---|---|---|---|---|
| 6 | **Annahmen bestätigen** A-31 bis A-39 | docs/00, je Zeile „bestätigt“ oder Änderungswunsch. | 30 Min | Status in docs/00 |
| 7 | **G0 Projektauftrag** | Lastenheft (docs/01) freigeben, offene Annahmen aus Nr. 6. | 30 Min | Vermerk im Änderungsprotokoll docs/06 |
| 8 | **Fachkonferenz einladen** (B-15, B-46, B-19, B-24) | Text unten (Vorlage 1). Konten: Supabase › Authentication › Users › „Invite user“, nach der ersten Anmeldung im SQL Editor `update public.profile set rolle = 'fachkonferenz' where email = '…';` | 15 Min + Sitzung 90 Min | Termin 05.02.2027, 14:00, Konferenzraum (Ä-31); Konten bis 04.02.2027 angelegt |

## D Vor dem Echtbetrieb und dem Pilot

| Nr. | Was | Wie | Dauer | Erledigt, wenn |
|---|---|---|---|---|
| 9 | **Online-Probe Rückspielen** (B-54a, A-38, R-11) | docs/23, Abschnitt „Probe“: zweites leeres Free-Projekt, `probe-demodaten.dfgbak`, Teile ausführen, Prüfabfrage. Projekt danach löschen. **Bedingung für echte Daten.** | 45 Min | Prüfabfrage überall „ok“ |
| 10 | **iPad-Probelauf** | Testkonto (A-37): Testsitzung mit dem Demo-Aufgabenset starten, am iPad …/kind.html öffnen, Code eingeben, 3 Aufgaben lösen, einmal WLAN aus und wieder an. In der App „Ergebnis“ prüfen. | 20 Min | Antworten vollständig, Vorlesen in Kl. 1–2 hörbar |
| 11 | **Usability-Test** (B-35, AK-07) | docs/22. Drei Lehrkräfte, je 60 Min, Testkonto mit TESTDATEN. Einladung: Vorlage 2. | 3 × 60 Min | drei Protokollbögen |
| 12 | **Abnahme der Stories in Review** | B-33, B-34 (docs/20, docs/21 lesen), B-09, B-55, B-27, B-28, B-13 (in der App ansehen), B-54a (nach Nr. 9). Gemeinsames Review 30 Min. | 30 Min | Status „fertig“ im Backlog |
| 13 | **Neuer Supabase-Schlüssel** (B-67, R-26) | Nach der Lehrerkonferenz, vor den Ferien: docs/32 Schritte 1 bis 3 (etwa 20 Minuten), Ergebnis P1–P5 an die Projektleitung. Supabase schaltet die alten Schlüssel „early 2027“ ab. |

## E Später
- G4a am 25.06.2027 mit dem Abnahmetestprotokoll (docs/24).
- Schuljahreswechsel frühestens Juli 2027, vorher Sicherung (docs/19, Abschnitt 4).

---

## Vorlage 1: Einladung Fachkonferenz

Betreff: Fachkonferenz Diagnose & Förderung – Kompetenzmodell, Förderstufen, Aufgaben

Liebe Kolleginnen und Kollegen,

für das Diagnose- und Förderdashboard brauchen wir Ihre fachliche Entscheidung zu vier Punkten:
1. Kompetenzmodell Deutsch und Mathematik prüfen und ergänzen (Gliederung liegt vor).
2. Schwellen der Förderstufen und Maßnahmenrichtungen beschließen.
3. Je ein Aufgabenset Lesen und Mathematik für Klasse 1 bis 4 festlegen (8 Sets, nur eigene, kriteriumsorientierte Aufgaben, keine Aufgaben aus HSP, SLS, STOLLE oder LRP).
4. Maßnahmenkatalog: je Kompetenz Maßnahme, Jahrgang, Material, Lizenz.

Termin: Freitag, 05.02.2027, 14:00 Uhr, Konferenzraum, 90 Minuten. Tagesordnung und Vorlagen: docs/27 und docs/15, Protokollvorlage docs/28. Vorher erhalten Sie einen Zugang zur App mit der Rolle Fachkonferenz; Ergebnisse einzelner Kinder sehen Sie damit nicht.

## Vorlage 2: Einladung Usability-Test

Betreff: 60 Minuten App-Test Diagnose & Förderung

Liebe Kollegin, lieber Kollege,

bevor die App in den Pilot geht, möchten wir prüfen, ob sie nach kurzer Einweisung verständlich ist. Sie erhalten 30 Minuten Einweisung und lösen danach fünf kleine Aufgaben (Klasse ansehen, Verlauf eines Kindes, Sitzung starten, Förderplan ändern und freigeben). Getestet wird mit erfundenen Daten, nicht Sie, sondern die App.

Termin: [INFORMATION FEHLT], 60 Minuten, Raum [INFORMATION FEHLT].
