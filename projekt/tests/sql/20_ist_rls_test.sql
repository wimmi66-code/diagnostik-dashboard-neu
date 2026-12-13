-- Ist-Schema des Bestands (supabase/schema.sql): Verhalten der Rechte bei Import und Ersetzen (B-02).
-- Nur erfundene Kennungen und Adressen.
alter table auth.users add column if not exists email text;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'leitung@example.invalid'), ('00000000-0000-0000-0000-00000000000b', 'lk@example.invalid');
update public.profile set rolle = 'leitung' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.zuordnung (user_id, klasse, schuljahr) values ('00000000-0000-0000-0000-00000000000b', '2a', '2026/27');
grant usage on schema public to authenticated;
grant all on all tables in schema public to authenticated;

set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-00000000000b', false);

-- I1: Lehrkraft legt Test in eigener Klasse an
insert into public.test (verfahren, fach, klasse, stufe, schuljahr, testdatum, datei)
  values ('SLS', 'Deutsch', '2a', 2, '2026/27', '2026-10-01', 'TESTDATEN_I1');
insert into public.ergebnis (test_id, kennung, skala, tw) select id, 'demo01', 'LQ', 45 from public.test where datei = 'TESTDATEN_I1';
do $$ begin
  if (select count(*) from public.ergebnis) = 1 then raise notice 'I1 OK Lehrkraft importiert in eigene Klasse';
  else raise notice 'I1 FEHLER'; end if; end $$;

-- I2: fremde Klasse wird abgewiesen
do $$ begin
  begin
    insert into public.test (verfahren, fach, klasse, stufe, schuljahr) values ('SLS', 'Deutsch', '2b', 2, '2026/27');
    raise notice 'I2 FEHLER fremde Klasse angelegt';
  exception when insufficient_privilege then raise notice 'I2 OK fremde Klasse abgewiesen'; end;
end $$;

-- I3: Lehrkraft löscht eigenen Test -> 0 Zeilen, kein Fehler (Befund D-01)
create temp table i3 as with d as (delete from public.test where datei = 'TESTDATEN_I1' returning 1) select count(*) n from d;
do $$ begin
  if (select n from i3) = 0 then raise notice 'I3 OK Befund bestätigt: Löschen durch Lehrkraft wirkt nicht und meldet keinen Fehler';
  else raise notice 'I3 FEHLER Annahme widerlegt'; end if; end $$;

-- I4: Ersetzen = Löschen + Neuanlage scheitert an unique (Befund D-01)
do $$ begin
  begin
    insert into public.test (verfahren, fach, klasse, stufe, schuljahr, testdatum, datei)
      values ('SLS', 'Deutsch', '2a', 2, '2026/27', '2026-10-01', 'TESTDATEN_I4');
    raise notice 'I4 FEHLER Duplikat angelegt';
  exception when unique_violation then raise notice 'I4 OK Befund bestätigt: Ersetzen durch Lehrkraft endet mit Eindeutigkeitsfehler'; end;
end $$;

-- I5: Ergebnisse sind für niemanden änderbar (keine update-Policy)
create temp table i5 as with u as (update public.ergebnis set tw = 50 returning 1) select count(*) n from u;
do $$ begin
  if (select n from i5) = 0 then raise notice 'I5 OK Ergebnisse nicht änderbar (nur Löschen und Neuimport)';
  else raise notice 'I5 FEHLER'; end if; end $$;

-- I6: Leitung darf löschen, Ergebnisse folgen per cascade
select set_config('test.uid', '00000000-0000-0000-0000-00000000000a', false);
delete from public.test where datei = 'TESTDATEN_I1';
do $$ begin
  if (select count(*) from public.ergebnis) = 0 then raise notice 'I6 OK Leitung löscht, Ergebnisse folgen';
  else raise notice 'I6 FEHLER'; end if; end $$;
reset role;
