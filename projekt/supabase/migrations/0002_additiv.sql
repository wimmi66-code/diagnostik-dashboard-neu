-- dfg-nrw Migration 0002 (B-05, B-07, ADR-004): additiv auf supabase/schema.sql des Bestands.
-- Bestandstabellen profile, zuordnung, test, ergebnis, spiegel_notiz bleiben Quelle; ihre Policies bleiben unverändert.
-- Ausführung erst nach Freigabe (Projektverantwortlicher) im privaten Supabase-Projekt, das nur Demodaten enthält (A-22).
-- Lokal geprüft mit projekt/tests/sql/run.sh (Bestand + Demodaten + 0002 + 30_migration_test.sql).
-- Kurzaufgaben (aufgabe, sitzung, antwort) folgen in 0003 (S9).

begin;

-- 0 Vorprüfung: Kennungen müssen dem Format entsprechen, sonst Abbruch ohne Änderung -----------------
do $$
declare n integer;
begin
  select count(distinct kennung) into n from public.ergebnis where kennung !~ '^[A-Za-z0-9_-]{1,32}$';
  if n > 0 then raise exception 'Migration abgebrochen: % Kennungen mit unzulässigem Format (erlaubt: A-Z, a-z, 0-9, _ und -, höchstens 32 Zeichen)', n; end if;
end $$;

-- 1 Rollen: Fachkonferenz ergänzen (LH-D1, Pflichtenheft 4.7) ------------------------------------------
alter table public.profile drop constraint if exists profile_rolle_check;
alter table public.profile add constraint profile_rolle_check check (rolle in ('leitung', 'lehrkraft', 'fachkonferenz'));

create or replace function public.ist_fachkonferenz() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profile where id = auth.uid() and rolle = 'fachkonferenz');
$$;

create or replace function public.angemeldet() returns boolean language sql stable as $$ select auth.uid() is not null $$;

-- 2 Schuljahr und Messzeitpunkt (B-07, LH-A2) -------------------------------------------------------------
create table public.schuljahr (
  id     text primary key check (id ~ '^[0-9]{4}/[0-9]{2}$'),   -- '2026/27'
  beginn date not null,
  ende   date not null
);

-- [ANNAHME A-27] Schuljahr 01.08. bis 31.07.
create or replace function public.schuljahr_sichern(p text) returns text
language plpgsql security definer set search_path = public as $$
begin
  insert into public.schuljahr (id, beginn, ende)
  values (p, make_date(left(p, 4)::int, 8, 1), make_date(left(p, 4)::int + 1, 7, 31))
  on conflict (id) do nothing;
  return p;
end $$;

-- wie js/spiegel.js halbjahrVon: August bis Januar = 1. Halbjahr
create or replace function public.halbjahr_von(d date) returns smallint language sql immutable as $$
  select case when extract(month from d) >= 8 or extract(month from d) = 1 then 1 else 2 end::smallint
$$;

create table public.messzeitpunkt (
  id          uuid primary key default gen_random_uuid(),
  schuljahr   text not null references public.schuljahr(id),
  halbjahr    smallint not null check (halbjahr in (1, 2)),
  verfahren   text not null,
  datum       date not null,
  bezeichnung text not null,
  unique (schuljahr, verfahren, datum)
);

create or replace function public.messzeitpunkt_fuer(p_schuljahr text, p_verfahren text, p_datum date) returns uuid
language plpgsql security definer set search_path = public as $$
declare m uuid;
begin
  if p_datum is null then return null; end if;   -- ohne Datum keine Zuordnung; Importvorschau (B-08) meldet das
  perform public.schuljahr_sichern(p_schuljahr);
  insert into public.messzeitpunkt (schuljahr, halbjahr, verfahren, datum, bezeichnung)
  values (p_schuljahr, public.halbjahr_von(p_datum), p_verfahren, p_datum,
          p_verfahren || ' ' || public.halbjahr_von(p_datum) || '. Hj. ' || to_char(p_datum, 'DD.MM.YYYY'))
  on conflict (schuljahr, verfahren, datum) do nothing;
  select id into m from public.messzeitpunkt where schuljahr = p_schuljahr and verfahren = p_verfahren and datum = p_datum;
  return m;
end $$;

alter table public.test add column messzeitpunkt uuid references public.messzeitpunkt(id);
update public.test set messzeitpunkt = public.messzeitpunkt_fuer(schuljahr, verfahren, testdatum);
create index test_mzp_idx on public.test (messzeitpunkt);

