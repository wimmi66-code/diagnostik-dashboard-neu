-- Migration 0005 (Kurzaufgaben, Import als Transaktion). Läuft in der Datenbank "re" nach 0005. Erwartung: alle Zeilen "OK".
-- Nur fiktive Aufgaben und Daten.
\set ON_ERROR_STOP on
-- Vorbereitung als Eigentümer: fiktive Kompetenz, drei Aufgaben, ein Set, Lehrkraft 3b
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000b', 'b@example.invalid') on conflict do nothing;
insert into zuordnung (user_id, klasse, schuljahr) values ('00000000-0000-0000-0000-00000000000b', '3b', '2026/27');
insert into kompetenz (id, bereich, jahrgang_bis_ende, beschreibung, foerderziel_vorlage, quelle)
  values ('M-ZO-99', 'Mathematik', 4, 'Testkompetenz (fiktiv)', 'Das Kind … (fiktiv)', 'Test');
insert into aufgabe (id, kompetenz, jahrgang, niveau, typ, inhalt, loesung, eigenentwicklung_bestaetigt_von) values
  ('a0000000-0000-0000-0000-000000000001', 'M-ZO-99', 3, 1, 'zahl', '{"frage":"7 + 5 = ?"}', '{"wert":12}', '00000000-0000-0000-0000-00000000000c'),
  ('a0000000-0000-0000-0000-000000000002', 'M-ZO-99', 3, 1, 'auswahl', '{"frage":"Welche Zahl ist größer?","optionen":["47","74"]}', '{"wert":"74"}', '00000000-0000-0000-0000-00000000000c'),
  ('a0000000-0000-0000-0000-000000000003', 'M-ZO-99', 3, 2, 'freitext', '{"frage":"Erkläre deinen Rechenweg."}', null, '00000000-0000-0000-0000-00000000000c'),
  ('a0000000-0000-0000-0000-000000000009', 'M-ZO-99', 3, 1, 'zahl', '{"frage":"nicht im Set"}', '{"wert":1}', '00000000-0000-0000-0000-00000000000c');
