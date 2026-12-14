-- Rückbau von 0007_ueberpruefung.sql: entfernt die Funktion. Eingetragene Ergebnisse und der Status „überprüft“ bleiben.
begin;
drop function if exists public.foerderplan_ueberpruefen(uuid, jsonb);
commit;
notify pgrst, 'reload schema';
