-- dfg-nrw Schema v1 (Entwurf). Nur pseudonyme Kennungen. Rechte per Row Level Security.
-- ZIELBILD-ENTWURF, nicht im Supabase-Projekt ausführen. Wird in B-02/B-05 als additive Migration auf
-- supabase/schema.sql des Bestands (profile, zuordnung, test, ergebnis, spiegel_notiz) umgeschrieben.

create type rolle_t as enum ('schulleitung', 'lehrkraft', 'fachkonferenz');
create type wertart_t as enum ('PR', 'T', 'LQ', 'Rohwert', 'Loesungsquote');
create type bereich_t as enum ('Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik');
create type plan_status_t as enum ('entwurf', 'in_bearbeitung', 'freigegeben', 'ueberprueft', 'fortgeschrieben');

create table benutzer (
  id uuid primary key references auth.users(id) on delete cascade,
  rolle rolle_t not null,
  aktiv boolean not null default true
);

create table schuljahr (id text primary key, beginn date not null, ende date not null); -- '2026/27'

create table klasse (
  id uuid primary key default gen_random_uuid(),
  schuljahr text not null references schuljahr(id),
  jahrgang smallint not null check (jahrgang between 1 and 4),
  zug char(1) not null check (zug in ('a','b','c','d')),
  unique (schuljahr, jahrgang, zug)
);

create table lehrkraft_klasse (
  benutzer uuid references benutzer(id) on delete cascade,
  klasse uuid references klasse(id) on delete cascade,
  primary key (benutzer, klasse)
);

create table kind (
  id uuid primary key default gen_random_uuid(),
  kennung text not null unique check (kennung ~ '^[A-Za-z0-9_-]{1,32}$'),  -- Verlags-/Schul-ID wie im Bestand
  klasse uuid not null references klasse(id),
  abgang date
);

create table messzeitpunkt (
  id uuid primary key default gen_random_uuid(),
  schuljahr text not null references schuljahr(id),
  verfahren text not null,            -- HSP, LRP, SLS, STOLLE, EIGEN
  datum date not null,
  bezeichnung text not null
);

create table regelversion (
  id text primary key,                -- z. B. '2026-12-13.1'
  regeln jsonb not null,
  gueltig_ab date not null,
  freigegeben_von uuid references benutzer(id),
  freigegeben_am timestamptz
);

create table befund (
  id uuid primary key default gen_random_uuid(),
  kind uuid not null references kind(id) on delete cascade,
  messzeitpunkt uuid not null references messzeitpunkt(id),
  bereich bereich_t not null,
  teilbereich text,
  wertart wertart_t not null,
  wert numeric not null,
  normiert boolean generated always as (wertart in ('PR','T','LQ')) stored,
  quelle text not null,               -- 'import:<id>' oder 'sitzung:<id>'
  erstellt_am timestamptz not null default now(),
  unique (kind, messzeitpunkt, bereich, teilbereich, wertart)
);

create table kompetenz (
  id text primary key,                -- z. B. 'D-LES-01'
  bereich bereich_t not null,
  beschreibung text not null,
  foerderziel_vorlage text not null,
  quelle text not null
);

create table aufgabe (
  id uuid primary key default gen_random_uuid(),
  kompetenz text not null references kompetenz(id),
  jahrgang smallint not null check (jahrgang between 1 and 4),
  niveau smallint not null check (niveau between 1 and 3),
  typ text not null check (typ in ('auswahl','zuordnen','zahl','legen','freitext')),
  inhalt jsonb not null,
  loesung jsonb,
  eigenentwicklung_bestaetigt_von uuid not null references benutzer(id)  -- Urheberrecht (R-05)
);

create table aufgabenset (id uuid primary key default gen_random_uuid(), titel text not null, jahrgang smallint not null);
create table aufgabenset_aufgabe (set_id uuid references aufgabenset(id) on delete cascade, aufgabe uuid references aufgabe(id), pos smallint not null, primary key (set_id, aufgabe));

create table sitzung (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  klasse uuid not null references klasse(id),
  aufgabenset uuid not null references aufgabenset(id),
  gestartet_von uuid not null references benutzer(id),
  gueltig_bis timestamptz not null,
  messzeitpunkt uuid references messzeitpunkt(id)
);

create table antwort (
  id uuid primary key default gen_random_uuid(),
  sitzung uuid not null references sitzung(id) on delete cascade,
  kind uuid not null references kind(id) on delete cascade,
  aufgabe uuid not null references aufgabe(id),
  antwort jsonb not null,
  korrekt boolean,                    -- null = manuelle Bewertung offen
  bewertet_von uuid references benutzer(id),
  zeit timestamptz not null default now()
);

create table massnahme (
  id text primary key,
  kompetenz text not null references kompetenz(id),
  jahrgang smallint[] not null,
  beschreibung text not null,
  material text,
  lizenz text not null
);

create table foerderplan (
  id uuid primary key default gen_random_uuid(),
  kind uuid not null references kind(id) on delete cascade,
  version smallint not null default 1,
  vorgaenger uuid references foerderplan(id),
  status plan_status_t not null default 'entwurf',
  regelversion text not null references regelversion(id),
  beginn date not null,
  ueberpruefung date not null,
  freigegeben_von uuid references benutzer(id),
  freigegeben_am timestamptz,
  check ((status in ('entwurf','in_bearbeitung')) or (freigegeben_von is not null and freigegeben_am is not null))
);

