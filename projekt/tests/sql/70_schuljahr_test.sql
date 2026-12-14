-- Migration 0006 (Schuljahreswechsel, Löschung). Läuft in der Datenbank "re" nach 0005 und 0006. Erwartung: alle Zeilen "OK".
-- Leitung ...0c, Lehrkraft 3a ...0a (2026/27). Nur fiktive Daten.
\set ON_ERROR_STOP on
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000e', 'e@example.invalid') on conflict do nothing;
insert into zuordnung (user_id, klasse, schuljahr) values ('00000000-0000-0000-0000-00000000000e', '4a', '2027/28');
create temp table erwartet as
  select count(*) filter (where a.klasse ~ '^[1-3]') as auf, count(*) filter (where a.klasse ~ '^4') as ab
  from kind kd cross join lateral aktuelle_klasse(kd.kennung) a where a.schuljahr = '2026/27' and kd.abgang is null;
create temp table k3a1 as select kd.kennung from kind kd cross join lateral aktuelle_klasse(kd.kennung) a
  where a.schuljahr = '2026/27' and a.klasse = '3a' and kd.abgang is null order by 1 limit 2;   -- erste: rückt auf, zweite: Ausnahme
create temp table w (n int, j jsonb);
grant select on erwartet, k3a1 to authenticated, anon; grant all on w to authenticated, anon;

-- SJ1 Lehrkraft darf den Wechsel nicht ausführen, auch nicht als Probelauf
set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin perform schuljahreswechsel('2026/27', '2027/28'); raise notice 'FEHLER SJ1';
exception when insufficient_privilege then raise notice 'OK SJ1 Lehrkraft: Schuljahreswechsel gesperrt'; end $$;

-- SJ2 Probelauf ändert nichts; SJ3 falsche Schuljahrfolge
select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into w select 2, schuljahreswechsel('2026/27', '2027/28', array[(select max(kennung) from k3a1)], false);
do $$ begin perform schuljahreswechsel('2026/27', '2028/29'); raise notice 'FEHLER SJ3';
exception when raise_exception then raise notice 'OK SJ3 Schuljahr muss direkt folgen'; end $$;
do $$ begin perform schuljahreswechsel('2027/28', '2028/29'); raise notice 'FEHLER SJ3b';
exception when raise_exception then raise notice 'OK SJ3b Wechsel nur aus dem festgelegten Schuljahr (kein zweites Aufrücken)'; end $$;
reset role;
select case when (select (j->>'aufruecken')::int from w where n = 2) = (select auf from erwartet) - 1
  and (select (j->>'abgang')::int from w where n = 2) = (select ab from erwartet) and (select (j->>'ausnahmen')::int from w where n = 2) = 1
  and (select count(*) from klassenzuordnung) = 0 and not exists (select 1 from kind where abgang = '2027-07-31')
  then 'OK SJ2 Probelauf: ' || (select j->>'aufruecken' from w where n = 2) || ' rücken auf, ' || (select j->>'abgang' from w where n = 2) || ' mit Abgang, nichts geändert'
  else 'FEHLER SJ2 ' || (select j::text from w where n = 2) end;

-- SJ4 Ausführen; SJ5 zweiter Lauf ändert nichts
set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into w select 4, schuljahreswechsel('2026/27', '2027/28', array[(select max(kennung) from k3a1)], true);
insert into w select 5, schuljahreswechsel('2026/27', '2027/28', array[(select max(kennung) from k3a1)], true);
reset role;
select case when (select count(*) from klassenzuordnung where schuljahr = '2027/28' and quelle = 'wechsel') = (select auf from erwartet) - 1
  and (select klasse from klassenzuordnung where kind = (select min(kennung) from k3a1)) = '4a'
  and not exists (select 1 from klassenzuordnung where kind = (select max(kennung) from k3a1))
  and (select count(*) from kind where abgang = '2027-07-31') = (select ab from erwartet)
  and exists (select 1 from protokoll where ereignis = 'schuljahreswechsel')
  then 'OK SJ4 Wechsel: Kinder rücken auf (3a → 4a), Klasse 4 erhält Abgang 31.07.2027, Ausnahme bleibt, Protokoll' else 'FEHLER SJ4 ' || (select j::text from w where n = 4) end;
select case when (select (j->>'aufruecken')::int from w where n = 5) = 0 and (select (j->>'abgang')::int from w where n = 5) = 0
  and (select count(*) from klassenzuordnung) = (select auf from erwartet) - 1
  then 'OK SJ5 zweiter Lauf ändert nichts' else 'FEHLER SJ5 ' || (select j::text from w where n = 5) end;

