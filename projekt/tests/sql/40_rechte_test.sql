-- Migration 0003 (Rechte) in einer Datenbank ohne automatische Rechte für neue Tabellen. Erwartung: alle Zeilen "OK".
-- Vorher in run.sh: Bestand + Demodaten, Standardrechte entzogen, 0002, Prüfung V1 (ohne 0003 kein Zugriff), dann 0003.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'c@example.invalid'),
  ('00000000-0000-0000-0000-00000000000a', 'a@example.invalid');
update profile set rolle = 'leitung' where id = '00000000-0000-0000-0000-00000000000c';
insert into zuordnung (user_id, klasse, schuljahr) values ('00000000-0000-0000-0000-00000000000a', '3a', '2026/27');
create temp table k3a as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3a' and t.schuljahr = '2026/27';
create temp table e3a as select e.id from ergebnis e join test t on t.id = e.test_id where t.klasse = '3a' and t.schuljahr = '2026/27' limit 1;
create temp table k3b as select e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3b' and t.schuljahr = '2026/27' limit 1;
grant select on k3a, e3a, k3b to authenticated;

-- Leitung: Regelversion anlegen, Stufe und Plan wie die App
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into regelversion (id, art, regeln, gueltig_ab, freigegeben_von, freigegeben_am)
  values ('2026-12-13.1', 'risiko', '{}', '2026-12-13', '00000000-0000-0000-0000-00000000000c', now());
insert into foerderstufe (kind, bereich, vorgeschlagen, bestaetigt, regelversion, bestaetigt_von, bestaetigt_am)
  select kennung, 'Lesen', 1, 1, '2026-12-13.1', '00000000-0000-0000-0000-00000000000c', now() from k3a limit 1;
select case when (select count(*) from foerderstufe) = 1 then 'OK V2 Leitung legt Regelversion und Förderstufe an' else 'FEHLER V2' end;

-- Lehrkraft 3a: Plan mit Ziel, Befund, Freigabe (wie js/store.js)
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
create temp table plan as
  with p as (insert into foerderplan (kind, regelversion, beginn, ueberpruefung)
             select e.kennung, '2026-12-13.1', '2026-12-14', '2027-02-08' from ergebnis e where e.id = (select id from e3a) returning id)
  select id from p;
insert into foerderziel (plan, ziel, massnahmen) select id, 'Das Kind … (fiktiv)', '{"nr":1,"bereich":"Lesen","liste":["Lautlese-Tandem"]}' from plan;
insert into foerderziel_befund (ziel, ergebnis) select z.id, (select id from e3a) from foerderziel z where z.plan = (select id from plan);
select foerderplan_freigeben((select id from plan));
select case when (select status from foerderplan where id = (select id from plan)) = 'freigegeben'
  and (select (massnahmen->>'nr')::int from foerderziel where plan = (select id from plan)) = 1
  then 'OK V3 Lehrkraft legt Plan mit Ziel und Befund an und gibt frei' else 'FEHLER V3' end;
do $$ begin
  update foerderplan set ueberpruefung = '2027-03-01' where id = (select id from plan);
  if found then raise notice 'FEHLER V4'; else raise notice 'OK V4 freigegebener Plan bleibt unverändert'; end if;
end $$;
-- fremdes Kind (3b) bleibt gesperrt
do $$ begin
  insert into foerderplan (kind, regelversion, beginn, ueberpruefung)
    select kennung, '2026-12-13.1', '2026-12-14', '2027-02-08' from k3b;
  raise notice 'FEHLER V5';
exception when insufficient_privilege then raise notice 'OK V5 Plan für Kind einer fremden Klasse abgewiesen'; end $$;
reset role;

-- anon: kein Zugriff
set role anon;
do $$ begin
  perform count(*) from foerderplan; raise notice 'FEHLER V6';
exception when insufficient_privilege then raise notice 'OK V6 ohne Anmeldung kein Tabellenzugriff'; end $$;
reset role;
