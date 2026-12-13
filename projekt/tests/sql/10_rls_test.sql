-- RLS- und Regeltests (B-06, AK-04, AK-06). Erwartung: alle Zeilen "OK".
\set ON_ERROR_STOP on
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-00000000000c');
insert into benutzer values ('00000000-0000-0000-0000-00000000000a','lehrkraft',true),
                            ('00000000-0000-0000-0000-00000000000b','lehrkraft',true),
                            ('00000000-0000-0000-0000-00000000000c','schulleitung',true);
insert into schuljahr values ('2026/27','2026-08-01','2027-07-31'),('2025/26','2025-08-01','2026-07-31');
insert into klasse values ('10000000-0000-0000-0000-000000000001','2026/27',1,'a'),('10000000-0000-0000-0000-000000000002','2026/27',1,'b');
insert into lehrkraft_klasse values ('00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001'),
                                    ('00000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-000000000002');
insert into kind values ('20000000-0000-0000-0000-000000000001','K7F3Q','10000000-0000-0000-0000-000000000001',null),
                        ('20000000-0000-0000-0000-000000000002','M2X9P','10000000-0000-0000-0000-000000000002',null),
                        ('20000000-0000-0000-0000-000000000003','ALT01','10000000-0000-0000-0000-000000000001','2025-06-30');
insert into messzeitpunkt values ('30000000-0000-0000-0000-000000000001','2026/27','SLS','2026-09-15','SLS Herbst');
insert into befund (id,kind,messzeitpunkt,bereich,wertart,wert,quelle) values
 ('40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','Lesen','LQ',84,'import:test'),
 ('40000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001','Lesen','LQ',101,'import:test');
insert into regelversion values ('2026-12-13.1','{}','2026-12-13',null,null);
insert into kompetenz values ('D-LES-01','Lesen','Testkompetenz','Das Kind kann ...','Test');
insert into foerderplan (id,kind,regelversion,beginn,ueberpruefung) values
 ('50000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','2026-12-13.1','2027-02-08','2027-04-05');
insert into foerderziel (id,plan,kompetenz,ziel) values ('60000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','D-LES-01','Ziel');

set role authenticated;

-- T1: Lehrkraft A sieht nur Kinder ihrer Klasse
set test.uid = '00000000-0000-0000-0000-00000000000a';
select case when count(*) = 2 and bool_and(kennung in ('K7F3Q','ALT01')) then 'OK T1 Lehrkraft A sieht nur Klasse 1a' else 'FEHLER T1' end from kind;
-- T2: Lehrkraft B sieht Befund von A nicht
set test.uid = '00000000-0000-0000-0000-00000000000b';
select case when count(*) = 1 then 'OK T2 Lehrkraft B sieht nur eigenen Befund' else 'FEHLER T2' end from befund;
-- T3: Lehrkraft B kann Plan von A nicht freigeben
do $$ begin perform foerderplan_freigeben('50000000-0000-0000-0000-000000000001'); raise notice 'FEHLER T3';
exception when others then raise notice 'OK T3 fremde Freigabe abgewiesen: %', sqlerrm; end $$;
-- T4: Freigabe ohne Befundbezug wird abgewiesen
set test.uid = '00000000-0000-0000-0000-00000000000a';
do $$ begin perform foerderplan_freigeben('50000000-0000-0000-0000-000000000001'); raise notice 'FEHLER T4';
exception when others then raise notice 'OK T4 Ziel ohne Befund abgewiesen: %', sqlerrm; end $$;
-- T5: mit Befundbezug klappt Freigabe
insert into foerderziel_befund values ('60000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001');
select foerderplan_freigeben('50000000-0000-0000-0000-000000000001');
select case when status = 'freigegeben' and freigegeben_von is not null then 'OK T5 Freigabe mit Befund' else 'FEHLER T5' end from foerderplan;
-- T6: freigegebener Plan ist unveränderlich
update foerderplan set ueberpruefung = '2027-05-01' where id = '50000000-0000-0000-0000-000000000001';
select case when ueberpruefung = '2027-04-05' then 'OK T6 freigegebener Plan unverändert' else 'FEHLER T6' end from foerderplan;
-- T7: Schulleitung sieht alle Kinder
set test.uid = '00000000-0000-0000-0000-00000000000c';
select case when count(*) = 3 then 'OK T7 Schulleitung sieht alle' else 'FEHLER T7' end from kind;
reset role;
-- T8: Löschroutine entfernt Kind mit Abgang vor Ende des letzten abgeschlossenen Schuljahres
create temp table t8 as select loeschen_faellig() as n;
select case when (select n from t8) = 1 and not exists (select 1 from kind where kennung='ALT01')
  and exists (select 1 from protokoll where ereignis='loeschung') then 'OK T8 Löschroutine mit Protokoll' else 'FEHLER T8' end;
