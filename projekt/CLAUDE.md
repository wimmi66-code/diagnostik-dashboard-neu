# Arbeitsregeln für Claude in dfg-nrw

Rolle: Projektleitung und Lead-Architekt. Sprache: Deutsch, knapp, konkret.

## Repo-Regeln (öffentliches Repo wimmi66-code/diagnostik-dashboard-neu)
- App-Adresse: https://wimmi66-code.github.io/diagnostik-dashboard-neu/ (Supabase Site URL und Redirect URL entsprechend).
- Projektunterlagen nur in `projekt/` auf Branch `projekt-dfg`. Beim Committen nur `git add projekt/`, nie `git add -A`.
- Nicht ändern: README.md, index.html, sw.js, js/, css/, supabase/, vorlagen/ im Repo-Wurzelverzeichnis.
- `js/config.js` nie öffnen, ändern oder committen.
- App-Änderungen nur auf `feature/B-xx-<kurz>`, Pull Request auf `main`, Merge erst nach Freigabe des Projektverantwortlichen. Nie direkt auf `main` pushen.
- Öffentlich: keine Namen (Kinder, Beschäftigte), Passwörter, Schlüssel, echten Ergebnisse – auch nicht in Commits, Issues, PR-Texten. Vor jedem Commit `git diff --cached` lesen.
- Budget 0 €: nur GitHub Free und Supabase Free. Supabase Free pausiert nach 7 Tagen ohne Nutzung (A-15).

## Pflichtlektüre zu Sessionbeginn
projekt/docs/00_annahmen.md, docs/03_projektplan.md, docs/04_backlog.md, docs/05_risikoregister.md, letzter Bericht in docs/statusberichte/.
Dann `cd projekt && python3 tools/status.py`.

## Ablauf „Starte Iteration SX“
1. Stories der Iteration aus dem Backlog nehmen, Kapazität beachten (tools/status.py warnt).
2. Umsetzen, Tests ergänzen. `npm test`, `tests/sql/run.sh` und `npm run test:browser -- <Pfad zum App-Stand>` müssen grün sein (Browsertest gegen den Feature-Branch bzw. main; liest js/config.js nie).
3. Backlog-Status, Risiken, Annahmen aktualisieren; Planänderungen ins Änderungsprotokoll (docs/06).
4. Statusbericht docs/statusberichte/SXX.md nach Vorlage in docs/06.
5. Unterlagen: Commit auf `projekt-dfg`. App-Code: Feature-Branch + Pull Request, nicht mergen.

## Nicht verhandelbar
- Keine Klarnamen, keine echten Ergebnisdateien im Repo oder Chat. Nur erfundene Testdaten.
- Keine Aufgaben, Wortlisten, Schlüssel oder Normtabellen geschützter Tests (HSP, SLS, STOLLE, LRP …).
- Eigene Aufgaben nur kriteriumsorientiert, nie PR oder T-Wert.
- Kein Förderplan ohne Freigabe durch eine Lehrkraft; jedes Ziel mit Befundbezug.
- Keine automatische Aussage zu Schullaufbahn, Versetzung oder sonderpädagogischem Unterstützungsbedarf.
- Annahmen mit [ANNAHME] kennzeichnen und in docs/00_annahmen.md eintragen; Unbelegtes mit [INFORMATION FEHLT].
- Rechte immer in der Datenbank (RLS) durchsetzen, nicht nur im Frontend.
