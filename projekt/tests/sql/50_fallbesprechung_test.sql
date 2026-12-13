-- Migration 0004 (Fallbesprechung, Stufe 3). Läuft in der Datenbank "re" nach 40_rechte_test.sql und 0004.
-- Erwartung: alle Zeilen "OK". Nur fiktive Daten.
\set ON_ERROR_STOP on
create temp table k3a as select distinct e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3a' and t.schuljahr = '2026/27';
create temp table k3b as select e.kennung from ergebnis e join test t on t.id = e.test_id where t.klasse = '3b' and t.schuljahr = '2026/27' limit 1;
grant select on k3a, k3b to authenticated;
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);   -- Lehrkraft 3a

-- FB1 Stufe 3 ohne Fallbesprechung wird abgelehnt
do $$ begin
  insert into foerderstufe (kind, bereich, vorgeschlagen, bestaetigt, regelversion, bestaetigt_von, bestaetigt_am)
    select kennung, 'Lesen', 2, 3, '2026-12-13.1', '00000000-0000-0000-0000-00000000000a', now() from k3a limit 1;
  raise notice 'FEHLER FB1';
exception when raise_exception then raise notice 'OK FB1 Stufe 3 ohne Fallbesprechung abgelehnt';
end $$;

-- FB2 Namen mit Anrede, nur eine Rolle, Datum in der Zukunft: abgelehnt
do $$ declare n int := 0; begin
  begin insert into fallbesprechung (kind, datum, beteiligte, beschluss, bereiche)
    select kennung, current_date, '{klassenleitung,schulleitung}', 'Gespräch mit Frau Muster vereinbart (fiktiv)', '{Lesen}' from k3a limit 1;
  exception when check_violation then n := n + 1; end;
  begin insert into fallbesprechung (kind, datum, beteiligte, beschluss, bereiche)
    select kennung, current_date, '{klassenleitung}', 'Intensive Förderung Lesen (fiktiv)', '{Lesen}' from k3a limit 1;
  exception when check_violation then n := n + 1; end;
  begin insert into fallbesprechung (kind, datum, beteiligte, beschluss, bereiche)
    select kennung, current_date + 1, '{klassenleitung,schulleitung}', 'Intensive Förderung Lesen (fiktiv)', '{Lesen}' from k3a limit 1;
  exception when raise_exception then n := n + 1; end;
  if n = 3 then raise notice 'OK FB2 Anrede mit Name, eine Rolle und Datum in der Zukunft abgelehnt'; else raise notice 'FEHLER FB2 %', n; end if;
end $$;

-- FB3 gültige Fallbesprechung; Ersteller wird gesetzt, auch wenn ein anderer angegeben ist
insert into fallbesprechung (kind, datum, beteiligte, beschluss, naechster_termin, bereiche, erstellt_von)
  select kennung, current_date - 3, '{klassenleitung,fachlehrkraft,schulleitung}', 'Intensive Förderung im Lesen, Elterngespräch (fiktiv)',
         current_date + 28, '{Lesen}', '00000000-0000-0000-0000-00000000000c' from k3a limit 1;
select case when (select count(*) from fallbesprechung where erstellt_von = '00000000-0000-0000-0000-00000000000a') = 1
  then 'OK FB3 Lehrkraft dokumentiert Fallbesprechung mit Rollen' else 'FEHLER FB3' end;

-- FB4 Stufe 3 im besprochenen Bereich möglich, im anderen Bereich nicht
insert into foerderstufe (kind, bereich, vorgeschlagen, bestaetigt, regelversion, bestaetigt_von, bestaetigt_am)
  select kennung, 'Lesen', 2, 3, '2026-12-13.1', '00000000-0000-0000-0000-00000000000a', now() from k3a limit 1;
do $$ begin
  insert into foerderstufe (kind, bereich, vorgeschlagen, bestaetigt, regelversion, bestaetigt_von, bestaetigt_am)
    select kennung, 'Mathematik', 2, 3, '2026-12-13.1', '00000000-0000-0000-0000-00000000000a', now() from k3a limit 1;
  raise notice 'FEHLER FB4';
exception when raise_exception then raise notice 'OK FB4 Stufe 3 nur im besprochenen Bereich (Lesen ja, Mathematik nein)';
end $$;

-- FB5 Fallbesprechung älter als 90 Tage reicht nicht
do $$ begin
  insert into fallbesprechung (kind, datum, beteiligte, beschluss, bereiche)
    select kennung, current_date - 120, '{klassenleitung,schulleitung}', 'Intensive Förderung Mathematik (fiktiv)', '{Mathematik}' from k3a limit 1;
  insert into foerderstufe (kind, bereich, vorgeschlagen, bestaetigt, regelversion, bestaetigt_von, bestaetigt_am)
    select kennung, 'Mathematik', 2, 3, '2026-12-13.1', '00000000-0000-0000-0000-00000000000a', now() from k3a limit 1;
  raise notice 'FEHLER FB5';
exception when raise_exception then raise notice 'OK FB5 Fallbesprechung älter als 90 Tage reicht für Stufe 3 nicht';
end $$;

-- FB6 fremdes Kind (3b): keine Fallbesprechung
do $$ begin
  insert into fallbesprechung (kind, datum, beteiligte, beschluss, bereiche)
    select kennung, current_date, '{klassenleitung,schulleitung}', 'Intensive Förderung Lesen (fiktiv)', '{Lesen}' from k3b;
  raise notice 'FEHLER FB6';
exception when insufficient_privilege then raise notice 'OK FB6 Fallbesprechung für Kind einer fremden Klasse abgelehnt';
end $$;

-- FB7 anonym: kein Zugriff
reset role; set role anon;
do $$ begin
  perform count(*) from public.fallbesprechung;
  raise notice 'FEHLER FB7';
exception when insufficient_privilege then raise notice 'OK FB7 ohne Anmeldung kein Zugriff auf Fallbesprechungen';
end $$;
reset role;
