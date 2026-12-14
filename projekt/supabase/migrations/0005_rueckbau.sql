-- Rückbau von 0005_kurzaufgaben.sql: entfernt Aufgaben, Sitzungen, Antworten und die Funktionen.
-- Achtung: Antworten und Aufgaben gehen verloren. Tests, Ergebnisse, Förderpläne bleiben erhalten.
begin;
drop function if exists public.antworten_senden(text, jsonb);
drop function if exists public.sitzung_oeffnen(text);
drop function if exists public.sitzung_starten(text, text, uuid, text[], int);
drop function if exists public.test_importieren(jsonb, jsonb, boolean);
drop table if exists public.antwort;
drop table if exists public.sitzung;
drop table if exists public.aufgabenset_aufgabe;
drop table if exists public.aufgabenset;
drop table if exists public.aufgabe;
commit;
notify pgrst, 'reload schema';
