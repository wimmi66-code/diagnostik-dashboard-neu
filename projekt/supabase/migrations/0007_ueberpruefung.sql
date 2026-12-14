-- Migration 0007 (S15): Überprüfung eines freigegebenen Förderplans (B-27, LH-C4).
-- Voraussetzung: 0002 bis 0006. Additiv, Rückbau über 0007_rueckbau.sql. Als Ganzes im SQL Editor ausführen.
-- Freigegebene Pläne bleiben unveränderlich (Policies aus 0002). Einzige Ausnahme ist diese Funktion: Sie trägt je Ziel
-- das Ergebnis ein (erreicht, teilweise, nicht) und setzt den Plan auf „überprüft“. Danach ändert sich nichts mehr;
-- der nächste Zeitraum ist eine neue Version. Lokal geprüft mit tests/sql/run.sh (UE0–UE8).

begin;

create or replace function public.foerderplan_ueberpruefen(p uuid, ergebnisse jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; st text;
begin
  select kind, status into k, st from public.foerderplan where id = p;
  if k is null or not public.hat_kind(k) or (public.ist_fachkonferenz() and not public.ist_leitung()) then
    raise exception 'keine Berechtigung' using errcode = '42501';
  end if;
  if st <> 'freigegeben' then raise exception 'Nur ein freigegebener Plan wird überprüft.'; end if;
  if jsonb_typeof(ergebnisse) is distinct from 'object' then raise exception 'Ergebnisse fehlen.'; end if;
  if exists (select 1 from jsonb_each_text(ergebnisse) e where e.value not in ('erreicht', 'teilweise', 'nicht')) then
    raise exception 'Ergebnis nur erreicht, teilweise oder nicht.';
  end if;
  if exists (select 1 from jsonb_object_keys(ergebnisse) x
             where not exists (select 1 from public.foerderziel z where z.plan = p and z.id::text = x)) then
    raise exception 'Ziel gehört nicht zu diesem Plan.';
  end if;
  if exists (select 1 from public.foerderziel z where z.plan = p and not (ergebnisse ? z.id::text)) then
    raise exception 'Für jedes Ziel ein Ergebnis angeben.';
  end if;
  update public.foerderziel z set ergebnis = ergebnisse ->> z.id::text where z.plan = p;
  update public.foerderplan set status = 'ueberprueft' where id = p;
  insert into public.protokoll (benutzer, ereignis, objekt) values (auth.uid(), 'ueberpruefung', p::text);
end $$;

revoke execute on function public.foerderplan_ueberpruefen(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.foerderplan_ueberpruefen(uuid, jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';

-- Kontrolle: alle Werte müssen true sein
select to_regprocedure('public.foerderplan_ueberpruefen(uuid, jsonb)') is not null                             as funktion,
       has_function_privilege('authenticated', 'public.foerderplan_ueberpruefen(uuid, jsonb)', 'execute')      as app,
       not has_function_privilege('anon', 'public.foerderplan_ueberpruefen(uuid, jsonb)', 'execute')          as anon_gesperrt;
