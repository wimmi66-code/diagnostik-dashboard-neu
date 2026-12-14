-- Migration 0005 (S9): Kurzaufgaben-Grundlage (B-16, B-18) und Import als eine Transaktion (B-47, docs/14 D-01, D-02).
-- Voraussetzung: 0002, 0003, 0004. Additiv, wiederholbar nur über 0005_rueckbau.sql. Als Ganzes im SQL Editor ausführen.
-- Kinder haben keine Konten (A-09, ADR-002): Das iPad nutzt nur den öffentlichen anon-Schlüssel und darf genau zwei
-- Funktionen aufrufen (sitzung_oeffnen, antworten_senden), beide nur mit gültigem Sitzungscode. Lösungen verlassen die
-- Datenbank nicht; bewertet wird hier. Lokal geprüft mit tests/sql/run.sh (Prüfungen KA0–KA12).

begin;

-- 1 Import als eine Transaktion (B-47) ------------------------------------------------------------------------
-- Lehrkräfte durften Tests anlegen, aber nicht löschen: Ersetzen scheiterte (D-01), Aufräumen nach Fehler auch (D-02).
-- Die Funktion prüft das Recht für die Klasse selbst und ersetzt oder legt neu an; scheitert ein Schritt, bleibt alles wie vorher.
create or replace function public.test_importieren(p_test jsonb, p_ergebnisse jsonb, p_ersetzen boolean default false)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_klasse text := p_test->>'klasse';
  v_sj     text := p_test->>'schuljahr';
  v_alt    bigint;
  v_id     bigint;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet.' using errcode = '42501'; end if;
  if v_klasse is null or v_sj is null then raise exception 'Klasse oder Schuljahr fehlt.'; end if;
  if not public.darf_klasse(v_klasse, v_sj) then
    raise exception 'Keine Berechtigung für Klasse % im Schuljahr %.', v_klasse, v_sj using errcode = '42501';
  end if;
  select id into v_alt from public.test
   where verfahren = p_test->>'verfahren' and klasse = v_klasse and schuljahr = v_sj
     and testversion is not distinct from nullif(p_test->>'testversion', '')
     and testdatum   is not distinct from nullif(p_test->>'testdatum', '')::date;
  if v_alt is not null then
    if not p_ersetzen then raise exception 'Dieser Test ist bereits gespeichert.' using errcode = '23505'; end if;
    delete from public.test where id = v_alt;          -- Trigger schützen Tests mit Bezug in freigegebenen Förderplänen
  end if;
  insert into public.test (verfahren, fach, testversion, klasse, stufe, schuljahr, testdatum, norm, datei)
  values (p_test->>'verfahren', p_test->>'fach', nullif(p_test->>'testversion', ''), v_klasse, (p_test->>'stufe')::int,
          v_sj, nullif(p_test->>'testdatum', '')::date, nullif(p_test->>'norm', ''), nullif(p_test->>'datei', ''))
  returning id into v_id;
  insert into public.ergebnis (test_id, kennung, skala, skala_name, rw, pr, tw, ks, fq, hinweis)
  select v_id, e->>'kennung', e->>'skala', e->>'skala_name', (e->>'rw')::numeric, (e->>'pr')::numeric, (e->>'tw')::numeric,
         e->>'ks', (e->>'fq')::numeric, e->>'hinweis'
    from jsonb_array_elements(p_ergebnisse) e;
  return v_id;
end $$;