create table foerderziel (
  id uuid primary key default gen_random_uuid(),
  plan uuid not null references foerderplan(id) on delete cascade,
  kompetenz text references kompetenz(id),
  ziel text not null,
  massnahmen jsonb not null default '[]',
  material text,
  ergebnis text check (ergebnis in ('erreicht','teilweise','nicht'))
);

-- Jedes vom System vorgeschlagene Ziel braucht mindestens einen Befund (Prüfung bei Freigabe, s. Funktion unten).
create table foerderziel_befund (
  ziel uuid references foerderziel(id) on delete cascade,
  befund uuid references befund(id) on delete cascade,
  primary key (ziel, befund)
);

create table protokoll (
  id bigserial primary key,
  zeit timestamptz not null default now(),
  benutzer uuid,
  ereignis text not null,             -- import, freigabe, loeschung, zuordnung_geaendert ...
  objekt text
);

-- Hilfsfunktionen ---------------------------------------------------------
create function ist_schulleitung() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from benutzer where id = auth.uid() and rolle = 'schulleitung' and aktiv) $$;

create function hat_klasse(k uuid) returns boolean language sql stable security definer set search_path = public as
$$ select ist_schulleitung() or exists (select 1 from lehrkraft_klasse where benutzer = auth.uid() and klasse = k) $$;

create function hat_kind(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from kind where id = c and hat_klasse(klasse)) $$;

-- Freigabe: nur mit Befundbezug je Ziel (vom System erzeugte Ziele) und durch berechtigte Person
create function foerderplan_freigeben(p uuid) returns void language plpgsql security definer set search_path = public as $$
declare k uuid;
begin
  select kind into k from foerderplan where id = p;
  if not hat_kind(k) then raise exception 'keine Berechtigung'; end if;
  if exists (select 1 from foerderziel z where z.plan = p and z.kompetenz is not null
             and not exists (select 1 from foerderziel_befund b where b.ziel = z.id)) then
    raise exception 'Förderziel ohne Befund';
  end if;
  update foerderplan set status = 'freigegeben', freigegeben_von = auth.uid(), freigegeben_am = now() where id = p;
  insert into protokoll (benutzer, ereignis, objekt) values (auth.uid(), 'freigabe', p::text);
end $$;

-- Row Level Security --------------------------------------------------------
alter table kind enable row level security;
alter table befund enable row level security;
alter table foerderplan enable row level security;
alter table foerderziel enable row level security;
alter table foerderziel_befund enable row level security;
alter table antwort enable row level security;
alter table sitzung enable row level security;
alter table klasse enable row level security;
alter table lehrkraft_klasse enable row level security;
alter table protokoll enable row level security;
alter table benutzer enable row level security;

create policy klasse_lesen on klasse for select using (hat_klasse(id));
create policy lk_lesen on lehrkraft_klasse for select using (benutzer = auth.uid() or ist_schulleitung());
create policy benutzer_selbst on benutzer for select using (id = auth.uid() or ist_schulleitung());
create policy kind_rw on kind for all using (hat_klasse(klasse)) with check (hat_klasse(klasse));
create policy befund_rw on befund for all using (hat_kind(kind)) with check (hat_kind(kind));
create policy plan_rw on foerderplan for all using (hat_kind(kind)) with check (hat_kind(kind));
-- Freigegebene Pläne sind unveränderlich: Update nur im Entwurf
create policy plan_kein_update_nach_freigabe on foerderplan as restrictive for update
  using (status in ('entwurf','in_bearbeitung'));
create policy ziel_rw on foerderziel for all
  using (exists (select 1 from foerderplan p where p.id = foerderziel.plan and hat_kind(p.kind)));
create policy zielbefund_rw on foerderziel_befund for all
  using (exists (select 1 from foerderziel z join foerderplan p on p.id = z.plan where z.id = foerderziel_befund.ziel and hat_kind(p.kind)));
create policy sitzung_rw on sitzung for all using (hat_klasse(klasse)) with check (hat_klasse(klasse));
create policy antwort_lesen on antwort for select using (hat_kind(kind));
create policy antwort_bewerten on antwort for update using (hat_kind(kind));
-- Antworten der Kinder schreibt ausschließlich die Edge Function „sitzung“ mit Service-Rolle (ADR-002).
create policy protokoll_sl on protokoll for select using (ist_schulleitung());

-- Löschroutine (Frist gemäß Löschkonzept, A-14) ----------------------------------
create function loeschen_faellig() returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with del as (
    delete from kind k
    where k.abgang is not null
      and k.abgang < (select s.ende from schuljahr s where s.ende < now() order by s.ende desc limit 1)
    returning k.id)
  select count(*) into n from del;
  insert into protokoll (ereignis, objekt) values ('loeschung', n || ' Kinder');
  delete from sitzung s where s.gueltig_bis < now() - interval '30 days'
    and not exists (select 1 from antwort a where a.sitzung = s.id);
  delete from protokoll where zeit < now() - interval '1 year';
  return n;
end $$;
-- Planung (nach Aktivierung pg_cron): select cron.schedule('loeschen', '0 3 1 * *', 'select loeschen_faellig()');
