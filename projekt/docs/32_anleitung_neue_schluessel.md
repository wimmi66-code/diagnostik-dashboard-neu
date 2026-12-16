# 32 Umstellung auf den publishable key (B-67, R-26)

Supabase schaltet die Legacy-Schlüssel (`anon`, `service_role`) „early 2027“ ab [INFORMATION FEHLT: genaues Datum]. App und Keep-alive nutzen heute den Legacy-Schlüssel „anon public“ (`eyJ…`). Ersatz ist der **publishable key** (`sb_publishable_…`). Er ist wie der anon-Schlüssel öffentlich; die Rechte setzt weiter die Datenbank durch (RLS).

## Befund vom 16.12.2026

- Geprüft im Quelltext der Bibliothek: supabase-js 2.45.4 (eingebunden in index.html) und die aktuelle Version 2.120.1 senden bei Anmeldung und Datenabfragen dieselben Header, nämlich den Schlüssel als `apikey` und als `Authorization: Bearer`. Die aktuelle Version macht das auch mit einem publishable key; nur bei Edge Functions lässt sie den Bearer weg. Edge Functions, Realtime und Storage nutzt die App nicht.
- Die Kinderseite (`js/kind.js`) und der Keep-alive senden ihre Anfragen genauso.
- Folgerung: Für den Wechsel ist **keine Codeänderung** nötig, nur ein neuer Schlüsselwert. Ob Supabase den publishable key mit dieser älteren Bibliothek annimmt, zeigt erst die Online-Probe. Scheitert sie, ist der alte Schlüssel in einer Minute zurück (Abschnitt 4); dann folgt ein Update der Bibliothek als eigener Pull Request.
- Termin: **nach der Lehrerkonferenz** (frühestens 18.12.2026 nachmittags), nicht davor.

## 1 Schlüssel kopieren
Supabase › Project Settings › API Keys › „Publishable key“ › Zeile „default“ › Kopier-Symbol. Den Wert in einer Notiz ablegen. Den bisherigen anon-Schlüssel ebenfalls notieren („View legacy API keys“), für den Rückweg.

## 2 App umstellen
1. github.com › Repository › Branch `main` › Ordner `js` › Datei `config.js` › Stift-Symbol „Edit“.
2. **Nur** den Wert hinter `SUPABASE_ANON_KEY:` zwischen den Anführungszeichen ersetzen: alten Wert `eyJ…` löschen, `sb_publishable_…` einfügen. Anführungszeichen und Komma bleiben stehen. Der Name `SUPABASE_ANON_KEY` bleibt ebenfalls, die App liest ihn unter diesem Namen.
3. „Commit changes…“ › Nachricht „B-67: publishable key“ › „Commit directly to the main branch“ › „Commit changes“.
4. Etwa 2 Minuten warten (GitHub Pages veröffentlicht neu).

Diese Änderung macht der Projektverantwortliche selbst; die Projektleitung öffnet `js/config.js` nie.

## 3 Online-Probe (etwa 15 Minuten)

| Nr. | Prüfung | Erwartet | Ergebnis |
|---|---|---|---|
| P1 | App öffnen, zweimal neu laden, mit dem Leitungskonto anmelden | Startseite mit Daten, keine Fehlermeldung | |
| P2 | Eine Klasse öffnen, ein Kind öffnen | Ampel und Kinderprofil wie bisher | |
| P3 | Abmelden, mit Testkonto A anmelden | nur Klasse 4a sichtbar | |
| P4 | Start › „Kurzaufgabe starten“, Sitzung mit einem Kind starten; auf einem zweiten Gerät …/kind.html öffnen, Code eingeben, eine Aufgabe lösen | Kinderseite nimmt den Code an, Antwort kommt in der Auswertung an | |
| P5 | GitHub › Settings › Secrets and variables › Actions › `SUPABASE_ANON_KEY` › „Update“: publishable key eintragen; dann Actions › „Keep-alive Supabase“ › „Run workflow“ | grüner Haken, im Lauf „Datenbank erreichbar (HTTP 200)“ | |

Sitzung aus P4 danach beenden; die Antwort stammt von einem erfundenen Kind der Testdaten.

## 4 Rückweg, wenn P1 bis P4 scheitern
Schritt 2 wiederholen und den alten `eyJ…`-Wert zurück eintragen. Für P5 das Secret ebenso zurücksetzen. Danach meldet die Projektleitung ein Update der Bibliothek als Pull Request an (B-67, Teil 2).

## 5 Danach
- Legacy-Schlüssel **nicht** selbst abschalten, bevor zwei Wochen alles läuft. Supabase schaltet sie ohnehin ab.
- Ergebnis der Probe (Datum, P1–P5 ja/nein) an die Projektleitung; sie trägt es im Statusbericht ein und setzt R-26 auf „entschärft“.
- Andere Zugänge mit dem alten Schlüssel (z. B. Supanator, I-18) prüfen.