-- SJ6 Neue Klassenleitung 4a (2027/28) sieht das aufgerückte Kind und kann eine Sitzung starten, die alte (3a 2026/27) nicht mehr
set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000e', false);
insert into w select 6, (hat_kind((select min(kennung) from k3a1)))::int::text::jsonb;
insert into w select 61, to_jsonb((select count(*) from sitzung_starten('4a', '2027/28', '5e700000-0000-0000-0000-000000000001', array[(select min(kennung) from k3a1)], 30)));
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
insert into w select 62, (hat_kind((select min(kennung) from k3a1)))::int::text::jsonb;
reset role;
select case when (select j from w where n = 6) = '1' and (select j from w where n = 61) = '1' and (select j from w where n = 62) = '0'
  then 'OK SJ6 neue Klassenleitung sieht das Kind und startet eine Sitzung, die frühere Klasse nicht mehr (A-28)' else 'FEHLER SJ6' end;

-- SJ7 Ausnahme von Hand: Schulleitung legt Klasse fest, Lehrkraft darf es nicht
set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into klassenzuordnung (kind, schuljahr, klasse) values ((select max(kennung) from k3a1), '2027/28', ' 3A ');
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin
  insert into klassenzuordnung (kind, schuljahr, klasse) values ((select min(kennung) from k3a1), '2028/29', '1a'); raise notice 'FEHLER SJ7';
exception when insufficient_privilege then null; end $$;
reset role;
select case when (select klasse from klassenzuordnung where kind = (select max(kennung) from k3a1)) = '3a'
  and not exists (select 1 from klassenzuordnung where schuljahr = '2028/29')
  then 'OK SJ7 Ausnahme setzt nur die Schulleitung (Eingabe „ 3A “ gespeichert als 3a), Lehrkraft gesperrt' else 'FEHLER SJ7' end;

-- SJ8 Löschung (A-14): fällig erst nach Ende des Schuljahrs, das auf den Abgang folgt. Heute (2026/27 läuft):
-- Abgang 31.07.2025 fällig, Abgang 30.07.2026 und 31.07.2027 noch nicht; leere alte Sitzung weg
create temp table weg as select kennung from kind where abgang is null and kennung not in (select kennung from k3a1) order by kennung limit 1;
create temp table bleibt as select kennung from kind where abgang is null and kennung not in (select kennung from k3a1) order by kennung offset 1 limit 1;
grant select on weg, bleibt to authenticated;
update kind set abgang = '2025-07-31' where kennung = (select kennung from weg);
update kind set abgang = '2026-07-30' where kennung = (select kennung from bleibt);
insert into sitzung (code, klasse, schuljahr, aufgabenset, kinder, gestartet_von, gestartet_am, gueltig_bis)
  values ('ALTALT', '3a', '2026/27', '5e700000-0000-0000-0000-000000000001', array[(select min(kennung) from k3a1)], '00000000-0000-0000-0000-00000000000c',
          now() - interval '40 days', now() - interval '40 days' + interval '30 minutes');
set role authenticated; select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into w select 8, loeschen_vorschau();
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
do $$ begin perform loeschen_jetzt(); raise notice 'FEHLER SJ8 Lehrkraft';
exception when insufficient_privilege then null; end $$;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000c', false);
insert into w select 81, to_jsonb(loeschen_jetzt());
reset role;
select case when (select (j->>'faellig')::int from w where n = 8) = 1 and (select j->>'grenze' from w where n = 8) = '2025-07-31' and (select j->>'naechster_stichtag' from w where n = 8) = '2027-08-01'
  and (select (j->>'leere_sitzungen')::int from w where n = 8) = 1 and (select j from w where n = 81) = '1'
  and not exists (select 1 from kind where kennung = (select kennung from weg)) and not exists (select 1 from ergebnis where kennung = (select kennung from weg))
  and (select count(*) from kind where abgang = '2027-07-31') = (select ab from erwartet) and exists (select 1 from kind where kennung = (select kennung from bleibt))
  and not exists (select 1 from sitzung where code = 'ALTALT') and exists (select 1 from sitzung where code <> 'ALTALT')
  and exists (select 1 from protokoll where ereignis = 'loeschung' and objekt = 'gelöscht: Kinder mit Abgang bis 2025-07-31 1, leere Sitzungen 1')
  then 'OK SJ8 Löschlauf: Abgang 31.07.2025 gelöscht (mit Ergebnissen), Abgang 30.07.2026 und 31.07.2027 bleiben, 1 leere Sitzung gelöscht, Protokoll; Lehrkraft gesperrt'
  else 'FEHLER SJ8 ' || (select j::text from w where n = 8) end;

-- SJ9 iPad (anon) kommt an nichts davon heran
set role anon; select set_config('test.uid', '', false);
do $$ declare n int := 0; begin
  begin perform loeschen_vorschau(); exception when insufficient_privilege then n := n + 1; end;
  begin perform schuljahreswechsel('2026/27', '2027/28'); exception when insufficient_privilege then n := n + 1; end;
  begin perform count(*) from klassenzuordnung; exception when insufficient_privilege then n := n + 1; end;
  if n = 3 then raise notice 'OK SJ9 ohne Konto: kein Zugriff auf Wechsel, Löschung, Klassenzuordnung'; else raise notice 'FEHLER SJ9 %', n; end if;
end $$;
reset role;
