# 20 Betriebshandbuch (B-33)

Für die Person, die das Dashboard an der Schule betreut (bisher der Projektverantwortliche). Ziel: höchstens 2 Stunden Wartung im Monat.
Kein Abschnitt braucht Programmierkenntnisse. Wo etwas im Supabase-Dashboard zu tun ist, steht der Menüpfad dabei.

## 1 Überblick

| Teil | Wo | Wer hat Zugang |
|---|---|---|
| App (Lehrkräfte, Schulleitung) | https://wimmi66-code.github.io/diagnostik-dashboard-neu/ | alle mit Konto |
| Kinderseite (iPad, ohne Konto) | …/kind.html | Kinder mit Sitzungscode |
| Datenbank, Konten | Supabase-Projekt „diagnostik-dashboard“, Region Frankfurt | Projektverantwortlicher [INFORMATION FEHLT: zweite Person mit Zugang als Vertretung, R-01] |
| Programmcode, Keep-alive | GitHub-Repository wimmi66-code/diagnostik-dashboard-neu (öffentlich) | Projektverantwortlicher |
| Sicherungen | IServ › Dateien › Wolke › Diagnostik › Sicherungen | Schulleitung |
| Projektunterlagen | Branch `projekt-dfg`, Ordner `projekt/` | Projektverantwortlicher |

Im Repository stehen nie Namen, Passwörter, Schlüssel oder echte Ergebnisse. Die Datei `js/config.js` enthält nur die öffentliche Projektadresse und den anon-Schlüssel. Sie wird nicht verändert.

## 2 Regelmäßige Aufgaben

| Wann | Was | Dauer | Abschnitt |
|---|---|---|---|
| wöchentlich | Verschlüsselte Sicherung herunterladen und in der IServ-Wolke ablegen, älter als 8 Wochen löschen | 5 Min | 3 |
| wöchentlich | GitHub: offene Issues „Keep-alive fehlgeschlagen“? (GitHub schickt eine E-Mail) | 2 Min | 4 |
| monatlich | Supabase › Reports bzw. Usage: Datenbankgröße unter 500 MB, keine Warnung zu Limits | 5 Min | 5 |
| monatlich | Löschlauf: Verwaltung › „Löschung nach Frist“ ansehen, fällige Daten löschen (entfällt mit pg_cron, I-17) | 5 Min | 8 |
| je Halbjahr | Wiederherstellungstest: eine Sicherung in der Verwaltung „prüfen“ | 10 Min | 3 |
| je Halbjahr | Konten durchsehen: ausgeschiedene Lehrkräfte entfernen (3 Monate nach Ausscheiden) | 10 Min | 6 |
| vor den Sommer- und Weihnachtsferien | Keep-alive-Lauf von Hand starten und prüfen | 5 Min | 4 |
| Juli (Schuljahresende) | Schuljahreswechsel, danach Klassen-Zuordnungen für das neue Schuljahr | 30–45 Min | 7 |
| August | Löschlauf nach Schuljahresende | 5 Min | 8 |

Summe im Durchschnitt: etwa 1 Stunde im Monat, im Juli und August mehr.

## 3 Sicherung und Wiederherstellungstest
1. In der App als Schulleitung: Verwaltung › „Verschlüsselte Sicherung“. Passwort zweimal eingeben, „Sicherung herunterladen“.
2. Datei `dfg-sicherung-JJJJ-MM-TT.dfgbak` in IServ › Dateien › Wolke › Diagnostik › Sicherungen hochladen. Nie auf GitHub, nie per E-Mail.
3. Das Passwort getrennt von der Datei aufbewahren (z. B. im Tresor der Schulleitung). Ohne Passwort ist die Sicherung verloren.
4. Wiederherstellungstest: Unter „Sicherung prüfen“ die Datei und das Passwort eingeben. Erwartet: „Sicherung lesbar“ und eine Tabelle mit Zeilenzahlen. Das Ergebnis (Datum, lesbar ja/nein, keine Zahlen von Kindern) im Statusbericht vermerken.