-- 2 Aufgaben und Aufgabensets (Pflege: Schulleitung, Fachkonferenz; B-19 füllt sie) --------------------------
create table public.aufgabe (
  id        uuid primary key default gen_random_uuid(),
  kompetenz text not null references public.kompetenz(id),
  jahrgang  smallint not null check (jahrgang between 1 and 4),
  niveau    smallint not null check (niveau between 1 and 3),
  typ       text not null check (typ in ('auswahl', 'zahl', 'zuordnen', 'legen', 'freitext')),
  inhalt    jsonb not null,                    -- { frage, optionen[], vorlesen } – nur eigene Aufgaben (R-05)
  loesung   jsonb,                             -- { wert }; null nur bei freitext (Bewertung durch die Lehrkraft)
  eigenentwicklung_bestaetigt_von uuid not null references public.profile(id),
  check ((typ = 'freitext') = (loesung is null))
);
create table public.aufgabenset (
  id         uuid primary key default gen_random_uuid(),
  titel      text not null check (char_length(titel) between 3 and 80),
  jahrgang   smallint not null check (jahrgang between 1 and 4),
  bereich    text not null check (bereich in ('Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik')),
  erstellt_von uuid default auth.uid() references public.profile(id)
);
create table public.aufgabenset_aufgabe (
  set_id  uuid references public.aufgabenset(id) on delete cascade,
  aufgabe uuid references public.aufgabe(id),
  pos     smallint not null,
  primary key (set_id, aufgabe)
);

-- 3 Testsitzung und Antworten ------------------------------------------------------------------------------------
create table public.sitzung (
  id           uuid primary key default gen_random_uuid(),
  code         text not null check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  klasse       text not null,
  schuljahr    text not null,
  aufgabenset  uuid not null references public.aufgabenset(id),
  kinder       text[] not null check (cardinality(kinder) between 1 and 40),
  gestartet_von uuid not null default auth.uid() references public.profile(id),
  gestartet_am timestamptz not null default now(),
  gueltig_bis  timestamptz not null,
  beendet_am   timestamptz,
  check (gueltig_bis > gestartet_am and gueltig_bis <= gestartet_am + interval '90 minutes')
);
create index sitzung_code_idx on public.sitzung (code, gestartet_am desc);
create table public.antwort (
  id          uuid primary key,                  -- vom iPad erzeugt: erneutes Senden aus dem Puffer bleibt folgenlos
  sitzung     uuid not null references public.sitzung(id) on delete cascade,
  kind        text not null references public.kind(kennung) on delete cascade,
  aufgabe     uuid not null references public.aufgabe(id),
  antwort     jsonb not null,
  korrekt     boolean,                           -- null: freitext, Bewertung durch die Lehrkraft offen
  zeit        timestamptz not null,              -- Zeitpunkt am iPad
  eingegangen timestamptz not null default now(),
  bewertet_von uuid references public.profile(id),
  unique (sitzung, kind, aufgabe)                -- je Kind zählt die erste Antwort
);

