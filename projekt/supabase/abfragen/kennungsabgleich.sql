-- Kennungsabgleich (I-16, R-23): Tragen die Kinder in allen Verfahren dieselbe Kennung?
-- Nur lesend. Gibt ausschließlich Anzahlen aus, keine Kennungen und keine Ergebnisse.
-- Ausführen im Supabase SQL Editor nach dem ersten Echtimport; Ergebnis (nur die Zahlen) an die Projektleitung.
-- Läuft auf dem Bestandsschema, mit und ohne Migration 0002.

with kv as (   -- je Schuljahr, Klasse, Kennung: in welchen Verfahren steht sie (auch „nicht getestet“)?
  select t.schuljahr, t.klasse, e.kennung, count(distinct t.verfahren) as n_verf
  from public.ergebnis e join public.test t on t.id = e.test_id
  group by 1, 2, 3
),
kt as (        -- je Schuljahr, Klasse, Kennung: an wie vielen Testterminen dabei, wie viele gab es?
  select t.schuljahr, t.klasse, e.kennung, count(distinct t.id) as n_k,
         (select count(*) from public.test t3 where t3.schuljahr = t.schuljahr and t3.klasse = t.klasse) as n_t
  from public.ergebnis e join public.test t on t.id = e.test_id
  where coalesce(e.hinweis, '') not ilike 'nicht getestet%'   -- Kennung steht in der Liste, Kind fehlte
  group by 1, 2, 3
),
kl as (        -- je Schuljahr und Klasse: wie viele Verfahren wurden überhaupt geschrieben?
  select t.schuljahr, t.klasse, count(distinct t.verfahren) as n_verf
  from public.test t group by 1, 2
),
kj as (        -- je Kennung und Schuljahr: in wie vielen Klassen?
  select t.schuljahr, e.kennung, count(distinct t.klasse) as n_kl
  from public.ergebnis e join public.test t on t.id = e.test_id
  group by 1, 2
),
sj as (select distinct schuljahr from public.test),
folge as (     -- Kennungen aus Jahrgang 1–3 eines Schuljahrs, die im Folgejahr wieder auftauchen
  select a.kennung,
         exists (select 1 from public.ergebnis e2 join public.test t2 on t2.id = e2.test_id
                 where e2.kennung = a.kennung
                   and t2.schuljahr = (split_part(a.schuljahr, '/', 1)::int + 1)::text || '/' ||
                                      lpad(((split_part(a.schuljahr, '/', 2)::int + 1) % 100)::text, 2, '0')) as wieder
  from (select distinct t.schuljahr, e.kennung from public.ergebnis e join public.test t on t.id = e.test_id
        where t.stufe between 1 and 3) a
  where (split_part(a.schuljahr, '/', 1)::int + 1)::text || '/' ||
        lpad(((split_part(a.schuljahr, '/', 2)::int + 1) % 100)::text, 2, '0') in (select schuljahr from sj)
)
select 1 as nr, 'Kennungen gesamt' as kennzahl, count(distinct kennung)::int as anzahl from public.ergebnis
union all
select 2, 'Kind-Klasse-Paare in Klassen mit mehreren Verfahren', count(*)::int
  from kv join kl using (schuljahr, klasse) where kl.n_verf > 1
union all
select 3, '… davon in allen Verfahren der Klasse vorhanden', count(*)::int
  from kv join kl using (schuljahr, klasse) where kl.n_verf > 1 and kv.n_verf = kl.n_verf
union all
select 4, '… davon nur in einem Verfahren (Kennung abweichend oder Kind fehlt in der Liste)', count(*)::int
  from kv join kl using (schuljahr, klasse) where kl.n_verf > 1 and kv.n_verf = 1
union all
select 5, 'Kind-Klasse-Paare mit mindestens einem Testtermin „nicht getestet“ oder ohne Eintrag', count(*)::int from kt where n_k < n_t
union all
select 6, 'Kennungen im selben Schuljahr in mehreren Klassen', count(*)::int from kj where n_kl > 1
union all
select 7, 'Kennungen Jahrgang 1–3 mit Folgeschuljahr in den Daten', count(*)::int from folge
union all
select 8, '… davon im Folgeschuljahr wieder vorhanden', count(*)::int from folge where wieder
order by nr;

-- Lesart: Zeile 4 größer 0 heißt: Kennung fehlt in einem ganzen Verfahren (z. B. Klett-Kennung ≠ Schüler-ID der
-- SLS/STOLLE-Datei). Zeile 5 ohne Zeile 4 sind meist Fehltage. Zeile 4 oder 6 größer 0 → Kennungen
-- werden nicht einheitlich vergeben (R-23). Dann Ursache klären, bevor Verlauf und Empfehlung genutzt werden.
