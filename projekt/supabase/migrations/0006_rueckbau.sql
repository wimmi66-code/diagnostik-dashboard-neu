-- Rückbau von 0006_schuljahr_loeschung.sql: entfernt Klassenzuordnungen und die neuen Funktionen,
-- stellt aktuelle_klasse und loeschen_faellig aus 0002 wieder her. Gesetzte Abgangsdaten bleiben stehen.
begin;
drop function if exists public.schuljahreswechsel(text, text, text[], boolean);
drop function if exists public.loeschen_vorschau();
drop function if exists public.loeschen_jetzt();
drop function if exists public.loesch_grenze();
drop table if exists public.klassenzuordnung;
drop function if exists public.klassenzuordnung_vor_anlage();
create or replace function public.aktuelle_klasse(k text, out schuljahr text, out klasse text)
language sql stable security definer set search_path = public as $$
  select t.schuljahr, lower(t.klasse) from public.ergebnis e join public.test t on t.id = e.test_id
  where e.kennung = k order by t.schuljahr desc, t.testdatum desc nulls last, t.id desc limit 1;
$$;
create or replace function public.loeschen_faellig() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; frist date;
begin
  select max(s.ende) into frist from public.schuljahr s where s.ende < current_date;
  with del as (delete from public.kind k where k.abgang is not null and frist is not null and k.abgang < frist returning 1)
  select count(*) into n from del;
  insert into public.protokoll (ereignis, objekt) values ('loeschung', n || ' Kinder');
  delete from public.protokoll where zeit < now() - interval '1 year';
  return n;
end $$;
revoke execute on function public.loeschen_faellig() from public, anon, authenticated;
commit;
notify pgrst, 'reload schema';
