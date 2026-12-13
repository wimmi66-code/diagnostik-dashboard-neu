-- Migration 0002 auf Bestand + fiktive Demodaten (B-05, B-07, ADR-004). Erwartung: alle Zeilen "OK".
-- Benutzer: a Lehrkraft 3a, b Lehrkraft 3b, c Leitung, d Fachkonferenz (alle 2026/27, erfundene Adressen).
\set ON_ERROR_STOP on

-- M: Migration selbst --------------------------------------------------------------------------------
select case when (select count(*) from test) = 104 and (select count(*) from ergebnis) = 7652
  then 'OK M1 Bestand unverändert: 104 Tests, 7652 Ergebnisse' else 'FEHLER M1' end;
select case when (select count(*) from kind) = 460 then 'OK M2 460 Kinder aus Kennungen angelegt' else 'FEHLER M2' end;
select case when (select count(*) from test where messzeitpunkt is null) = 0 and (select count(*) from messzeitpunkt) = 8
  then 'OK M3 jeder Test hat einen Messzeitpunkt, 8 Messzeitpunkte' else 'FEHLER M3' end;
select case when not exists (select 1 from ergebnis e join test t on t.id = e.test_id
  left join skala_bereich s on s.verfahren = t.verfahren and s.skala = e.skala where s.bereich is null)
  then 'OK M4 alle Bestandsskalen einem Bereich zugeordnet' else 'FEHLER M4' end;
select case when (select halbjahr from messzeitpunkt where verfahren = 'HSP' and datum = '2026-02-10') = 2
  and (select halbjahr from messzeitpunkt where verfahren = 'LRP' and datum = '2026-09-10') = 1
  then 'OK M5 Halbjahr wie im Dashboard' else 'FEHLER M5' end;
do $$ begin
  begin
    insert into ergebnis (test_id, kennung, skala) values (1, 'ungültig mit Leerzeichen', 'OV');
    raise notice 'FEHLER M6';
  exception when check_violation then raise notice 'OK M6 unzulässige Kennung abgewiesen'; end;
end $$;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'a@example.invalid'), ('00000000-0000-0000-0000-00000000000b', 'b@example.invalid'),
 ('00000000-0000-0000-0000-00000000000c', 'c@example.invalid'), ('00000000-0000-0000-0000-00000000000d', 'd@example.invalid');
update profile set rolle = 'leitung' where id = '00000000-0000-0000-0000-00000000000c';
update profile set rolle = 'fachkonferenz' where id = '00000000-0000-0000-0000-00000000000d';
insert into zuordnung (user_id, klasse, schuljahr) values
 ('00000000-0000-0000-0000-00000000000a', '3a', '2026/27'), ('00000000-0000-0000-0000-00000000000b', '3b', '2026/27');
insert into regelversion (id, art, regeln, gueltig_ab) values ('2026-12-13.1', 'risiko', '{}', '2026-12-13');
insert into kompetenz values ('D-LES-01', 'Lesen', 2, 'Testkompetenz (fiktiv)', 'Das Kind kann ...', 'Test');
create temp table k3a as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3a' and t.schuljahr = '2026/27';
create temp table k3b as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3b' and t.schuljahr = '2026/27';
grant select on k3a, k3b to authenticated, anon;

set role authenticated;
-- R: Rechte -----------------------------------------------------------------------------------------
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
select case when (select count(distinct kennung) from befund_v) = (select count(*) from k3a)
  and not exists (select 1 from befund_v where kennung not in (select kennung from k3a))
  then 'OK R1 Lehrkraft 3a sieht nur Kinder ihrer Klasse (' || (select count(*) from k3a) || ')' else 'FEHLER R1' end;
select case when exists (select 1 from befund_v where schuljahr = '2025/26' and klasse = '2a')
  then 'OK R2 Verlauf: Vorjahreswerte (2a 2025/26) der eigenen Kinder sichtbar (E-03)' else 'FEHLER R2' end;
select case when not exists (select 1 from test where schuljahr = '2025/26') and (select count(*) from ergebnis) > 0
  then 'OK R3 Bestandsansicht unverändert: alte Klassentests bleiben unsichtbar' else 'FEHLER R3' end;