insert into aufgabenset (id, titel, jahrgang, bereich) values ('5e700000-0000-0000-0000-000000000001', 'Mathe 3 Test (fiktiv)', 3, 'Mathematik');
insert into aufgabenset_aufgabe (set_id, aufgabe, pos) values
  ('5e700000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 1),
  ('5e700000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 2),
  ('5e700000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 3);
create temp table k3a2 as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3a' and t.schuljahr = '2026/27' order by 1 limit 2;
create temp table k3b1 as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3b' and t.schuljahr = '2026/27' order by 1 limit 1;
create temp table s (id uuid, code text);
grant select on k3a2, k3b1 to authenticated, anon; grant all on s to authenticated, anon;

-- KA1 Lehrkraft 3a startet eine Sitzung für zwei Kinder ihrer Klasse
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
insert into s select id, code from sitzung_starten('3a', '2026/27', '5e700000-0000-0000-0000-000000000001', (select array_agg(kennung) from k3a2), 45);
select case when (select code from s) ~ '^[A-HJ-NP-Z2-9]{6}$' and (select count(*) from sitzung) = 1
  then 'OK KA1 Lehrkraft startet Sitzung, Code mit 6 Zeichen' else 'FEHLER KA1' end;

-- KA2 Kind einer fremden Klasse, zu lange Dauer: abgelehnt
do $$ declare n int := 0; begin
  begin perform sitzung_starten('3a', '2026/27', '5e700000-0000-0000-0000-000000000001', (select array_agg(kennung) from k3b1), 45);
  exception when insufficient_privilege then n := n + 1; end;
  begin perform sitzung_starten('3b', '2026/27', '5e700000-0000-0000-0000-000000000001', (select array_agg(kennung) from k3b1), 45);
  exception when insufficient_privilege then n := n + 1; end;
  begin perform sitzung_starten('3a', '2026/27', '5e700000-0000-0000-0000-000000000001', (select array_agg(kennung) from k3a2), 120);
  exception when raise_exception then n := n + 1; end;
  if n = 3 then raise notice 'OK KA2 fremdes Kind, fremde Klasse und Dauer über 90 Minuten abgelehnt'; else raise notice 'FEHLER KA2 %', n; end if;
end $$;
reset role;

-- KA3 anon (iPad) darf keine Sitzung starten und keine Tabellen lesen
set role anon; select set_config('test.uid', '', false);
do $$ declare n int := 0; begin
  begin perform sitzung_starten('3a', '2026/27', '5e700000-0000-0000-0000-000000000001', array['x'], 45);
  exception when insufficient_privilege then n := n + 1; end;
  begin perform count(*) from antwort; exception when insufficient_privilege then n := n + 1; end;
  begin perform count(*) from aufgabe; exception when insufficient_privilege then n := n + 1; end;
  if n = 3 then raise notice 'OK KA3 iPad ohne Konto: kein Start, kein Lesen von Antworten und Aufgaben'; else raise notice 'FEHLER KA3 %', n; end if;
end $$;

-- KA4 iPad öffnet die Sitzung: Kinder und Aufgaben, aber keine Lösungen
create temp table o as select sitzung_oeffnen(lower((select code from s))) as j;
select case when jsonb_array_length((select j from o)->'kinder') = 2 and jsonb_array_length((select j from o)->'aufgaben') = 3
  and (select j from o)::text !~ 'loesung' and (select j from o)::text !~ '"74"\s*}'
  then 'OK KA4 Sitzung geöffnet: 2 Kinder, 3 Aufgaben, keine Lösungen' else 'FEHLER KA4 ' || (select j from o)::text end;

-- KA5 falscher Code
do $$ begin perform sitzung_oeffnen('ZZZZZZ'); raise notice 'FEHLER KA5';
exception when no_data_found then raise notice 'OK KA5 falscher Code abgelehnt'; end $$;

-- KA6 Antworten senden: richtig, falsch, Freitext
create temp table r1 as select antworten_senden((select code from s), jsonb_build_array(
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000001', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000001', 'antwort', '{"wert":12}'::jsonb, 'zeit', now()),
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000002', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000002', 'antwort', '{"wert":"47"}'::jsonb, 'zeit', now()),
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000003', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000003', 'antwort', '{"wert":"erst 7 + 3, dann 2"}'::jsonb, 'zeit', now()))) as j;
-- KA7 dasselbe noch einmal (Puffer sendet erneut)
create temp table r2 as select antworten_senden((select code from s), jsonb_build_array(
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000001', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000001', 'antwort', '{"wert":12}'::jsonb, 'zeit', now()),
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000004', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000001', 'antwort', '{"wert":13}'::jsonb, 'zeit', now()))) as j;
-- KA8 fremdes Kind, Aufgabe außerhalb des Sets
create temp table r3 as select antworten_senden((select code from s), jsonb_build_array(
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000005', 'kind', (select kennung from k3b1), 'aufgabe', 'a0000000-0000-0000-0000-000000000001', 'antwort', '{"wert":12}'::jsonb),
  jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000006', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000009', 'antwort', '{"wert":1}'::jsonb))) as j;
reset role;
select case when (select j from r1) = '{"neu":3,"schon_da":0,"abgelehnt":0}'::jsonb
  and (select array_agg(korrekt order by id)::text from antwort) = '{t,f,NULL}'
  then 'OK KA6 3 Antworten gespeichert und in der Datenbank bewertet (richtig, falsch, Freitext offen)' else 'FEHLER KA6 ' || (select j from r1)::text end;
select case when (select j from r2) = '{"neu":0,"schon_da":2,"abgelehnt":0}'::jsonb and (select count(*) from antwort) = 3
  then 'OK KA7 erneutes Senden aus dem Puffer ändert nichts, erste Antwort zählt' else 'FEHLER KA7 ' || (select j from r2)::text end;