-- Neuer Import ohne Angabe: Messzeitpunkt aus Schuljahr, Verfahren und Testdatum. Die App muss nichts ändern.
create or replace function public.test_vor_anlage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.messzeitpunkt is null then
    new.messzeitpunkt := public.messzeitpunkt_fuer(new.schuljahr, new.verfahren, new.testdatum);
  end if;
  return new;
end $$;
create trigger test_vor_anlage before insert on public.test for each row execute function public.test_vor_anlage();

-- 3 Kind (D-03) -------------------------------------------------------------------------------------------
create table public.kind (
  kennung  text primary key check (kennung ~ '^[A-Za-z0-9_-]{1,32}$'),
  abgang   date,                                  -- Abgang von der Schule; Grundlage der Löschfrist (A-14)
  angelegt timestamptz not null default now()
);
insert into public.kind (kennung) select distinct kennung from public.ergebnis;

create or replace function public.ergebnis_vor_anlage() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.kind (kennung) values (new.kennung) on conflict (kennung) do nothing;
  return new;
end $$;
create trigger ergebnis_vor_anlage before insert on public.ergebnis for each row execute function public.ergebnis_vor_anlage();

-- Löschen eines Kindes löscht seine Ergebnisse (LH-D4)
alter table public.ergebnis add constraint ergebnis_kind_fk foreign key (kennung) references public.kind(kennung) on delete cascade;
create index ergebnis_kennung_idx on public.ergebnis (kennung);

-- Aktuelle Klasse = Klasse im jüngsten Schuljahr mit Daten, bei Wechsel im Jahr die des letzten Tests (LH-D3)
create or replace function public.aktuelle_klasse(k text, out schuljahr text, out klasse text)
language sql stable security definer set search_path = public as $$
  select t.schuljahr, lower(t.klasse) from public.ergebnis e join public.test t on t.id = e.test_id
  where e.kennung = k order by t.schuljahr desc, t.testdatum desc nulls last, t.id desc limit 1;
$$;

