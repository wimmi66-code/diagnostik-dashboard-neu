-- Migration 0004 (B-45): Fallbesprechung mit Bereichen; Förderstufe 3 nur nach dokumentierter Fallbesprechung.
-- Voraussetzung: 0002 und 0003 sind eingespielt. Additiv, wiederholbar, als Ganzes im Supabase SQL Editor ausführen.
-- Rückbau: 0004_rueckbau.sql. Lokal geprüft mit tests/sql/run.sh (Prüfungen FB1–FB8).

begin;

-- 1 Bereiche, für die die Fallbesprechung Stufe 3 beschließt (leer = Besprechung ohne Stufe-3-Beschluss)
alter table public.fallbesprechung add column if not exists bereiche text[] not null default '{}';
alter table public.fallbesprechung drop constraint if exists fall_bereiche_check;
alter table public.fallbesprechung add constraint fall_bereiche_check
  check (bereiche <@ array['Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik']::text[]);

-- 2 Inhalt: mindestens zwei Rollen, Beschluss 10–2000 Zeichen, keine Anrede mit Namen, Folgetermin nach dem Datum
alter table public.fallbesprechung drop constraint if exists fall_inhalt_check;
alter table public.fallbesprechung add constraint fall_inhalt_check check (
  cardinality(beteiligte) >= 2
  and char_length(btrim(beschluss)) between 10 and 2000
  and beschluss !~ '(Frau|Herr|Fr\.|Hr\.)\s*[A-ZÄÖÜ]'
  and (naechster_termin is null or naechster_termin > datum)) not valid;

-- 3 Datum nicht in der Zukunft; Ersteller wird gesetzt, nicht übernommen
create or replace function public.fall_vor_speichern() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.datum > current_date then raise exception 'Das Datum der Fallbesprechung liegt in der Zukunft.'; end if;
  if tg_op = 'INSERT' then new.erstellt_von := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists fall_vor_speichern on public.fallbesprechung;
create trigger fall_vor_speichern before insert or update on public.fallbesprechung
  for each row execute function public.fall_vor_speichern();

-- 4 Stufe 3 nur mit Fallbesprechung desselben Kindes und Bereichs aus den letzten 90 Tagen (A-31)
create or replace function public.stufe3_pruefen() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.bestaetigt = 3 and not exists (
    select 1 from public.fallbesprechung f
    where f.kind = new.kind and new.bereich = any (f.bereiche)
      and f.datum between (coalesce(new.bestaetigt_am, now()))::date - 90 and (coalesce(new.bestaetigt_am, now()))::date) then
    raise exception 'Förderstufe 3 erst nach dokumentierter Fallbesprechung für diesen Bereich (höchstens 90 Tage alt).';
  end if;
  return new;
end $$;
drop trigger if exists stufe3_pruefen on public.foerderstufe;
create trigger stufe3_pruefen before insert or update on public.foerderstufe
  for each row execute function public.stufe3_pruefen();

-- Trigger-Funktionen nicht direkt aufrufbar
revoke all on function public.fall_vor_speichern(), public.stufe3_pruefen() from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';

-- Kontrolle: alle Werte müssen true sein
select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fallbesprechung' and column_name = 'bereiche') as spalte_bereiche,
       exists (select 1 from pg_trigger where tgname = 'stufe3_pruefen')       as stufe3_gesperrt,
       exists (select 1 from pg_trigger where tgname = 'fall_vor_speichern')   as datum_geprueft,
       has_table_privilege('authenticated', 'public.fallbesprechung', 'insert') as fall_anlegen,
       not has_table_privilege('anon', 'public.fallbesprechung', 'select')     as anon_gesperrt;