select case when (select count(*) from kind) = (select count(*) from k3a) then 'OK R4 Kinderliste nur eigene Klasse' else 'FEHLER R4' end;

select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false);
select case when not exists (select 1 from befund_v where kennung in (select kennung from k3a))
  then 'OK R5 Lehrkraft 3b sieht Kinder der 3a nicht' else 'FEHLER R5' end;

do $$ begin
  begin perform * from aktuelle_klasse((select kennung from k3a limit 1)); raise notice 'FEHLER R8';
  exception when insufficient_privilege then raise notice 'OK R8 Klasse einer Kennung nicht direkt abfragbar'; end;
end $$;
reset role; set role anon;
select set_config('test.uid', '', false);
select case when (select count(*) from kind) = 0 and (select count(*) from messzeitpunkt) = 0
  then 'OK R6 ohne Anmeldung keine Daten' else 'FEHLER R6' end;
do $$ begin
  begin perform 1 from befund_v limit 1; raise notice 'FEHLER R7';
  exception when insufficient_privilege then raise notice 'OK R7 Sicht für anonyme Aufrufe gesperrt'; end;
end $$;
reset role; set role authenticated;

-- I: Import mit automatischem Messzeitpunkt (B-07) -----------------------------------------------
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
insert into test (verfahren, fach, klasse, stufe, schuljahr, testdatum, datei)
  values ('STOLLE', 'Deutsch', '3a', 3, '2026/27', '2027-01-20', 'TESTDATEN_neu');
insert into ergebnis (test_id, kennung, skala, pr, tw)
  select id, 'neu01', 'LES', 12, 38 from test where datei = 'TESTDATEN_neu';
reset role;
select case when (select m.halbjahr from test t join messzeitpunkt m on m.id = t.messzeitpunkt where t.datei = 'TESTDATEN_neu') = 1
  and exists (select 1 from kind where kennung = 'neu01')
  and exists (select 1 from protokoll where ereignis = 'import' and benutzer = '00000000-0000-0000-0000-00000000000a')
  then 'OK I1 Import: Messzeitpunkt (1. Hj.), neues Kind und Protokoll automatisch' else 'FEHLER I1' end;
set role authenticated;

-- F: Förderplan --------------------------------------------------------------------------------------
create temp table fp (id uuid, kind text, eigen bigint, fremd bigint);
insert into fp select gen_random_uuid(), k.kennung,
  (select e.id from ergebnis e join test t on t.id = e.test_id where e.kennung = k.kennung and t.verfahren = 'SLS' order by t.testdatum desc limit 1),
  null from (select kennung from k3a order by kennung limit 1) k;
reset role;
update fp set fremd = (select e.id from ergebnis e where e.kennung = (select kennung from k3b order by kennung limit 1) limit 1);
set role authenticated;

insert into foerderplan (id, kind, regelversion, beginn, ueberpruefung) select id, kind, '2026-12-13.1', '2027-02-08', '2027-04-05' from fp;
insert into foerderziel (id, plan, kompetenz, ziel) select '60000000-0000-0000-0000-000000000001', id, 'D-LES-01', 'Ziel (fiktiv)' from fp;
do $$ begin perform foerderplan_freigeben((select id from fp)); raise notice 'FEHLER F1';
exception when others then raise notice 'OK F1 Ziel ohne Befund abgewiesen: %', sqlerrm; end $$;

reset role;
insert into foerderziel_befund select '60000000-0000-0000-0000-000000000001', fremd from fp;
set role authenticated;
do $$ begin perform foerderplan_freigeben((select id from fp)); raise notice 'FEHLER F2';
exception when others then raise notice 'OK F2 Befund eines anderen Kindes abgewiesen: %', sqlerrm; end $$;
reset role;
delete from foerderziel_befund;
set role authenticated;

insert into foerderziel_befund select '60000000-0000-0000-0000-000000000001', eigen from fp;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false);
do $$ begin perform foerderplan_freigeben((select id from fp)); raise notice 'FEHLER F3';
exception when others then raise notice 'OK F3 fremde Lehrkraft darf nicht freigeben: %', sqlerrm; end $$;

