# dfg-nrw – Diagnose & Förderung Grundschule NRW

Auftraggeber: Schulleitung Sonnenschule Hamm · Projektverantwortung: ehrenamtlich
Stand: 13.12.2026 · Phase: Iteration 1 (Projektsetup)

Dieser Ordner liegt im Repo des Bestands-Dashboards (`wimmi66-code/diagnostik-dashboard-neu`, App: https://wimmi66-code.github.io/diagnostik-dashboard-neu/) auf dem Branch `projekt-dfg`. Er enthält nur Projektunterlagen
und Entwürfe. Die App selbst (index.html, js/, css/, supabase/, vorlagen/) wird hier nicht verändert.

**Das Repo ist öffentlich.** Keine Namen, Passwörter, Schlüssel oder echten Ergebnisse in diesen Ordner.

## Arbeitsweise im Repo

| Was | Wo | Wie |
|---|---|---|
| Projektdokumente, Backlog, Statusberichte | `projekt/` auf Branch `projekt-dfg` | direkt committen |
| Änderungen an der App | Feature-Branch `feature/<story-id>-<kurz>` | Pull Request auf `main`, Merge erst nach Freigabe des Projektverantwortlichen |
| `js/config.js` | – | nie ändern, nie committen |
| GitHub-Workflows und Issue-Vorlagen | `projekt/github-vorlagen/` (inaktiv) | aktiv erst, wenn sie per freigegebenem PR nach `.github/` kommen |

Das System erweitert das bestehende Diagnostik-Dashboard (PWA auf GitHub Pages, Supabase Frankfurt) um
1. Verlaufsdiagnostik über mehrere Zeitpunkte und eigene, curriculumsbasierte Kurzaufgaben,
2. Auswertung je Kind, Klasse, Jahrgang und im Zeitverlauf,
3. regelbasierte Förderplanvorschläge, die eine Lehrkraft prüft, ändert und freigibt.

## Dokumente

| Nr. | Datei | Inhalt | Status |
|---|---|---|---|
| 00 | [docs/00_annahmen.md](docs/00_annahmen.md) | alle Annahmen und offenen Informationen | lebend |
| 01 | [docs/01_lastenheft.md](docs/01_lastenheft.md) | Anforderungen des Auftraggebers, Rechtsgrundlagen | Entwurf, Freigabe G0 |
| 02 | [docs/02_pflichtenheft.md](docs/02_pflichtenheft.md) | technische Umsetzung, Datenmodell, Regeln | Entwurf, Freigabe G1 |
| 03 | [docs/03_projektplan.md](docs/03_projektplan.md) | Iterationen, Meilensteine, Gates | aktiv |
| 04 | [docs/04_backlog.md](docs/04_backlog.md) | Epics und User Stories | aktiv |
| 05 | [docs/05_risikoregister.md](docs/05_risikoregister.md) | Risiken, Maßnahmen, Verantwortliche | aktiv |
| 06 | [docs/06_ueberwachung.md](docs/06_ueberwachung.md) | Kennzahlen, Berichtswesen, Änderungssteuerung | aktiv |
| 07 | [docs/07_datenschutz.md](docs/07_datenschutz.md) | Rollen, Löschkonzept, DSFA-Prüfung, AV-Vertrag | Entwurf, Freigabe DSB |
| 08 | [docs/08_abnahme.md](docs/08_abnahme.md) | Abnahmekriterien und Testfälle | Entwurf |
| 09 | [docs/09_verarbeitungsverzeichnis.md](docs/09_verarbeitungsverzeichnis.md) | Verarbeitungsverzeichnis Art. 30 | Entwurf, Freigabe DSB |
| 10 | [docs/10_tom.md](docs/10_tom.md) | technische und organisatorische Maßnahmen | Entwurf, Freigabe DSB |
| 11 | [docs/11_dsfa_pruefung.md](docs/11_dsfa_pruefung.md) | Prüfung DSFA-Pflicht | Entscheidung Schulleitung |
| 12 | [docs/12_av_vertrag_checkliste.md](docs/12_av_vertrag_checkliste.md) | Schritte AV-Vertrag Supabase | offen |
| 13 | [docs/13_einzelfall_foerderstufen.md](docs/13_einzelfall_foerderstufen.md) | Einzelfall, Förderstufen, Intensivierung | Entwurf, Beschluss Fachkonferenzen |
| 14 | [docs/14_ist_datenmodell.md](docs/14_ist_datenmodell.md) | Ist-Datenmodell, Rechte, Befunde, Abgleich Zielschema | Stand S2 |
| 15 | [docs/15_beschlussvorlage_fachkonferenz.md](docs/15_beschlussvorlage_fachkonferenz.md) | Beschlussvorlage Kompetenzmodell und Förderstufen | zur Beschlussfassung |
| 16 | [docs/16_anleitung_migration_0002.md](docs/16_anleitung_migration_0002.md) | Anleitung Migration 0002 einspielen, prüfen, zurückbauen | für den Projektverantwortlichen |
| ADR | [docs/adr/](docs/adr/) | Architekturentscheidungen | lebend |

## Verzeichnisse

```
github-vorlagen/   CI-Workflow und Issue-Vorlagen (inaktiv, s. o.)
config/            Risikoregeln, Ampel, Schwellen (versioniert, fachlich freizugeben)
kompetenzmodell/   Kompetenzmodell (Struktur nach Lehrplan NRW) und Maßnahmenkatalog
supabase/          Entwurf Schemaerweiterung (noch nicht mit supabase/schema.sql des Bestands abgeglichen, B-02)
app/               Regel-Engine (Entwurf); Übernahme in js/ nur per Pull Request
tests/             Regel- und Abnahmetests
tools/             Projektüberwachung (Status aus Backlog und Risikoregister)
docs/statusberichte/  ein Bericht je Iteration
```

## Projektstatus abfragen

```
cd projekt && python3 tools/status.py
npm test                 # Regeltests
bash tests/sql/run.sh    # Datenbank- und RLS-Tests (lokales Postgres, nicht als root)
```

## Grundsätze

- Nur pseudonyme Kennungen. Keine Namen, keine Geburtsdaten im System.
- Keine Inhalte geschützter Testverfahren (Aufgaben, Wortlisten, Schlüssel, Normtabellen).
- Eigene Kurzaufgaben werden kriteriumsorientiert ausgewertet, nie als Prozentrang oder T-Wert.
- Kein Förderplan ohne Freigabe durch eine Lehrkraft. Jedes Förderziel nennt den Befund, aus dem es folgt.
- Das System trifft keine Entscheidung über Schullaufbahn oder sonderpädagogischen Förderbedarf.
