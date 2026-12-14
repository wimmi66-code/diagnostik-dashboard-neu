-- Migration 0006 (S12): Schuljahreswechsel (B-31, LH-D3) und Löschung nach Frist mit Protokoll (B-30, LH-D4, LH-D5).
-- Voraussetzung: 0002 bis 0005. Additiv, Rückbau über 0006_rueckbau.sql. Als Ganzes im SQL Editor ausführen.
-- Bisher galt als Klasse eines Kindes die Klasse seines letzten Tests. Am Schuljahresbeginn gibt es noch keinen Test,
-- die neue Klassenleitung sähe ihre Kinder nicht. Die Schulleitung legt deshalb beim Wechsel die Klasse im neuen
-- Schuljahr fest. Das System entscheidet nichts über den Bildungsgang: Es rückt alle Kinder um einen Jahrgang auf,
-- Ausnahmen legt die Schulleitung von Hand fest (A-35). Lokal geprüft mit tests/sql/run.sh (SJ0–SJ9).

begin;

-- 1 Klasse je Kind und Schuljahr, von der Schulleitung festgelegt ----------------------------------------------
create table public.klassenzuordnung (
  kind        text not null references public.kind(kennung) on delete cascade,
  schuljahr   text not null references public.schuljahr(id),
  klasse      text not null check (klasse ~ '^[1-4][a-z0-9]{0,4}$'),
  quelle      text not null default 'manuell' check (quelle in ('wechsel', 'manuell')),
  gesetzt_von uuid default auth.uid() references public.profile(id),
  gesetzt_am  timestamptz not null default now(),
  primary key (kind, schuljahr)
);

create or replace function public.klassenzuordnung_vor_anlage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.schuljahr_sichern(new.schuljahr);
  new.klasse := lower(btrim(new.klasse));
  return new;
end $$;
create trigger klassenzuordnung_vor_anlage before insert or update on public.klassenzuordnung
  for each row execute function public.klassenzuordnung_vor_anlage();

-- Aktuelle Klasse: jüngstes Schuljahr; innerhalb des Schuljahrs der jüngste Eintrag aus Test oder Festlegung.
-- Signatur wie in 0002, Rechte bleiben (nur intern).
create or replace function public.aktuelle_klasse(k text, out schuljahr text, out klasse text)
language sql stable security definer set search_path = public as $$
  select x.schuljahr, x.klasse from (
    select t.schuljahr, lower(t.klasse) as klasse, coalesce(t.testdatum::timestamptz, t.importiert_am) as zp, t.id as nr
      from public.ergebnis e join public.test t on t.id = e.test_id where e.kennung = k
    union all
    select z.schuljahr, z.klasse, z.gesetzt_am, 0 from public.klassenzuordnung z where z.kind = k
  ) x order by x.schuljahr desc, x.zp desc nulls last, x.nr desc limit 1;
$$;

