-- Rückbau von 0002_additiv.sql: stellt das Bestandsschema (supabase/schema.sql) wieder her.
-- Löscht alle Daten der neuen Tabellen (Förderpläne, Förderstufen, Fallbesprechungen, Regelversionen, Protokoll).
-- Tests und Ergebnisse des Bestands bleiben erhalten. Konten mit Rolle 'fachkonferenz' werden zu 'lehrkraft'.
-- Lokal geprüft: Schema nach 0002 + Rückbau ist identisch mit dem Bestandsschema (tests/sql/run.sh, Prüfung RB).

begin;

drop view if exists public.befund_v;

drop trigger if exists test_vor_anlage on public.test;
drop trigger if exists test_protokoll on public.test;
drop trigger if exists ergebnis_vor_anlage on public.ergebnis;

drop table if exists public.fallbesprechung, public.foerderstufe, public.foerderziel_befund, public.foerderziel,
  public.foerderplan, public.massnahme, public.kompetenz, public.regelversion, public.skala_bereich, public.protokoll;

alter table public.ergebnis drop constraint if exists ergebnis_kind_fk;
drop index if exists public.ergebnis_kennung_idx;
drop table if exists public.kind;

alter table public.test drop column if exists messzeitpunkt;
drop table if exists public.messzeitpunkt, public.schuljahr;

drop function if exists public.loeschen_faellig(), public.test_protokoll(), public.kind_vor_loeschung(),
  public.foerderplan_freigeben(uuid), public.hat_kind(text), public.aktuelle_klasse(text),
  public.ergebnis_vor_anlage(), public.test_vor_anlage(), public.messzeitpunkt_fuer(text, text, date),
  public.halbjahr_von(date), public.schuljahr_sichern(text), public.angemeldet(), public.ist_fachkonferenz();

update public.profile set rolle = 'lehrkraft' where rolle = 'fachkonferenz';
alter table public.profile drop constraint if exists profile_rolle_check;
alter table public.profile add constraint profile_rolle_check check (rolle in ('leitung', 'lehrkraft'));

commit;
