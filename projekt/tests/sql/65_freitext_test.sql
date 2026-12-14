-- B-55: Lehrkraft bewertet Freitext-Antworten (Recht antwort_bewerten aus 0005). Läuft in "re" nach 60_kurzaufgaben_test.sql.
-- Antwort b…03: Freitext eines Kindes der Klasse 3a (2026/27). Nur fiktive Daten.
\set ON_ERROR_STOP on
create temp table fr (n int, z int);
grant all on fr to authenticated;
set role authenticated;
-- KA16a Lehrkraft 3b (fremde Klasse): Aktualisierung trifft keine Zeile
select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false);
with u as (update antwort set korrekt = true, bewertet_von = '00000000-0000-0000-0000-00000000000b' where id = 'b0000000-0000-0000-0000-000000000003' returning 1)
insert into fr select 1, count(*) from u;
-- KA16b Fachkonferenz: keine Zeile
select set_config('test.uid', '00000000-0000-0000-0000-00000000000d', false);
with u as (update antwort set korrekt = true, bewertet_von = '00000000-0000-0000-0000-00000000000d' where id = 'b0000000-0000-0000-0000-000000000003' returning 1)
insert into fr select 2, count(*) from u;
-- KA16c Lehrkraft 3a darf nicht im Namen einer anderen Person bewerten
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  update antwort set korrekt = true, bewertet_von = '00000000-0000-0000-0000-00000000000c' where id = 'b0000000-0000-0000-0000-000000000003';
  raise notice 'FEHLER KA16c';
exception when insufficient_privilege then raise notice 'OK KA16c Bewertung nur unter eigenem Namen'; end $$;
-- KA16d Lehrkraft 3a bewertet; Antworttext bleibt unverändert und ist nicht änderbar
with u as (update antwort set korrekt = true, bewertet_von = '00000000-0000-0000-0000-00000000000a' where id = 'b0000000-0000-0000-0000-000000000003' returning 1)
insert into fr select 4, count(*) from u;
do $$ begin
  update antwort set antwort = '{"wert":"anders"}' where id = 'b0000000-0000-0000-0000-000000000003';
  raise notice 'FEHLER KA16e';
exception when insufficient_privilege then raise notice 'OK KA16e Antworttext der Kinder ist nicht änderbar'; end $$;
reset role;
select case when (select z from fr where n = 1) = 0 and (select z from fr where n = 2) = 0 then 'OK KA16a Fremde Klasse und Fachkonferenz können nicht bewerten' else 'FEHLER KA16a' end;
select case when (select z from fr where n = 4) = 1 and (select korrekt from antwort where id = 'b0000000-0000-0000-0000-000000000003')
  and (select bewertet_von from antwort where id = 'b0000000-0000-0000-0000-000000000003') = '00000000-0000-0000-0000-00000000000a'
  and (select antwort->>'wert' from antwort where id = 'b0000000-0000-0000-0000-000000000003') = 'erst 7 + 3, dann 2'
  then 'OK KA16d Lehrkraft der Klasse bewertet Freitext, bewertende Person gespeichert' else 'FEHLER KA16d' end;