-- 4 Sitzung starten (Lehrkraft für eigene Klasse, Schulleitung für alle) -------------------------------------
create or replace function public.sitzung_starten(p_klasse text, p_schuljahr text, p_set uuid, p_kinder text[], p_minuten int default 45)
returns table (id uuid, code text, gueltig_bis timestamptz) language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  z constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   -- ohne I, O, 0, 1
  v_code text; v_b bytea; i int; v_versuch int := 0; v_id uuid; v_bis timestamptz; k text;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet.' using errcode = '42501'; end if;
  if public.ist_fachkonferenz() or not public.darf_klasse(p_klasse, p_schuljahr) then
    raise exception 'Keine Berechtigung für Klasse % im Schuljahr %.', p_klasse, p_schuljahr using errcode = '42501';
  end if;
  if p_minuten is null or p_minuten < 10 or p_minuten > 90 then raise exception 'Dauer 10 bis 90 Minuten.'; end if;
  if coalesce(cardinality(p_kinder), 0) = 0 then raise exception 'Keine Kinder ausgewählt.'; end if;
  if not exists (select 1 from public.aufgabenset_aufgabe where set_id = p_set) then raise exception 'Aufgabenset ist leer oder unbekannt.'; end if;
  foreach k in array p_kinder loop
    if not exists (select 1 from public.aktuelle_klasse(k) a where a.schuljahr = p_schuljahr and a.klasse = lower(p_klasse)) then
      raise exception 'Kennung % gehört nicht zur Klasse %.', k, p_klasse using errcode = '42501';
    end if;
  end loop;
  loop
    v_b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');      -- kryptografisch zufällig
    v_code := '';
    for i in 0..5 loop v_code := v_code || substr(z, (get_byte(v_b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.sitzung s where s.code = v_code and s.gestartet_am > now() - interval '48 hours');
    v_versuch := v_versuch + 1;
    if v_versuch > 20 then raise exception 'Kein freier Sitzungscode.'; end if;
  end loop;
  v_bis := now() + make_interval(mins => p_minuten);
  insert into public.sitzung (code, klasse, schuljahr, aufgabenset, kinder, gueltig_bis)
  values (v_code, p_klasse, p_schuljahr, p_set, p_kinder, v_bis) returning sitzung.id into v_id;
  return query select v_id, v_code, v_bis;
end $$;

-- 5 iPad: Sitzung öffnen (ohne Lösungen) ---------------------------------------------------------------------
create or replace function public.sitzung_oeffnen(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sitzung;
begin
  select * into s from public.sitzung
   where code = upper(btrim(p_code)) and beendet_am is null and now() < gueltig_bis
   order by gestartet_am desc limit 1;
  if s.id is null then
    perform pg_sleep(0.5);                                     -- bremst Durchprobieren von Codes
    raise exception 'Code ungültig oder abgelaufen.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('sitzung', s.id, 'code', s.code, 'gueltig_bis', s.gueltig_bis,
    'kinder', to_jsonb(s.kinder),
    'set', (select jsonb_build_object('titel', st.titel, 'jahrgang', st.jahrgang, 'bereich', st.bereich) from public.aufgabenset st where st.id = s.aufgabenset),
    'aufgaben', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'typ', a.typ, 'inhalt', a.inhalt) order by sa.pos)
                 from public.aufgabenset_aufgabe sa join public.aufgabe a on a.id = sa.aufgabe where sa.set_id = s.aufgabenset), '[]'));
end $$;

-- 6 iPad: Antworten senden, auch verspätet aus dem Offline-Puffer (B-18, A-32: bis 24 Stunden nach Ende) -----------
create or replace function public.antworten_senden(p_code text, p_antworten jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sitzung; a jsonb; v_auf public.aufgabe; n_neu int := 0; n_alt int := 0; n_fehl int := 0; v_neu int;
begin
  select * into s from public.sitzung
   where code = upper(btrim(p_code)) and now() <= coalesce(beendet_am, gueltig_bis) + interval '24 hours'
   order by gestartet_am desc limit 1;
  if s.id is null then perform pg_sleep(0.5); raise exception 'Code ungültig oder abgelaufen.' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_antworten) <> 'array' or jsonb_array_length(p_antworten) > 200 then raise exception 'Höchstens 200 Antworten je Aufruf.'; end if;
  for a in select * from jsonb_array_elements(p_antworten) loop
    select au.* into v_auf from public.aufgabe au
      join public.aufgabenset_aufgabe sa on sa.aufgabe = au.id and sa.set_id = s.aufgabenset
     where au.id = (a->>'aufgabe')::uuid;
    if v_auf.id is null or not ((a->>'kind') = any (s.kinder)) or (a->>'id') is null or a->'antwort' is null then
      n_fehl := n_fehl + 1; continue;
    end if;
    insert into public.antwort (id, sitzung, kind, aufgabe, antwort, korrekt, zeit)
    values ((a->>'id')::uuid, s.id, a->>'kind', v_auf.id, a->'antwort',
            case when v_auf.typ = 'freitext' then null else (a->'antwort'->'wert') = (v_auf.loesung->'wert') end,
            least(coalesce((a->>'zeit')::timestamptz, now()), now()))
    on conflict do nothing;
    get diagnostics v_neu = row_count;
    if v_neu = 1 then n_neu := n_neu + 1; else n_alt := n_alt + 1; end if;
  end loop;
  return jsonb_build_object('neu', n_neu, 'schon_da', n_alt, 'abgelehnt', n_fehl);
end $$;