-- 2 Schuljahreswechsel: Probelauf (p_ausfuehren = false) oder Ausführung ------------------------------------------
create or replace function public.schuljahreswechsel(p_von text, p_nach text, p_ausnahmen text[] default '{}', p_ausfuehren boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; v_j int; n_auf int := 0; n_ab int := 0; n_aus int := 0; n_unklar int := 0; n_da int := 0; v_ende date; v_neu text; beispiele jsonb := '[]';
begin
  if not public.ist_leitung() then raise exception 'Nur die Schulleitung führt den Schuljahreswechsel aus.' using errcode = '42501'; end if;
  if p_von !~ '^[0-9]{4}/[0-9]{2}$' or p_nach <> (left(p_von, 4)::int + 1)::text || '/' || right((left(p_von, 4)::int + 2)::text, 2) then
    raise exception 'Schuljahr % folgt nicht auf %.', p_nach, p_von;
  end if;
  perform public.schuljahr_sichern(p_von); perform public.schuljahr_sichern(p_nach);
  select ende into v_ende from public.schuljahr where id = p_von;
  -- Ausgangsjahr ist das Schuljahr von heute minus 3 Monaten: bis 31.10. das gerade beendete, danach das laufende.
  -- Verhindert, dass Kinder kurz nach einem Wechsel ein zweites Mal aufrücken.
  v_j := extract(year from current_date - interval '3 months')::int - case when extract(month from current_date - interval '3 months') < 8 then 1 else 0 end;
  if p_von <> v_j || '/' || right((v_j + 1)::text, 2) then
    raise exception 'Der Wechsel geht derzeit nur aus dem Schuljahr %/%, nicht aus %.', v_j, right((v_j + 1)::text, 2), p_von;
  end if;
  for r in select kd.kennung, a.klasse from public.kind kd cross join lateral public.aktuelle_klasse(kd.kennung) a
            where a.schuljahr = p_von and kd.abgang is null order by kd.kennung loop
    if r.kennung = any (coalesce(p_ausnahmen, '{}')) then n_aus := n_aus + 1;
    elsif r.klasse ~ '^4' then
      n_ab := n_ab + 1;
      if p_ausfuehren then update public.kind set abgang = v_ende where kennung = r.kennung and abgang is null; end if;
    elsif r.klasse ~ '^[1-3][a-z0-9]{0,4}$' then
      v_neu := (left(r.klasse, 1)::int + 1)::text || substr(r.klasse, 2);
      if exists (select 1 from public.klassenzuordnung z where z.kind = r.kennung and z.schuljahr = p_nach) then n_da := n_da + 1;
      else
        n_auf := n_auf + 1;
        if jsonb_array_length(beispiele) < 16 and not beispiele @> jsonb_build_array(r.klasse || ' → ' || v_neu) then
          beispiele := beispiele || jsonb_build_array(r.klasse || ' → ' || v_neu);
        end if;
        if p_ausfuehren then
          insert into public.klassenzuordnung (kind, schuljahr, klasse, quelle) values (r.kennung, p_nach, v_neu, 'wechsel');
        end if;
      end if;
    else n_unklar := n_unklar + 1;
    end if;
  end loop;
  if p_ausfuehren then
    insert into public.protokoll (benutzer, ereignis, objekt)
    values (auth.uid(), 'schuljahreswechsel', format('%s → %s: aufgerückt %s, Abgang zum %s %s, Ausnahmen %s, unklar %s', p_von, p_nach, n_auf, v_ende, n_ab, n_aus, n_unklar));
  end if;
  return jsonb_build_object('von', p_von, 'nach', p_nach, 'aufruecken', n_auf, 'abgang', n_ab, 'abgang_datum', v_ende,
    'ausnahmen', n_aus, 'unklar', n_unklar, 'schon_da', n_da, 'klassen', beispiele, 'ausgefuehrt', p_ausfuehren);
end $$;

-- 3 Löschung (LH-D4, A-14): Daten eines Kindes nach Ende des Schuljahrs, das auf den Abgang folgt.
-- Grenze = Ende des letzten abgeschlossenen Schuljahrs minus 1 Jahr; fällig ist jeder Abgang bis einschließlich Grenze.
-- (0002 löschte schon nach Ende des Abgangsjahrs, also bis zu einem Jahr zu früh.) Dazu Sitzungen ohne Antworten nach 30 Tagen.
create or replace function public.loesch_grenze() returns date
language sql stable security definer set search_path = public as $$
  select (max(s.ende) - interval '1 year')::date from public.schuljahr s where s.ende < current_date;
$$;
revoke execute on function public.loesch_grenze() from public, anon, authenticated;

create or replace function public.loeschen_faellig() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; n_s integer; g date := public.loesch_grenze();
begin
  with del as (delete from public.kind k where k.abgang is not null and g is not null and k.abgang <= g returning 1)
  select count(*) into n from del;
  with del as (delete from public.sitzung s where s.gestartet_am < now() - interval '30 days'
                 and not exists (select 1 from public.antwort a where a.sitzung = s.id) returning 1)
  select count(*) into n_s from del;
  insert into public.protokoll (benutzer, ereignis, objekt)
  values (auth.uid(), 'loeschung', format('gelöscht: Kinder mit Abgang bis %s %s, leere Sitzungen %s', coalesce(g::text, '–'), n, n_s));
  delete from public.protokoll where zeit < now() - interval '1 year';
  return n;
end $$;
revoke execute on function public.loeschen_faellig() from public, anon, authenticated;

-- Für die Schulleitung: was ist fällig, und Löschlauf von Hand (falls kein pg_cron, I-17)
create or replace function public.loeschen_vorschau() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g date := public.loesch_grenze();
begin
  if not public.ist_leitung() then raise exception 'Nur die Schulleitung.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'grenze', g,
    'faellig', (select count(*) from public.kind k where k.abgang is not null and g is not null and k.abgang <= g),
    'mit_abgang', (select count(*) from public.kind k where k.abgang is not null),
    'naechster_stichtag', (select min(s.ende) + 1 from public.schuljahr s where s.ende >= current_date),
    'leere_sitzungen', (select count(*) from public.sitzung s where s.gestartet_am < now() - interval '30 days'
                          and not exists (select 1 from public.antwort a where a.sitzung = s.id)),
    'letzter_lauf', (select max(zeit) from public.protokoll where ereignis = 'loeschung'));
end $$;
create or replace function public.loeschen_jetzt() returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not public.ist_leitung() then raise exception 'Nur die Schulleitung.' using errcode = '42501'; end if;
  return public.loeschen_faellig();
end $$;

-- 4 Rechte ---------------------------------------------------------------------------------------------------------
alter table public.klassenzuordnung enable row level security;
create policy kz_lesen on public.klassenzuordnung for select using (public.ist_leitung() or (public.hat_kind(kind) and not public.ist_fachkonferenz()));
create policy kz_pflegen on public.klassenzuordnung for all using (public.ist_leitung()) with check (public.ist_leitung());
grant select on public.klassenzuordnung to authenticated;
grant insert, update, delete on public.klassenzuordnung to authenticated;
revoke all on public.klassenzuordnung from anon;
revoke execute on function public.schuljahreswechsel(text, text, text[], boolean), public.loeschen_vorschau(), public.loeschen_jetzt()
  from public, anon, authenticated;
grant execute on function public.schuljahreswechsel(text, text, text[], boolean), public.loeschen_vorschau(), public.loeschen_jetzt() to authenticated;

commit;

notify pgrst, 'reload schema';

-- Kontrolle: alle Werte müssen true sein
select to_regclass('public.klassenzuordnung') is not null                                             as tabelle,
       has_function_privilege('authenticated', 'public.schuljahreswechsel(text, text, text[], boolean)', 'execute') as wechsel,
       has_function_privilege('authenticated', 'public.loeschen_jetzt()', 'execute')                    as loeschen_app,
       not has_function_privilege('authenticated', 'public.loeschen_faellig()', 'execute')              as loeschen_intern,
       not has_function_privilege('anon', 'public.schuljahreswechsel(text, text, text[], boolean)', 'execute') as anon_gesperrt;
