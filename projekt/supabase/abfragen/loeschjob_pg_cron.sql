-- Optional (I-17): monatlicher Löschlauf über pg_cron, am 1. jedes Monats um 03:17 Uhr UTC.
-- Voraussetzung: Migration 0006, Erweiterung pg_cron im Supabase-Dashboard aktiviert (Database › Extensions › pg_cron).
-- Ohne pg_cron löst die Schulleitung den Lauf in der App aus (Verwaltung › Löschung nach Frist).
select cron.schedule('dfg-loeschen', '17 3 1 * *', 'select public.loeschen_faellig()');
-- Prüfen:   select jobname, schedule, active from cron.job where jobname = 'dfg-loeschen';
-- Entfernen: select cron.unschedule('dfg-loeschen');