Die App prüft eine Sicherung nur. Zurückgespielt wird nach Datenverlust mit `projekt/werkzeuge/rueckspielen.html` in ein neu eingerichtetes Projekt; Ablauf in docs/23. Konten und die Zuordnung Lehrkraft ↔ Klasse kommen dabei nicht zurück.

## 4 Keep-alive und pausiertes Projekt
Supabase Free pausiert ein Projekt nach 7 Tagen ohne Nutzung (A-15). Der Workflow „Keep-alive Supabase“ fragt montags und donnerstags um 05:23 Uhr UTC eine Zeile ab.

Einrichtung (einmalig, erledigt am 16.12.2026, erster Lauf von Hand grün; Schlüssel: „anon public“ aus „Legacy API keys“, Umstellung mit B-67): GitHub › Repository › Settings › Secrets and variables › Actions › „New repository secret“:
- `SUPABASE_URL`: Projektadresse aus Supabase › Project Settings › API
- `SUPABASE_ANON_KEY`: Schlüssel „anon public“ von derselben Seite

Von Hand starten: GitHub › Actions › „Keep-alive Supabase“ › „Run workflow“. Ein grüner Haken heißt: Die Datenbank ist erreichbar.

Schlägt ein geplanter Lauf fehl, legt der Workflow ein Issue „Keep-alive fehlgeschlagen: Supabase prüfen“ an. Dann:
1. Supabase-Dashboard öffnen. Steht beim Projekt „Paused“: auf „Restore project“ tippen und einige Minuten warten.
2. App neu laden, anmelden, eine Klasse öffnen.
3. Workflow von Hand starten (siehe oben). Bei grünem Haken das Issue schließen.

Wie lange ein pausiertes Free-Projekt wiederherstellbar bleibt, ist nicht geprüft [INFORMATION FEHLT, A-15]. GitHub kann geplante Workflows in öffentlichen Repositories nach längerer Inaktivität abschalten [INFORMATION FEHLT: genaue Frist]. Deshalb vor langen Ferien den Workflow von Hand starten und nach den Ferien in GitHub › Actions nachsehen, ob er noch aktiv ist.

## 5 Limits und Kosten
Budget 0 € (A-01). Im Supabase-Dashboard (Organization › Billing bzw. Usage) prüfen: Tarif „Free“, keine hinterlegte Zahlungsart nötig. Grenzwerte laut Supabase-Preisseite [Stand im Dashboard prüfen]: Datenbank 500 MB. Die Demodaten (104 Tests, ca. 7.700 Ergebnisse) liegen weit darunter. Warnt Supabase vor einem Limit: Projektleitung informieren, nicht auf einen bezahlten Tarif wechseln.

## 6 Konten und Rollen
- Neue Lehrkraft: Supabase › Authentication › Users › „Invite user“ mit der dienstlichen Adresse. Nach der ersten Anmeldung in der App unter Verwaltung › „Klassen-Zuordnungen“ Klasse und Schuljahr zuordnen.
- Rolle ändern (Lehrkraft, Schulleitung, Fachkonferenz): Verwaltung › „Konten und Rollen“. Die Fachkonferenz sieht keine Einzelkinder, nur Aufgaben und Auswertungen.
- Ausgeschiedene Lehrkraft: Zuordnungen entfernen, nach 3 Monaten in Supabase › Authentication › Users löschen (docs/07, Löschkonzept).
- Passwort vergessen: Auf der Anmeldeseite „Stattdessen Anmeldelink per E-Mail“ tippen, nach der Anmeldung oben „Passwort ändern“.
- Selbstregistrierung bleibt aus: Supabase › Authentication › Settings › „Allow new users to sign up“ = aus.

