# 30 Erprobung durch 2–3 Lehrkräfte (ab 14.12.2026)

Auftrag des Auftraggebers vom 14.12.2026: Ab sofort probieren 2 bis 3 Lehrkräfte die Rolle „Lehrkraft“ mit eigenem Konto aus. Das ist eine freie Erprobung über etwa drei Wochen. Den moderierten Usability-Test (B-35, docs/22) ersetzt sie nicht, sie bereitet ihn vor.

Rahmen, nicht verhandelbar: nur die erfundenen Testdaten (`demo/TESTDATEN_Demo_2025-27.csv`), keine echten Ergebnisdateien, keine Namen in der App (R-11, A-38: echte Daten erst nach der Online-Probe des Rückspielens).

## A Einrichten (Schulleitung, etwa 20 Minuten)

1. **Testdaten prüfen.** Im Supabase SQL Editor:
   ```sql
   select count(*) as testdaten from public.test where datei like 'TESTDATEN%';
   ```
   Erwartet: 104. Bei 0 in der App mit dem Leitungskonto unter „Ergebnisse importieren“ die Datei `demo/TESTDATEN_Demo_2025-27.csv` ablegen und „Alle speichern“ wählen.
2. **Konten anlegen.** Supabase › Authentication › Users › „Add user“ › „Create new user“: dienstliche E-Mail-Adresse der Lehrkraft, ein vorläufiges Passwort, Haken bei „Auto Confirm User“. Das Passwort persönlich übergeben, nie per E-Mail, nie ins Repo. Der Weg über „Create new user“ verschickt keine Mail und umgeht so die Versandgrenze des Free-Tarifs [INFORMATION FEHLT: genaue Grenze für Auth-Mails bei Supabase Free]. Alternativ geht „Invite user“; dann kommt ein Einladungslink per Mail.
3. **Rolle prüfen.** Neue Konten sind automatisch „lehrkraft“:
   ```sql
   select email, rolle from public.profile order by erstellt desc limit 5;
   ```
4. **Klasse zuordnen.** In der App: Verwaltung › „Klassen-Zuordnungen“. Festgelegt am 15.12.2026:

   | Testperson | Testklasse | Testdaten 2026/27 |
   |---|---|---|
   | A | 4a · 2026/27 | 22 Kinder, LRP und SLS, Verlauf seit 2025/26 |
   | B | 3b · 2026/27 | 23 Kinder, LRP und SLS, Verlauf seit 2025/26 |
   | C (falls dabei) | 2b · 2026/27 | 25 Kinder, LRP und SLS |

   Schuljahr genau als „2026/27“ eintragen, sonst bleibt „Meine Klasse“ leer. Kontrolle im SQL Editor:
   ```sql
   select p.email, z.klasse, z.schuljahr
   from public.zuordnung z join public.profile p on p.id = z.user_id
   where p.rolle = 'lehrkraft' order by z.klasse;
   ```
   Erwartet: je Testperson genau eine Zeile.

   Die Testklassen heißen wie echte Klassen. Solange nur Testdaten in der Datenbank liegen, ist das unkritisch. Vor dem ersten Import echter Dateien müssen diese Zuordnungen gelöscht sein (Teil D), sonst sieht die Testperson die echte 4a oder 3b.

5. **Kurzaufgaben.** Mit dem Leitungskonto: Start › „Aufgaben pflegen“ › „Beispielsets übernehmen“ (ab PR #24, B-62). Das legt vier Beispielsets an, nur einmal nötig. Ohne diesen Schritt fällt Aufgabe 6 im Testauftrag weg.
6. **Testauftrag ausgeben** (Teil B) und Rückmeldebogen (Teil C), ausgedruckt oder über IServ. Druckfassung (2 Seiten, Word): docs/30_testauftrag_erprobung.docx.

## B Testauftrag für die Lehrkraft (1 Seite)

**Diagnose & Förderung · Erprobung** · Adresse: wimmi66-code.github.io/diagnostik-dashboard-neu
Anmelden mit Ihrer dienstlichen E-Mail und dem Passwort von der Schulleitung. Alle Kinder und Ergebnisse sind **erfunden**. Bitte keine echten Namen eintragen und keine echten Ergebnisdateien importieren.

Probieren Sie in Ruhe, ohne Zeitdruck. Was nicht klappt, ist ein Fund und kein Fehler von Ihnen. Oben rechts erklärt „Hilfe“ die jeweilige Seite.

1. **Wer braucht Förderung?** Startseite › „Meine Klasse“. Wie viele Kinder stehen auf „Fördern“?
2. **Ein Kind ansehen.** Tippen Sie bei einem Kind auf „Öffnen“. Was ist in Lesen oder Mathematik der nächste Schritt?
3. **Förderstufe festlegen.** Im Kinderprofil bei einem Fach „Verlauf, Förderstufe und alle Befunde“ öffnen, Stufe bestätigen oder mit Begründung ändern.
4. **Förderplan.** „Förderplan-Vorschlag erstellen“, eine Maßnahme ändern, „Entwurf speichern“. Freigeben dürfen Sie, es sind Testdaten.
5. **Drucken.** „Förderplan drucken“. Ist der Ausdruck verständlich?
6. **Kurzaufgabe.** Startseite › „Kurzaufgabe starten“, am iPad …/kind.html mit dem Code öffnen und zwei Aufgaben lösen.
7. **Ihre Klasse mit Zahlen.** In „Meine Klasse“ auf „Zahlen zeigen“. Brauchen Sie diese Ansicht?

Rückmeldung bis [INFORMATION FEHLT: Datum, Vorschlag 15.01.2027] mit dem Rückmeldebogen an die Schulleitung.

## C Rückmeldebogen (ohne Namen)

Testperson: T__ · Gerät: ☐ PC ☐ iPad ☐ Handy · Zeitraum: ________

| Nr | geschafft (ja / mit Mühe / nein) | Was war unklar oder umständlich? |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |

- Welche Wörter haben Sie nicht verstanden?
- Hat etwas wie eine Diagnose oder eine Empfehlung zur Schullaufbahn gewirkt?
- Was würden Sie im Unterrichtsalltag wirklich nutzen? Was fehlt?
- Schrift und Knöpfe: ☐ gut lesbar ☐ zu klein ☐ zu groß

## D Nach der Erprobung (Schulleitung mit Projektleitung)
- Rückmeldungen auswerten: Wo zwei von drei Personen stocken, gibt es einen Backlog-Eintrag (Vorgehen wie docs/22, Abschnitt 4). Ergebnis im nächsten Statusbericht, ohne Namen.
- Freigegebene Testpläne im SQL Editor löschen (docs/25, Abschnitt 2, Schritt 5), danach bei Bedarf die Testdaten unter Verwaltung › „Alle Testdaten löschen“.
- Konten behalten, wenn die Personen auch am Usability-Test teilnehmen, sonst unter Authentication › Users löschen. Zuordnungen fallen dabei mit weg. Bleiben die Konten, die Zuordnungen 4a und 3b vor dem ersten echten Import unter Verwaltung › „Klassen-Zuordnungen“ entfernen.