-- 7 Row Level Security --------------------------------------------------------------------------------------------
alter table public.aufgabe             enable row level security;
alter table public.aufgabenset         enable row level security;
alter table public.aufgabenset_aufgabe enable row level security;
alter table public.sitzung             enable row level security;
alter table public.antwort             enable row level security;

create policy aufgabe_lesen on public.aufgabe for select using (public.angemeldet());
create policy aufgabe_pflegen on public.aufgabe for all using (public.ist_leitung() or public.ist_fachkonferenz())
  with check ((public.ist_leitung() or public.ist_fachkonferenz()) and eigenentwicklung_bestaetigt_von = auth.uid());
create policy set_lesen on public.aufgabenset for select using (public.angemeldet());
create policy set_pflegen on public.aufgabenset for all using (public.ist_leitung() or public.ist_fachkonferenz())
  with check (public.ist_leitung() or public.ist_fachkonferenz());
create policy setauf_lesen on public.aufgabenset_aufgabe for select using (public.angemeldet());
create policy setauf_pflegen on public.aufgabenset_aufgabe for all using (public.ist_leitung() or public.ist_fachkonferenz())
  with check (public.ist_leitung() or public.ist_fachkonferenz());
-- Sitzungen: anlegen nur über sitzung_starten; lesen, beenden, löschen für die eigene Klasse
create policy sitzung_lesen on public.sitzung for select using (public.darf_klasse(klasse, schuljahr) and not public.ist_fachkonferenz());
create policy sitzung_beenden on public.sitzung for update using (public.darf_klasse(klasse, schuljahr) and not public.ist_fachkonferenz())
  with check (public.darf_klasse(klasse, schuljahr));
create policy sitzung_loeschen on public.sitzung for delete using (gestartet_von = auth.uid() or public.ist_leitung());
-- Antworten: lesen für Kinder der eigenen Klasse; schreiben nur über antworten_senden; Lehrkraft bewertet freitext
create policy antwort_lesen on public.antwort for select using (public.hat_kind(kind) and not public.ist_fachkonferenz());
create policy antwort_bewerten on public.antwort for update using (public.hat_kind(kind) and not public.ist_fachkonferenz())
  with check (public.hat_kind(kind) and bewertet_von = auth.uid());

-- 8 Rechte -------------------------------------------------------------------------------------------------------
revoke all on public.aufgabe, public.aufgabenset, public.aufgabenset_aufgabe, public.sitzung, public.antwort from anon;
grant select on public.aufgabe, public.aufgabenset, public.aufgabenset_aufgabe, public.sitzung, public.antwort to authenticated;
grant insert, update, delete on public.aufgabe, public.aufgabenset, public.aufgabenset_aufgabe to authenticated;
grant update (beendet_am), delete on public.sitzung to authenticated;
grant update (korrekt, bewertet_von) on public.antwort to authenticated;
revoke all on function public.test_importieren(jsonb, jsonb, boolean), public.sitzung_starten(text, text, uuid, text[], int),
  public.sitzung_oeffnen(text), public.antworten_senden(text, jsonb) from public, anon, authenticated;   -- Supabase vergibt sonst execute an anon
grant execute on function public.test_importieren(jsonb, jsonb, boolean), public.sitzung_starten(text, text, uuid, text[], int) to authenticated;
grant execute on function public.sitzung_oeffnen(text), public.antworten_senden(text, jsonb) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

-- Kontrolle: alle Werte müssen true sein
select to_regclass('public.sitzung') is not null                                                    as tabellen,
       has_function_privilege('anon', 'public.sitzung_oeffnen(text)', 'execute')                   as ipad_oeffnen,
       has_function_privilege('anon', 'public.antworten_senden(text, jsonb)', 'execute')           as ipad_senden,
       not has_function_privilege('anon', 'public.sitzung_starten(text, text, uuid, text[], int)', 'execute') as anon_startet_nicht,
       not has_table_privilege('anon', 'public.antwort', 'select')                                 as anon_liest_nicht,
       has_function_privilege('authenticated', 'public.test_importieren(jsonb, jsonb, boolean)', 'execute') as import_transaktion;
