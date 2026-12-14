-- B-27: Überprüfung freigegebener Förderpläne (Migration 0007). Läuft in "re" nach 70_schuljahr_test.sql. Nur fiktive Daten.
\set ON_ERROR_STOP on
create temp table ue (name text primary key, wert text);
grant all on ue to authenticated;
-- eine Lehrkraft (lk), ein Kind ihrer Klasse und eine Lehrkraft (fremd), die dieses Kind nicht sieht
create temp table sicht (uid text, kennung text);
grant all on sicht to authenticated;
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false); insert into sicht select current_setting('test.uid'), kennung from kind;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false); insert into sicht select current_setting('test.uid'), kennung from kind;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000e', false); insert into sicht select current_setting('test.uid'), kennung from kind;
reset role;
insert into ue select x.n, x.w from (select s.uid, s.kennung, o.uid as fremd from sicht s
  join (values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000e')) o(uid) on o.uid <> s.uid
  where not exists (select 1 from sicht y where y.uid = o.uid and y.kennung = s.kennung) order by s.uid, s.kennung limit 1) t,
  lateral (values ('lk', t.uid), ('kind', t.kennung), ('fremd', t.fremd)) x(n, w);
do $$
declare k text := (select wert from ue where name = 'kind'); rv text := (select id from regelversion limit 1); p uuid; q uuid;
begin
  if k is null then raise notice 'FEHLER UE kein Testkind'; return; end if;
  insert into foerderplan (kind, regelversion, beginn, ueberpruefung, status, freigegeben_von, freigegeben_am)
    values (k, rv, '2026-11-01', '2026-12-20', 'freigegeben', (select wert from ue where name = 'lk')::uuid, now()) returning id into p;
  insert into foerderziel (plan, ziel, massnahmen) values (p, 'Ziel eins (fiktiv)', '{"nr":1,"liste":[]}'), (p, 'Ziel zwei (fiktiv)', '{"nr":2,"liste":[]}');
  insert into foerderplan (kind, regelversion, beginn, ueberpruefung) values (k, rv, '2026-12-01', '2027-01-20') returning id into q;
  insert into foerderziel (plan, ziel, massnahmen) values (q, 'Ziel im Entwurf (fiktiv)', '{"nr":1,"liste":[]}');
  insert into ue values ('plan', p::text), ('entwurf', q::text),
    ('z1', (select id::text from foerderziel where plan = p and ziel like 'Ziel eins%')),
    ('z2', (select id::text from foerderziel where plan = p and ziel like 'Ziel zwei%')),
    ('zq', (select id::text from foerderziel where plan = q));
end $$;

set role authenticated;
create or replace function pg_temp.versuch(uid text, plan text, erg jsonb) returns text language plpgsql as $$
begin
  perform set_config('test.uid', uid, false);
  perform foerderplan_ueberpruefen(plan::uuid, erg);
  return 'ok';
exception when others then return sqlerrm;
end $$;
create temp view gut as select jsonb_build_object((select wert from ue where name = 'z1'), 'erreicht', (select wert from ue where name = 'z2'), 'teilweise') as erg;

select case when pg_temp.versuch('00000000-0000-0000-0000-00000000000d', (select wert from ue where name = 'plan'), (select erg from gut)) = 'keine Berechtigung'
  then 'OK UE1 Fachkonferenz kann nicht überprüfen' else 'FEHLER UE1' end;
select case when pg_temp.versuch((select wert from ue where name = 'fremd'), (select wert from ue where name = 'plan'), (select erg from gut)) = 'keine Berechtigung'
  then 'OK UE2 Lehrkraft einer fremden Klasse kann nicht überprüfen' else 'FEHLER UE2' end;
select case when pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'plan'),
    jsonb_build_object((select wert from ue where name = 'z1'), 'erreicht')) like 'Für jedes Ziel%'
  and pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'plan'),
    jsonb_build_object((select wert from ue where name = 'z1'), 'gut', (select wert from ue where name = 'z2'), 'nicht')) like 'Ergebnis nur%'
  and pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'plan'),
    (select erg from gut) || jsonb_build_object((select wert from ue where name = 'zq'), 'nicht')) like 'Ziel gehört nicht%'
  then 'OK UE3 unvollständige, ungültige und fremde Ergebnisse abgelehnt' else 'FEHLER UE3' end;
select case when pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'entwurf'),
    jsonb_build_object((select wert from ue where name = 'zq'), 'nicht')) like 'Nur ein freigegebener%'
  then 'OK UE4 Entwurf wird nicht überprüft' else 'FEHLER UE4' end;
select case when pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'plan'), (select erg from gut)) = 'ok'
  then 'OK UE5 Lehrkraft der Klasse überprüft' else 'FEHLER UE5' end;
-- danach unveränderlich: zweite Überprüfung und direktes Ändern
select case when pg_temp.versuch((select wert from ue where name = 'lk'), (select wert from ue where name = 'plan'), (select erg from gut)) like 'Nur ein freigegebener%'
  then 'OK UE6a zweite Überprüfung abgelehnt' else 'FEHLER UE6a' end;
select set_config('test.uid', (select wert from ue where name = 'lk'), false);
with u as (update foerderziel set ergebnis = 'nicht' where id = (select wert from ue where name = 'z1')::uuid returning 1)
insert into ue select 'direkt', count(*)::text from u;
reset role;
select case when (select status from foerderplan where id = (select wert from ue where name = 'plan')::uuid) = 'ueberprueft'
  and (select ergebnis from foerderziel where id = (select wert from ue where name = 'z1')::uuid) = 'erreicht'
  and (select ergebnis from foerderziel where id = (select wert from ue where name = 'z2')::uuid) = 'teilweise'
  and (select wert from ue where name = 'direkt') = '0'
  and exists (select 1 from protokoll where ereignis = 'ueberpruefung' and objekt = (select wert from ue where name = 'plan')
              and benutzer = (select wert from ue where name = 'lk')::uuid)
  then 'OK UE6 Ergebnisse gespeichert, Plan überprüft und unveränderlich, Protokoll' else 'FEHLER UE6' end;
-- ohne Konto
set role anon;
do $$ begin
  perform foerderplan_ueberpruefen(gen_random_uuid(), '{}'::jsonb);
  raise notice 'FEHLER UE7';
exception when insufficient_privilege then raise notice 'OK UE7 ohne Konto kein Aufruf'; end $$;
reset role;
-- aufräumen: Testpläne entfernen
delete from foerderplan where id in (select wert::uuid from ue where name in ('plan', 'entwurf'));
