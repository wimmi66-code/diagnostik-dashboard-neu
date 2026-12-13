-- Rückbau von 0004_fallbesprechung.sql: Zustand nach 0002/0003 wiederherstellen.
-- Die Spalte bereiche der Fallbesprechungen geht verloren; Fallbesprechungen und Förderstufen bleiben erhalten.

begin;
drop trigger if exists stufe3_pruefen on public.foerderstufe;
drop trigger if exists fall_vor_speichern on public.fallbesprechung;
drop function if exists public.stufe3_pruefen();
drop function if exists public.fall_vor_speichern();
alter table public.fallbesprechung drop constraint if exists fall_inhalt_check;
alter table public.fallbesprechung drop constraint if exists fall_bereiche_check;
alter table public.fallbesprechung drop column if exists bereiche;
commit;

notify pgrst, 'reload schema';
