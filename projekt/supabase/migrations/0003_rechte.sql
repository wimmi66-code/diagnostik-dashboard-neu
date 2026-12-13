-- Migration 0003: Tabellenrechte für die App (Data API) ausdrücklich setzen, Schema-Cache neu laden.
-- Anlass: Förderstufen und Förderpläne liefen online auf einen Datenbankfehler (13.12.2026). Je nach Projektstand
-- vergibt Supabase für neu angelegte Tabellen keine Rechte an die Rolle authenticated. Welche Zeilen jemand sieht oder
-- ändern darf, regelt weiterhin die Row Level Security aus 0002; diese Rechte öffnen nur den Zugang zur Tabelle.
-- Wiederholbar (grant ist idempotent). anon erhält nichts. Ausführen im Supabase SQL Editor als Ganzes.

begin;

grant usage on schema public to authenticated;

-- anon (nicht angemeldet) braucht keine der neuen Tabellen; RLS sperrt ohnehin, hier zusätzlich ohne Tabellenrecht
revoke all on public.schuljahr, public.messzeitpunkt, public.kind, public.skala_bereich, public.regelversion,
  public.kompetenz, public.massnahme, public.foerderplan, public.foerderziel, public.foerderziel_befund,
  public.foerderstufe, public.fallbesprechung, public.protokoll, public.befund_v from anon;

-- Lesen: alle Tabellen aus 0002 (RLS filtert)
grant select on public.schuljahr, public.messzeitpunkt, public.kind, public.skala_bereich, public.regelversion,
  public.kompetenz, public.massnahme, public.foerderplan, public.foerderziel, public.foerderziel_befund,
  public.foerderstufe, public.fallbesprechung, public.protokoll to authenticated;
grant select on public.befund_v to authenticated;

-- Schreiben: nur Tabellen, die die App selbst ändert (RLS prüft Rolle und Kind)
grant insert, update, delete on public.regelversion, public.kompetenz, public.massnahme, public.foerderplan,
  public.foerderziel, public.foerderziel_befund, public.foerderstufe, public.fallbesprechung to authenticated;
grant update, delete on public.kind to authenticated;          -- Abgang setzen, Löschen nach Frist (Policies kind_abgang, kind_loeschen)
grant insert, update on public.schuljahr, public.messzeitpunkt, public.skala_bereich to authenticated;   -- nur Leitung laut RLS

-- Funktionen, die Policies und App aufrufen
grant execute on function public.foerderplan_freigeben(uuid), public.hat_kind(text), public.ist_fachkonferenz(),
  public.angemeldet(), public.halbjahr_von(date) to authenticated;

commit;

-- Data API (PostgREST) kennt neue Tabellen erst nach Neuladen des Schema-Caches
notify pgrst, 'reload schema';

-- Kontrolle: alle Werte müssen true sein
select has_table_privilege('authenticated', 'public.foerderplan', 'select')          as plan_lesen,
       has_table_privilege('authenticated', 'public.foerderplan', 'insert')          as plan_anlegen,
       has_table_privilege('authenticated', 'public.foerderstufe', 'insert')         as stufe_anlegen,
       has_table_privilege('authenticated', 'public.foerderziel_befund', 'insert')   as befund_verknuepfen,
       has_function_privilege('authenticated', 'public.foerderplan_freigeben(uuid)', 'execute') as freigabe,
       not has_table_privilege('anon', 'public.foerderplan', 'select')               as anon_gesperrt;