select case when (select j from r3) = '{"neu":0,"schon_da":0,"abgelehnt":2}'::jsonb
  then 'OK KA8 Antwort für fremdes Kind und fremde Aufgabe abgelehnt' else 'FEHLER KA8 ' || (select j from r3)::text end;

-- KA9 Lehrkraft 3a sieht die Antworten, Lehrkraft 3b nicht
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
create temp table n_a as select count(*) as n from antwort;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false);
create temp table n_b as select (select count(*) from antwort) as n, (select count(*) from sitzung) as s;
reset role;
select case when (select n from n_a) = 3 and (select n from n_b) = 0 and (select s from n_b) = 0
  then 'OK KA9 Antworten und Sitzung nur für die Lehrkraft der Klasse sichtbar' else 'FEHLER KA9' end;

-- KA10 nach Ablauf: Öffnen nicht mehr, Nachsenden bis 24 Stunden, danach nicht
update sitzung set gestartet_am = now() - interval '3 hours', gueltig_bis = now() - interval '2 hours 15 minutes';
set role anon;
do $$ declare n int := 0; j jsonb; begin
  begin perform sitzung_oeffnen((select code from s)); exception when no_data_found then n := n + 1; end;
  j := antworten_senden((select code from s), jsonb_build_array(jsonb_build_object('id', 'b0000000-0000-0000-0000-000000000007',
       'kind', (select max(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000001', 'antwort', '{"wert":12}'::jsonb)));
  if (j->>'neu')::int = 1 then n := n + 1; end if;
  if n = 2 then raise notice 'OK KA10 abgelaufene Sitzung: Öffnen gesperrt, Nachsenden aus dem Puffer möglich'; else raise notice 'FEHLER KA10 %', n; end if;
end $$;
reset role;
update sitzung set gestartet_am = now() - interval '27 hours', gueltig_bis = now() - interval '26 hours';
set role anon;
do $$ begin
  perform antworten_senden((select code from s), '[]'::jsonb); raise notice 'FEHLER KA11';
exception when no_data_found then raise notice 'OK KA11 mehr als 24 Stunden nach Ende: Nachsenden abgelehnt'; end $$;
reset role;

-- KA12 Import als Transaktion (B-47): Lehrkraft legt an, ersetzt; Fehler lässt alten Stand stehen; fremde Klasse gesperrt
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
create temp table imp as select test_importieren('{"verfahren":"XTEST","fach":"Mathematik","klasse":"3a","stufe":3,"schuljahr":"2026/27","testdatum":"2026-12-01"}',
  jsonb_build_array(jsonb_build_object('kennung', (select min(kennung) from k3a2), 'skala', 'GES', 'tw', 45)), false) as id;
do $$ declare n int := 0; v bigint; begin
  begin perform test_importieren('{"verfahren":"XTEST","fach":"Mathematik","klasse":"3a","stufe":3,"schuljahr":"2026/27","testdatum":"2026-12-01"}', '[]', false);
  exception when unique_violation then n := n + 1; end;
  v := test_importieren('{"verfahren":"XTEST","fach":"Mathematik","klasse":"3a","stufe":3,"schuljahr":"2026/27","testdatum":"2026-12-01"}',
       jsonb_build_array(jsonb_build_object('kennung', (select min(kennung) from k3a2), 'skala', 'GES', 'tw', 47)), true);
  if v <> (select id from imp) and not exists (select 1 from test where id = (select id from imp)) then n := n + 1; end if;
  begin perform test_importieren('{"verfahren":"XTEST","fach":"Mathematik","klasse":"3a","stufe":3,"schuljahr":"2026/27","testdatum":"2026-12-01"}',
       '[{"kennung":"ungültig mit Leerzeichen","skala":"GES","tw":50}]', true);
  exception when others then n := n + 1; end;
  if (select tw from ergebnis e join test t on t.id = e.test_id where t.verfahren = 'XTEST') = 47 then n := n + 1; end if;
  begin perform test_importieren('{"verfahren":"XTEST","fach":"Mathematik","klasse":"3b","stufe":3,"schuljahr":"2026/27"}', '[]', false);
  exception when insufficient_privilege then n := n + 1; end;
  if n = 5 then raise notice 'OK KA12 Import: Lehrkraft ersetzt eigenen Test, Fehler hinterlässt keine Teildaten, fremde Klasse gesperrt (D-01, D-02)';
  else raise notice 'FEHLER KA12 %', n; end if;
end $$;
reset role;

-- KA15 Aufgabentypen Zuordnen und Legen (B-17): Bewertung in der Datenbank, Reihenfolge der Paare egal
insert into aufgabe (id, kompetenz, jahrgang, niveau, typ, inhalt, loesung, eigenentwicklung_bestaetigt_von) values
  ('a0000000-0000-0000-0000-000000000005', 'M-ZO-99', 3, 1, 'zuordnen', '{"frage":"Ordne zu.","links":["3 + 4","2 + 6"],"rechts":["8","7"]}', '{"wert":{"3 + 4":"7","2 + 6":"8"}}', '00000000-0000-0000-0000-00000000000c'),
  ('a0000000-0000-0000-0000-000000000006', 'M-ZO-99', 3, 1, 'legen', '{"frage":"Lege das Wort Sonne.","bausteine":["ne","Son"]}', '{"wert":"Sonne"}', '00000000-0000-0000-0000-00000000000c');
insert into aufgabenset (id, titel, jahrgang, bereich) values ('5e700000-0000-0000-0000-000000000002', 'Typen Test (fiktiv)', 3, 'Mathematik');
insert into aufgabenset_aufgabe (set_id, aufgabe, pos) values
  ('5e700000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 1),
  ('5e700000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000006', 2);
create temp table s2 (id uuid, code text); grant all on s2 to authenticated, anon;
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
insert into s2 select id, code from sitzung_starten('3a', '2026/27', '5e700000-0000-0000-0000-000000000002', (select array_agg(kennung) from k3a2), 30);
set role anon; select set_config('test.uid', '', false);
create temp table r4 as select antworten_senden((select code from s2), jsonb_build_array(
  jsonb_build_object('id', 'c0000000-0000-0000-0000-000000000001', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000005', 'antwort', '{"wert":{"2 + 6":"8","3 + 4":"7"}}'::jsonb),
  jsonb_build_object('id', 'c0000000-0000-0000-0000-000000000002', 'kind', (select min(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000006', 'antwort', '{"wert":"Sonne"}'::jsonb),
  jsonb_build_object('id', 'c0000000-0000-0000-0000-000000000003', 'kind', (select max(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000005', 'antwort', '{"wert":{"2 + 6":"7","3 + 4":"8"}}'::jsonb),
  jsonb_build_object('id', 'c0000000-0000-0000-0000-000000000004', 'kind', (select max(kennung) from k3a2), 'aufgabe', 'a0000000-0000-0000-0000-000000000006', 'antwort', '{"wert":"neSon"}'::jsonb))) as j;
create temp table o2 as select sitzung_oeffnen((select code from s2)) as j;
reset role;
select case when (select j from r4) = '{"neu":4,"schon_da":0,"abgelehnt":0}'::jsonb
  and (select array_agg(korrekt order by id)::text from antwort where id::text like 'c0000000%') = '{t,t,f,f}'
  and (select j from o2)::text !~ 'loesung' and (select j from o2)::text ~ 'bausteine'
  then 'OK KA15 Zuordnen und Legen: richtig unabhängig von der Reihenfolge der Paare, falsch erkannt, keine Lösung auf dem iPad'
  else 'FEHLER KA15 ' || (select j from r4)::text end;
