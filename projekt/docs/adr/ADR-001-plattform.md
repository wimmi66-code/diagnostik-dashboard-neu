# ADR-001 Bestehende Plattform weiterentwickeln
Status: vorgeschlagen · 13.12.2026
Kontext: Dashboard läuft auf GitHub Pages (öffentliches Repo) + Supabase Free Frankfurt; kein Server, kein IT-Personal, Budget 0 €.
Entscheidung: Keine Neuentwicklung. Neue Module im selben Frontend, Datenbank Supabase, Logik möglichst in Postgres
(RLS, Funktionen) und im Browser; eine Edge Function nur für Sitzungscodes.
Folgen: keine Kosten, eine Person kann warten. Abhängigkeit von Supabase Free: Pausierung nach 7 Tagen ohne Nutzung, Limits,
Backups (R-04, R-11); GitHub Pages zu prüfen (R-13).