select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
select foerderplan_freigeben((select id from fp));
update foerderplan set ueberpruefung = '2027-06-01';
update foerderziel set ziel = 'geändert';
select case when (select status from foerderplan) = 'freigegeben' and (select ueberpruefung from foerderplan) = '2027-04-05'
  and (select ziel from foerderziel) = 'Ziel (fiktiv)'
  then 'OK F4 Freigabe mit eigenem Befund; Plan und Ziele danach unveränderlich' else 'FEHLER F4' end;

-- S: Förderstufe und Fallbesprechung -----------------------------------------------------------------
do $$ begin
  begin
    insert into foerderstufe (kind, bereich, vorgeschlagen, regelversion, bestaetigt, bestaetigt_von, bestaetigt_am)
      select kind, 'Lesen', 2, '2026-12-13.1', 2, '00000000-0000-0000-0000-00000000000c', now() from fp;
    raise notice 'FEHLER S1';
  exception when insufficient_privilege then raise notice 'OK S1 Bestätigung im fremden Namen abgewiesen'; end;
end $$;
insert into foerderstufe (kind, bereich, vorgeschlagen, regelversion, bestaetigt, bestaetigt_von, bestaetigt_am)
  select kind, 'Lesen', 2, '2026-12-13.1', 2, '00000000-0000-0000-0000-00000000000a', now() from fp;
do $$ begin
  begin
    insert into fallbesprechung (kind, datum, beteiligte, beschluss) select kind, '2027-03-01', array['klassenleitung','Frau X'], 'Test' from fp;
    raise notice 'FEHLER S2';
  exception when check_violation then raise notice 'OK S2 Fallbesprechung nimmt nur Rollen, keine Namen'; end;
end $$;
insert into fallbesprechung (kind, datum, beteiligte, beschluss) select kind, '2027-03-01', array['klassenleitung','foerderlehrkraft'], 'Test' from fp;
select case when (select count(*) from foerderstufe) = 1 and (select count(*) from fallbesprechung) = 1
  then 'OK S3 Stufe bestätigt und Fallbesprechung gespeichert' else 'FEHLER S3' end;

-- K: Kompetenzpflege nach Rolle -------------------------------------------------------------------
do $$ begin
  begin insert into kompetenz values ('D-LES-02', 'Lesen', 2, 'x', 'x', 'x'); raise notice 'FEHLER K1';
  exception when insufficient_privilege then raise notice 'OK K1 Lehrkraft pflegt keine Kompetenzen'; end;
end $$;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000d', false);
insert into kompetenz values ('D-LES-02', 'Lesen', 2, 'x', 'x', 'Fachkonferenz (Test)');
select case when (select count(*) from kompetenz) = 2 and (select count(*) from befund_v) = 0
  then 'OK K2 Fachkonferenz pflegt Kompetenzen, sieht aber keine Ergebnisse' else 'FEHLER K2' end;

-- L: Löschen ---------------------------------------------------------------------------------------
select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
do $$ begin
  begin
    delete from test where id = (select e.test_id from ergebnis e where e.id = (select eigen from fp));
    raise notice 'FEHLER L1';
  exception when foreign_key_violation then raise notice 'OK L1 Test mit Bezug in freigegebenem Förderplan nicht löschbar'; end;
end $$;
do $$ begin
  begin perform loeschen_faellig(); raise notice 'FEHLER L2';
  exception when insufficient_privilege then raise notice 'OK L2 Löschroutine nicht über die App aufrufbar'; end;
end $$;
update kind set abgang = '2025-07-15' where kennung = (select kind from fp);
reset role;
create temp table l3 as select loeschen_faellig() as n;
select case when (select n from l3) = 1 and not exists (select 1 from ergebnis where kennung = (select kind from fp))
  and not exists (select 1 from foerderplan) and not exists (select 1 from foerderstufe)
  and exists (select 1 from protokoll where ereignis = 'loeschung')
  then 'OK L3 Löschroutine entfernt Kind mit Ergebnissen, Plan, Stufe; protokolliert' else 'FEHLER L3' end;
