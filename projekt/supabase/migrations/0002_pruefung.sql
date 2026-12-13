-- Nach dem Einspielen von 0002_additiv.sql im SQL Editor ausführen. Erwartung: jede Zeile „OK“.
-- Liest nur, ändert nichts.
select case when (select count(*) from public.kind) = (select count(distinct kennung) from public.ergebnis)
  then 'OK  Kinder: ' || (select count(*) from public.kind) else 'FEHLER Kinder' end as pruefung
union all
select case when (select count(*) from public.test where messzeitpunkt is null and testdatum is not null) = 0
  then 'OK  Messzeitpunkte: ' || (select count(*) from public.messzeitpunkt) || ', Tests ohne Datum: ' || (select count(*) from public.test where testdatum is null)
  else 'FEHLER Tests ohne Messzeitpunkt' end
union all
select case when not exists (select 1 from public.ergebnis e join public.test t on t.id = e.test_id
  left join public.skala_bereich s on s.verfahren = t.verfahren and s.skala = e.skala where s.bereich is null)
  then 'OK  alle Skalen einem Bereich zugeordnet'
  else 'WARNUNG Skalen ohne Bereich: ' || (select string_agg(distinct t.verfahren || ' ' || e.skala, ', ') from public.ergebnis e join public.test t on t.id = e.test_id
    left join public.skala_bereich s on s.verfahren = t.verfahren and s.skala = e.skala where s.bereich is null) end
union all
select case when (select count(*) from pg_tables where schemaname = 'public' and rowsecurity = false) = 0
  then 'OK  Row Level Security auf allen Tabellen' else 'FEHLER Tabellen ohne RLS: ' ||
  (select string_agg(tablename, ', ') from pg_tables where schemaname = 'public' and rowsecurity = false) end
union all
select case when not has_function_privilege('authenticated', 'public.loeschen_faellig()', 'execute')
  and not has_function_privilege('authenticated', 'public.aktuelle_klasse(text)', 'execute')
  then 'OK  interne Funktionen für die App gesperrt' else 'FEHLER Funktionsrechte' end
union all
select case when not has_table_privilege('anon', 'public.befund_v', 'select')
  then 'OK  Befund-Sicht ohne Anmeldung gesperrt' else 'FEHLER Rechte befund_v' end;
