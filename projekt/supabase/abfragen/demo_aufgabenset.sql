-- Demo-Aufgabenset für den ersten Test der Testsitzung (Migration 0005 muss eingespielt sein).
-- Eigene, einfache Beispielaufgaben der Projektleitung, nicht fachlich geprüft, nicht aus geschützten Tests.
-- Die echten Sets legt die Fachkonferenz an (B-19). Entfernen: Block am Ende.
-- Im SQL Editor von Supabase ausführen. Ergebnis: eine Zeile „Demo Mathematik Klasse 2 | 5“.

begin;

insert into public.kompetenz (id, bereich, jahrgang_bis_ende, beschreibung, foerderziel_vorlage, quelle)
values ('M-ZO-90', 'Mathematik', 2, 'DEMO: Zahlen bis 100 (nur zum Ausprobieren)', 'DEMO', 'Demo Projektleitung')
on conflict (id) do nothing;

insert into public.aufgabe (id, kompetenz, jahrgang, niveau, typ, inhalt, loesung, eigenentwicklung_bestaetigt_von)
select v.id::uuid, 'M-ZO-90', 2, 1, v.typ, v.inhalt::jsonb, v.loesung::jsonb,
       (select id from public.profile where rolle = 'leitung' order by id limit 1)
from (values
  ('00000000-0000-4000-8000-0000000d0201', 'zahl',     '{"frage": "7 + 5 = ?", "vorlesen": true}',                                   '{"wert": 12}'),
  ('00000000-0000-4000-8000-0000000d0202', 'zahl',     '{"frage": "15 − 8 = ?", "vorlesen": true}',                                  '{"wert": 7}'),
  ('00000000-0000-4000-8000-0000000d0203', 'auswahl',  '{"frage": "Welche Zahl ist größer?", "optionen": ["47", "74"], "vorlesen": true}', '{"wert": "74"}'),
  ('00000000-0000-4000-8000-0000000d0205', 'zuordnen', '{"frage": "Welches Ergebnis gehört zu welcher Aufgabe?", "links": ["3 + 4", "2 + 6", "5 + 4"], "rechts": ["8", "9", "7"], "vorlesen": true}', '{"wert": {"3 + 4": "7", "2 + 6": "8", "5 + 4": "9"}}'),
  ('00000000-0000-4000-8000-0000000d0204', 'freitext', '{"frage": "Wie hast du 15 − 8 gerechnet? Schreibe es auf.", "vorlesen": true}', null)
) as v(id, typ, inhalt, loesung)
on conflict (id) do nothing;

insert into public.aufgabenset (id, titel, jahrgang, bereich)
values ('00000000-0000-4000-8000-0000000d0200', 'Demo Mathematik Klasse 2', 2, 'Mathematik')
on conflict (id) do nothing;

insert into public.aufgabenset_aufgabe (set_id, aufgabe, pos)
select '00000000-0000-4000-8000-0000000d0200', a.id, row_number() over (order by a.typ = 'freitext', a.id)
from public.aufgabe a where a.kompetenz = 'M-ZO-90'
on conflict do nothing;

commit;

select s.titel, count(sa.aufgabe) as aufgaben
from public.aufgabenset s join public.aufgabenset_aufgabe sa on sa.set_id = s.id
where s.id = '00000000-0000-4000-8000-0000000d0200' group by s.titel;

-- Entfernen (Sitzungen und Antworten mit diesem Set gehen mit verloren):
-- begin;
-- delete from public.sitzung where aufgabenset = '00000000-0000-4000-8000-0000000d0200';
-- delete from public.aufgabenset where id = '00000000-0000-4000-8000-0000000d0200';
-- delete from public.aufgabe where kompetenz = 'M-ZO-90';
-- delete from public.kompetenz where id = 'M-ZO-90';
-- commit;
