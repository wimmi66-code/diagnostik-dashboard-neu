#!/usr/bin/env python3
"""Schreibt die fiktiven Demodaten (js/demo-data.js) als SQL-Inserts für das Bestandsschema auf stdout.
Nur für lokale Tests (tests/sql/run.sh)."""
import json, pathlib, sys

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2] / "js" / "demo-data.js")
s = src.read_text(encoding="utf-8")
daten = json.loads(s[s.index("["):s.rindex("]") + 1])

def q(v):
    if v is None:
        return "null"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"

out = ["begin;"]
for i, t in enumerate(daten, 1):
    m = t["meta"]
    out.append("insert into public.test (id, verfahren, fach, testversion, klasse, stufe, schuljahr, testdatum, norm, datei) "
               f"overriding system value values ({i}, {q(m['verfahren'])}, {q(m['fach'])}, {q(m.get('testversion'))}, {q(m['klasse'])}, "
               f"{q(m['stufe'])}, {q(m['schuljahr'])}, {q(m.get('testdatum'))}, {q(m.get('norm'))}, {q(m.get('datei'))});")
    zeilen = [f"({i}, {q(e['kennung'])}, {q(e['skala'])}, {q(e.get('skala_name'))}, {q(e.get('rw'))}, {q(e.get('pr'))}, "
              f"{q(e.get('tw'))}, {q(e.get('ks'))}, {q(e.get('fq'))}, {q(e.get('hinweis'))})" for e in t["ergebnisse"]]
    out.append("insert into public.ergebnis (test_id, kennung, skala, skala_name, rw, pr, tw, ks, fq, hinweis) values\n" + ",\n".join(zeilen) + ";")
out.append(f"select setval(pg_get_serial_sequence('public.test', 'id'), {len(daten)});")
out.append("commit;")
print("\n".join(out))