-- [ANNAHME A-28] Lehrkraft sieht den gesamten Verlauf der Kinder, die jetzt in ihrer Klasse sind (LH-B2),
-- aber keine Kinder, die früher in ihrer Klasse waren. Entscheidung E-03.
create or replace function public.hat_kind(k text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.ist_leitung() or exists (
    select 1 from public.aktuelle_klasse(k) a where a.klasse is not null and public.darf_klasse(a.klasse, a.schuljahr));
$$;

-- 4 Befund als Sicht (ADR-004) ----------------------------------------------------------------------------
create table public.skala_bereich (
  verfahren   text not null,
  skala       text not null,
  bereich     text not null check (bereich in ('Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik')),
  teilbereich text,
  hauptskala  boolean not null default false,
  primary key (verfahren, skala)
);
-- Quelle: projekt/kompetenzmodell/zuordnung.yaml v0.2 [ANNAHME A-26]
insert into public.skala_bereich values
  ('HSP', 'GT', 'Rechtschreibung', null, true), ('HSP', 'GP', 'Rechtschreibung', null, false),
  ('HSP', 'W', 'Rechtschreibung', null, false),
  ('HSP', 'A', 'Rechtschreibung', 'Strategie', false), ('HSP', 'O', 'Rechtschreibung', 'Strategie', false),
  ('HSP', 'M', 'Rechtschreibung', 'Strategie', false), ('HSP', 'O+M', 'Rechtschreibung', 'Strategie', false),
  ('HSP', 'WÜ', 'Rechtschreibung', 'Strategie', false), ('HSP', 'ÜOE', 'Rechtschreibung', 'Strategie', false),
  ('SLS', 'LQ', 'Lesen', null, true),
  ('STOLLE', 'LES', 'Lesen', null, true),
  ('LRP', 'OV', 'Mathematik', null, true), ('LRP', 'ZV', 'Mathematik', null, false),
  ('LRP', 'AD', 'Mathematik', null, false), ('LRP', 'SU', 'Mathematik', null, false),
  ('LRP', 'MU', 'Mathematik', null, false), ('LRP', 'DI', 'Mathematik', null, false);

-- Läuft mit den Rechten des Eigentümers; Sichtbarkeit regelt ausschließlich hat_kind (E-03).
create view public.befund_v as
select e.id as ergebnis_id, e.kennung, t.id as test_id, t.messzeitpunkt, t.schuljahr,
       public.halbjahr_von(t.testdatum) as halbjahr, t.testdatum as datum, t.verfahren, lower(t.klasse) as klasse,
       sb.bereich, e.skala, coalesce(sb.teilbereich, e.skala_name) as teilbereich, coalesce(sb.hauptskala, false) as hauptskala,
       w.wertart, w.wert, e.hinweis
from public.ergebnis e
join public.test t on t.id = e.test_id
left join public.skala_bereich sb on sb.verfahren = t.verfahren and sb.skala = e.skala
cross join lateral (values ('PR', e.pr), ('T', e.tw), ('LQ', case when t.verfahren = 'SLS' and e.skala = 'LQ' then e.rw end)) w(wertart, wert)
where w.wert is not null and public.hat_kind(e.kennung);

-- 5 Regeln, Kompetenzen, Maßnahmen -----------------------------------------------------------------------
create table public.regelversion (
  id              text primary key,               -- '2026-12-13.1'
  art             text not null check (art in ('risiko', 'foerderstufen', 'kriterien')),
  regeln          jsonb not null,
  gueltig_ab      date not null,
  freigegeben_von uuid references public.profile(id),
  freigegeben_am  timestamptz
);

create table public.kompetenz (
  id                  text primary key check (id ~ '^[DM]-[A-Z]{2,3}-[0-9]{2}$'),   -- 'D-LES-01'
  bereich             text not null check (bereich in ('Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik')),
  jahrgang_bis_ende   smallint check (jahrgang_bis_ende in (2, 4)),
  beschreibung        text not null,
  foerderziel_vorlage text not null,
  quelle              text not null
);

create table public.massnahme (
  id           text primary key,
  kompetenz    text not null references public.kompetenz(id),
  jahrgang     smallint[] not null,
  foerderstufe smallint[] not null default '{1,2,3}',
  beschreibung text not null,
  material     text,
  lizenz       text not null                       -- A-18
);

-- 6 Förderplan (LH-C, Pflichtenheft 4.5) ---------------------------------------------------------------
create table public.foerderplan (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null references public.kind(kennung) on delete cascade,
  version         smallint not null default 1,
  vorgaenger      uuid references public.foerderplan(id),
  status          text not null default 'entwurf'
                  check (status in ('entwurf', 'in_bearbeitung', 'freigegeben', 'ueberprueft', 'fortgeschrieben')),
  regelversion    text not null references public.regelversion(id),
  beginn          date not null,
  ueberpruefung   date not null,
  freigegeben_von uuid references public.profile(id),
  freigegeben_am  timestamptz,
  check (status in ('entwurf', 'in_bearbeitung') or (freigegeben_von is not null and freigegeben_am is not null))
);

create table public.foerderziel (
  id         uuid primary key default gen_random_uuid(),
  plan       uuid not null references public.foerderplan(id) on delete cascade,
  kompetenz  text references public.kompetenz(id),
  ziel       text not null,
  massnahmen jsonb not null default '[]',
  material   text,
  ergebnis   text check (ergebnis in ('erreicht', 'teilweise', 'nicht'))
);

-- Verweis auf das Bestandsergebnis. NO ACTION: ein Test, auf den ein Förderziel verweist, lässt sich nicht
-- löschen oder ersetzen; das Löschen des ganzen Kindes (Frist) räumt Plan und Ergebnisse gemeinsam ab.
create table public.foerderziel_befund (
  ziel     uuid references public.foerderziel(id) on delete cascade,
  ergebnis bigint references public.ergebnis(id),
  primary key (ziel, ergebnis)
);

-- Kind löschen: erst Förderpläne (samt Befundverweisen), dann laufen die Kaskaden auf Ergebnisse ohne Konflikt
create or replace function public.kind_vor_loeschung() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.foerderplan where kind = old.kennung;
  return old;
end $$;
create trigger kind_vor_loeschung before delete on public.kind for each row execute function public.kind_vor_loeschung();

create table public.protokoll (
  id       bigint generated always as identity primary key,
  zeit     timestamptz not null default now(),
  benutzer uuid,
  ereignis text not null,                          -- import, test_geloescht, freigabe, stufe_bestaetigt, loeschung
  objekt   text
);

create or replace function public.foerderplan_freigeben(p uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select kind into k from public.foerderplan where id = p;
  if k is null or not public.hat_kind(k) then raise exception 'keine Berechtigung'; end if;
  if exists (select 1 from public.foerderziel z where z.plan = p and z.kompetenz is not null
             and not exists (select 1 from public.foerderziel_befund b where b.ziel = z.id)) then
    raise exception 'Förderziel ohne Befund';
  end if;
  if exists (select 1 from public.foerderziel z join public.foerderziel_befund b on b.ziel = z.id
             join public.ergebnis e on e.id = b.ergebnis where z.plan = p and e.kennung <> k) then
    raise exception 'Befund gehört zu einem anderen Kind';
  end if;
  update public.foerderplan set status = 'freigegeben', freigegeben_von = auth.uid(), freigegeben_am = now()
  where id = p and status in ('entwurf', 'in_bearbeitung');
  if not found then raise exception 'Plan ist bereits freigegeben'; end if;
  insert into public.protokoll (benutzer, ereignis, objekt) values (auth.uid(), 'freigabe', p::text);
end $$;

-- 7 Förderstufe und Fallbesprechung (LH-C8–C10, Pflichtenheft 4.5a) --------------------------------------
create table public.foerderstufe (
  id             uuid primary key default gen_random_uuid(),
  kind           text not null references public.kind(kennung) on delete cascade,
  bereich        text not null check (bereich in ('Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik')),
  datum          date not null default current_date,
  vorgeschlagen  smallint not null check (vorgeschlagen between 0 and 3),
  begruendung    jsonb not null default '[]',      -- Gründe mit ergebnis_id aus regeln.js foerderstufe()
  regelversion   text not null references public.regelversion(id),
  bestaetigt     smallint check (bestaetigt between 0 and 3),
  bestaetigt_von uuid references public.profile(id),
  bestaetigt_am  timestamptz,
  check ((bestaetigt is null) = (bestaetigt_von is null) and (bestaetigt is null) = (bestaetigt_am is null))
);

create table public.fallbesprechung (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null references public.kind(kennung) on delete cascade,
  datum            date not null,
  beteiligte       text[] not null check (beteiligte <@ array['klassenleitung', 'fachlehrkraft', 'foerderlehrkraft',
                     'sonderpaedagogik', 'schulleitung', 'schulsozialarbeit', 'eltern']::text[]),   -- Rollen, keine Namen
  beschluss        text not null,
  naechster_termin date,
  erstellt_von     uuid not null default auth.uid() references public.profile(id)
);

-- 8 Protokoll für Import und Löschen von Tests (LH-D5) ----------------------------------------------------
create or replace function public.test_protokoll() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.protokoll (benutzer, ereignis, objekt) values (auth.uid(), 'import', new.id || ' ' || new.verfahren || ' ' || new.klasse || ' ' || new.schuljahr);
    return new;
  end if;
  insert into public.protokoll (benutzer, ereignis, objekt) values (auth.uid(), 'test_geloescht', old.id || ' ' || old.verfahren || ' ' || old.klasse || ' ' || old.schuljahr);
  return old;
end $$;
create trigger test_protokoll after insert or delete on public.test for each row execute function public.test_protokoll();

-- 9 Löschroutine (LH-D4, A-14) -------------------------------------------------------------------------
create or replace function public.loeschen_faellig() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; frist date;
begin
  select max(s.ende) into frist from public.schuljahr s where s.ende < current_date;
  with del as (delete from public.kind k where k.abgang is not null and frist is not null and k.abgang < frist returning 1)
  select count(*) into n from del;
  insert into public.protokoll (ereignis, objekt) values ('loeschung', n || ' Kinder');
  delete from public.protokoll where zeit < now() - interval '1 year';
  return n;
end $$;
-- Nur für den Datenbankeigentümer bzw. geplanten Job (pg_cron oder GitHub Actions mit Service-Schlüssel), nicht per App.
revoke execute on function public.loeschen_faellig() from public, anon, authenticated;
revoke execute on function public.schuljahr_sichern(text) from public, anon, authenticated;
revoke execute on function public.messzeitpunkt_fuer(text, text, date) from public, anon, authenticated;
-- interne Hilfsfunktion mit erweiterten Rechten: per RPC würde sie die Klasse jeder Kennung verraten
revoke execute on function public.aktuelle_klasse(text) from public, anon, authenticated;

-- 10 Row Level Security der neuen Tabellen ------------------------------------------------------------
alter table public.schuljahr          enable row level security;
alter table public.messzeitpunkt      enable row level security;
alter table public.kind               enable row level security;
alter table public.skala_bereich      enable row level security;
alter table public.regelversion       enable row level security;
alter table public.kompetenz          enable row level security;
alter table public.massnahme          enable row level security;
alter table public.foerderplan        enable row level security;
alter table public.foerderziel        enable row level security;
alter table public.foerderziel_befund enable row level security;
alter table public.foerderstufe       enable row level security;
alter table public.fallbesprechung    enable row level security;
alter table public.protokoll          enable row level security;

-- Stammdaten: lesen alle Angemeldeten; pflegen Leitung (Schuljahr, Regeln) bzw. Leitung und Fachkonferenz (Kompetenzen, Maßnahmen)
create policy schuljahr_lesen on public.schuljahr for select using (public.angemeldet());
create policy schuljahr_pflegen on public.schuljahr for all using (public.ist_leitung()) with check (public.ist_leitung());
create policy mzp_lesen on public.messzeitpunkt for select using (public.angemeldet());
create policy mzp_pflegen on public.messzeitpunkt for all using (public.ist_leitung()) with check (public.ist_leitung());
create policy skala_lesen on public.skala_bereich for select using (public.angemeldet());
create policy skala_pflegen on public.skala_bereich for all using (public.ist_leitung()) with check (public.ist_leitung());
create policy regel_lesen on public.regelversion for select using (public.angemeldet());
create policy regel_pflegen on public.regelversion for all using (public.ist_leitung()) with check (public.ist_leitung());
create policy kompetenz_lesen on public.kompetenz for select using (public.angemeldet());
create policy kompetenz_pflegen on public.kompetenz for all
  using (public.ist_leitung() or public.ist_fachkonferenz()) with check (public.ist_leitung() or public.ist_fachkonferenz());
create policy massnahme_lesen on public.massnahme for select using (public.angemeldet());
create policy massnahme_pflegen on public.massnahme for all
  using (public.ist_leitung() or public.ist_fachkonferenz()) with check (public.ist_leitung() or public.ist_fachkonferenz());

-- Kinderbezogene Daten: nur über hat_kind; Kinder legt nur der Import an, löschen nur Leitung und Löschroutine
create policy kind_lesen on public.kind for select using (public.hat_kind(kennung));
create policy kind_abgang on public.kind for update using (public.ist_leitung()) with check (public.ist_leitung());
create policy kind_loeschen on public.kind for delete using (public.ist_leitung());

create policy plan_rw on public.foerderplan for all using (public.hat_kind(kind)) with check (public.hat_kind(kind));
-- Freigegebene Pläne sind unveränderlich; Statuswechsel zur Freigabe nur über foerderplan_freigeben
create policy plan_nur_entwurf on public.foerderplan as restrictive for update
  using (status in ('entwurf', 'in_bearbeitung')) with check (status in ('entwurf', 'in_bearbeitung'));
create policy plan_loeschen_nur_entwurf on public.foerderplan as restrictive for delete
  using (status in ('entwurf', 'in_bearbeitung'));

create policy ziel_rw on public.foerderziel for all
  using (exists (select 1 from public.foerderplan p where p.id = foerderziel.plan and public.hat_kind(p.kind) and p.status in ('entwurf', 'in_bearbeitung')))
  with check (exists (select 1 from public.foerderplan p where p.id = foerderziel.plan and public.hat_kind(p.kind) and p.status in ('entwurf', 'in_bearbeitung')));
create policy ziel_lesen on public.foerderziel for select
  using (exists (select 1 from public.foerderplan p where p.id = foerderziel.plan and public.hat_kind(p.kind)));
create policy zielbefund_rw on public.foerderziel_befund for all
  using (exists (select 1 from public.foerderziel z join public.foerderplan p on p.id = z.plan
                 where z.id = foerderziel_befund.ziel and public.hat_kind(p.kind) and p.status in ('entwurf', 'in_bearbeitung')))
  with check (exists (select 1 from public.foerderziel z join public.foerderplan p on p.id = z.plan
                 where z.id = foerderziel_befund.ziel and public.hat_kind(p.kind) and p.status in ('entwurf', 'in_bearbeitung')));
create policy zielbefund_lesen on public.foerderziel_befund for select
  using (exists (select 1 from public.foerderziel z join public.foerderplan p on p.id = z.plan
                 where z.id = foerderziel_befund.ziel and public.hat_kind(p.kind)));

-- Förderstufe: Bestätigung nur im eigenen Namen
create policy stufe_rw on public.foerderstufe for all using (public.hat_kind(kind))
  with check (public.hat_kind(kind) and (bestaetigt_von is null or bestaetigt_von = auth.uid()));
create policy fall_rw on public.fallbesprechung for all using (public.hat_kind(kind))
  with check (public.hat_kind(kind) and erstellt_von = auth.uid());

create policy protokoll_lesen on public.protokoll for select using (public.ist_leitung());

-- Sicht nicht für anonyme Aufrufe
revoke all on public.befund_v from anon;
grant select on public.befund_v to authenticated;

commit;