## 7 Schuljahreswechsel (Juli)
Ausführlich in docs/19, Abschnitt 4. Kurz:
1. Sicherung herunterladen (Abschnitt 3).
2. Verwaltung › „Schuljahreswechsel und Löschung“: Ausnahmen eintragen, Probelauf, Zahlen prüfen, „Wechsel ausführen“. Vor dem 1. Juli muss WECHSEL eingetippt werden.
3. Ausnahmen: Klasse im neuen Schuljahr von Hand festlegen. Abgänge mit Datum eintragen.
4. Klassen-Zuordnungen der Lehrkräfte für das neue Schuljahr anlegen, alte nach den Ferien entfernen.
5. Neue Klasse 1: Die Kinder erscheinen mit dem ersten Import.

Der Wechsel ist bis 31.10. möglich. Ein zweiter Lauf ändert nichts an Kindern, die schon eine Klasse im neuen Schuljahr haben.

## 8 Löschung
Verwaltung › „Löschung nach Frist“ zeigt, wie viele Kinder fällig sind. Fällig ist ein Kind, wenn das Schuljahr nach seinem Abgang zu Ende ist (A-14). Vor dem Löschen eine Sicherung herunterladen. Gelöschte Daten lassen sich nicht wiederherstellen. Sicherungen mit gelöschten Kindern werden nach 8 Wochen ohnehin gelöscht (rollierend).
Mit pg_cron läuft die Löschung am 1. jedes Monats (supabase/abfragen/loeschjob_pg_cron.sql). Prüfen: Protokoll in der Verwaltung, Ereignis „loeschung“.

## 9 Änderungen an Datenbank und App
- Datenbank: Nur über Migrationen aus `projekt/supabase/migrations/` und die zugehörige Anleitung. Eingespielt (Stand 16.12.2026): 0002 (docs/16), 0003, 0004 (docs/17), 0005 (docs/18), 0006 (docs/19), 0007 (docs/25). Jede Migration endet mit einer Kontrollabfrage, die nur `true` zeigen darf, und hat eine Datei `…_rueckbau.sql`.
- App: Änderungen nur per Pull Request auf `main` nach Freigabe. GitHub Pages veröffentlicht nach dem Merge innerhalb weniger Minuten. Die Nutzerinnen und Nutzer laden die App einmal neu (Service Worker).
- Risikoregeln: Verwaltung › „Risikoregeln“, neue Version nur nach Beschluss der Fachkonferenz.

## 10 Störungen

| Meldung oder Beobachtung | Ursache | Abhilfe |
|---|---|---|
| App lädt, aber keine Daten, „Failed to fetch“ | Projekt pausiert | Abschnitt 4 |
| „In der Datenbank fehlt Migration 000X“ | Migration nicht eingespielt | Anleitung docs/16–19 |
| Lehrkraft sieht ihre Klasse nicht | Zuordnung fehlt oder falsches Schuljahr | Abschnitt 6 |
| Nach dem Schuljahreswechsel fehlt ein Kind | Ausnahme ohne festgelegte Klasse | Abschnitt 7, Schritt 3 |
| Kinderseite: „Code ungültig“ | Sitzung abgelaufen oder beendet | neue Sitzung starten |
| iPad meldet „Antworten warten auf Übertragung“ | kein Netz | WLAN prüfen; Antworten bleiben im iPad und werden nachgesendet (bis 24 Std. nach Ende) |
| Neue Funktion fehlt nach Update | alter Stand im Browser | App zweimal neu laden |
| Issue „Keep-alive fehlgeschlagen“ | Projekt pausiert oder Secrets fehlen | Abschnitt 4 |

## 11 Wenn niemand mehr betreut
Ohne Betreuung pausiert die Datenbank nach 7 Tagen. Die Daten bleiben nur bis zur Frist aus Abschnitt 4 erhalten [INFORMATION FEHLT]. Die Schulleitung behält die verschlüsselten Sicherungen. Für eine Übergabe genügen: dieses Handbuch, Zugang zum Supabase-Projekt, Zugang zum GitHub-Repository. Was darüber hinaus zu übergeben ist: docs/33.
