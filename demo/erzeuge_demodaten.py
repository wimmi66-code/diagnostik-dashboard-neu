#!/usr/bin/env python3
"""Erzeugt einen vollständig fiktiven Demodatensatz für das Diagnostik-Dashboard.

- 4 Jahrgänge × 4 Klassen (a–d), Schuljahre 2025/26 (vollständig) und 2026/27 (bis Dezember 2026).
- Werte werden aus einer Normalverteilung gezogen (T-Wert Mittel 50, SD 10). PR und LQ werden
  rechnerisch daraus abgeleitet. Es werden keine echten Ergebnisse, Aufgaben, Rohwert- oder
  Normtabellen eines Verlags verwendet; Rohwerte bleiben leer.
- Kennungen sind zufällig und je Kind über alle Tests und beide Schuljahre gleich
  (ermöglicht den späteren Verlauf je Kind, Lastenheft LH-B2).
- Ausgabe: js/demo-data.js (lokaler Modus) und demo/TESTDATEN_Demo_2025-27.csv (Import in Supabase;
  löschbar über Verwaltung → Daten zurücksetzen → Testdaten).

Aufruf aus dem Repo-Wurzelverzeichnis:  python3 demo/erzeuge_demodaten.py
"""
import json, math, random, string, csv, io, pathlib

SEED = 20261213
rnd = random.Random(SEED)
ROOT = pathlib.Path(__file__).resolve().parent.parent
DATEI = 'Beispieldaten (generiert)'
CSV_NAME = 'TESTDATEN_Demo_2025-27.csv'

SKALEN = {
    'W': 'Richtig geschriebene Wörter', 'GT': 'Graphemtreffer', 'A': 'Alphabetische Strategie',
    'O': 'Orthografische Strategie', 'M': 'Morphematische Strategie', 'O+M': 'Orthografisch/Morphematisch',
    'WÜ': 'Wortübergreifende Strategie', 'ÜOE': 'Überflüssige orthogr. Elemente',
    'ZV': 'Zahlenverständnis', 'OV': 'Operationsverständnis', 'AD': 'Addition', 'SU': 'Subtraktion',
    'MU': 'Multiplikation', 'DI': 'Division',
}
# Bänder wie js/tabellen.js (Stufen laut Testvorlagen), dort maßgeblich
BAENDER = {
    'STOLLE': [(90, 'sehr gute Leistung'), (75, 'überdurchschnittliche Leistung'), (25, 'durchschnittliche Leistung'),
               (11, 'unterdurchschnittliche Leistung'), (6, 'schwache Leistung'), (0, 'sehr schwache Leistung')],
    'SLS': [(130, 'sehr gut'), (120, 'gut'), (110, 'überdurchschnittlich'), (90, 'durchschnittlich'),
            (80, 'unterdurchschnittlich'), (70, 'schwach'), (-1e9, 'sehr schwach')],
}

def phi(z): return 0.5 * (1 + math.erf(z / math.sqrt(2)))
def band(v, wert):
    for lo, name in BAENDER[v]:
        if wert >= lo: return name
    return BAENDER[v][-1][1]
def clamp(x, lo, hi): return max(lo, min(hi, x))

# ---------------------------------------------------------------- Kinder und Klassen
def neue_kennung(vergeben):
    while True:
        k = ''.join(rnd.choice(string.ascii_lowercase + string.digits) for _ in range(5))
        if k not in vergeben and not k.isdigit():
            vergeben.add(k); return k

def neues_kind(vergeben):
    # latente Fähigkeit je Bereich, korreliert über einen gemeinsamen Faktor
    g = rnd.gauss(0, 1)
    f = lambda: 0.6 * g + 0.8 * rnd.gauss(0, 1)
    return {'kennung': neue_kennung(vergeben), 'lesen': f(), 'rs': f(), 'mathe': f(),
            'trend': rnd.gauss(0, 0.15)}

# Klasseneffekt in T-Punkten je Einschulungsjahrgang und Zug: sorgt für unterschiedliche Ampeln
KLASSENEFFEKT = {}
def klasseneffekt(einschulung, zug):
    key = (einschulung, zug)
    if key not in KLASSENEFFEKT:
        KLASSENEFFEKT[key] = rnd.gauss(0, 2.5)
    return KLASSENEFFEKT[key]
# zwei gezielt schwächere und eine stärkere Klasse für die Veranschaulichung
FEST = {(2024, 'c'): -5.5, (2023, 'b'): -4.0, (2025, 'a'): 3.5}

def aufbau():
    vergeben = set()
    klassen = {}   # (schuljahr, stufe, zug) -> Liste Kinder
    for stufe in range(1, 5):              # 2025/26
        for zug in 'abcd':
            klassen[('2025/26', stufe, zug)] = [neues_kind(vergeben) for _ in range(rnd.randint(20, 24))]
    for zug in 'abcd':                     # 2026/27: Aufrücken, kleine Fluktuation
        klassen[('2026/27', 1, zug)] = [neues_kind(vergeben) for _ in range(rnd.randint(20, 24))]
        for stufe in range(2, 5):
            vorher = list(klassen[('2025/26', stufe - 1, zug)])
            for _ in range(rnd.choice([0, 1, 1, 2])):
                vorher.pop(rnd.randrange(len(vorher)))
            vorher += [neues_kind(vergeben) for _ in range(rnd.choice([0, 1, 1, 2]))]
            klassen[('2026/27', stufe, zug)] = vorher
    return klassen

# ---------------------------------------------------------------- Testplan
# (schuljahr, verfahren, stufen, testversion(stufe), testdatum, skalen(stufe))
def hsp_skalen(stufe): return ['W', 'GT', 'A', 'O+M', 'ÜOE'] if stufe == 1 else ['W', 'GT', 'A', 'O', 'M', 'WÜ', 'ÜOE']
def lrp_skalen(stufe): return {1: ['ZV', 'OV', 'AD', 'SU'], 2: ['ZV', 'OV', 'AD', 'SU', 'MU']}.get(stufe, ['ZV', 'OV', 'AD', 'SU', 'MU', 'DI'])

def plan():
    p = []
    for sj, y in (('2025/26', 2025), ('2026/27', 2026)):
        p.append((sj, 'LRP', [1, 2, 3, 4], lambda s: f'LRP Anfang Klasse {s} (fiktiv)', f'{y}-09-1{rnd.randint(0, 8)}', lrp_skalen,
                  lambda s: f'Anfang Klasse {s} (fiktiv)'))
        p.append((sj, 'SLS', [2, 3, 4], lambda s: f'SLS Aug/Sep Klasse {s}', f'{y}-09-2{rnd.randint(0, 8)}', None, None))
    y = 2026
    p.append(('2025/26', 'HSP', [1], lambda s: 'HSP Mitte Klasse 1 (fiktiv)', f'{y}-02-1{rnd.randint(0, 8)}', hsp_skalen,
              lambda s: 'Mitte Klasse 1 (fiktiv)'))
    p.append(('2025/26', 'SLS', [1, 2, 3, 4], lambda s: f'SLS Apr/Mai Klasse {s}', f'{y}-05-0{rnd.randint(4, 8)}', None, None))
    p.append(('2025/26', 'HSP', [1, 2, 3, 4], lambda s: f'HSP Ende Klasse {s} (fiktiv)', f'{y}-06-1{rnd.randint(0, 8)}', hsp_skalen,
              lambda s: f'Ende Klasse {s} (fiktiv)'))
    p.append(('2025/26', 'STOLLE', [1, 2, 3], lambda s: f'STOLLE Ende Klasse {s}', f'{y}-06-2{rnd.randint(2, 6)}', None, None))
    return p

FACH = {'HSP': 'Deutsch', 'LRP': 'Mathematik', 'SLS': 'Deutsch', 'STOLLE': 'Deutsch'}
BEREICH = {'HSP': 'rs', 'LRP': 'mathe', 'SLS': 'lesen', 'STOLLE': 'lesen'}

def t_wert(kind, bereich, effekt, zeit):
    z = kind[bereich] + kind['trend'] * zeit
    return 50 + 9 * z + effekt + rnd.gauss(0, 3)

def erzeuge():
    klassen = aufbau()
    tests = []
    for sj, verf, stufen, tv, datum, skalen, norm in plan():
        sj_start = int(sj[:4])
        zeit = (sj_start - 2025) + (0.5 if datum[5:7] in ('02', '05', '06') else 0)
        for stufe in stufen:
            for zug in 'abcd':
                kinder = klassen[(sj, stufe, zug)]
                einschulung = sj_start - stufe + 1
                effekt = FEST.get((einschulung, zug), klasseneffekt(einschulung, zug))
                erg = []
                for k in kinder:
                    basis = t_wert(k, BEREICH[verf], effekt, zeit)
                    if verf in ('SLS', 'STOLLE') and rnd.random() < 0.03:
                        sk = 'LQ' if verf == 'SLS' else 'LES'
                        erg.append(dict(kennung=k['kennung'], skala=sk, skala_name='Lesequotient (SLS)' if verf == 'SLS' else 'Leseleistung (STOLLE, PR)',
                                        rw=None, pr=None, tw=None, ks=None, fq=None, hinweis='nicht getestet'))
                        continue
                    if verf == 'SLS':
                        lq = int(round(clamp(100 + 1.5 * (basis - 50), 55, 150)))
                        erg.append(dict(kennung=k['kennung'], skala='LQ', skala_name='Lesequotient (SLS)', rw=lq,
                                        pr=round(phi((lq - 100) / 15) * 100, 1), tw=round(50 + (lq - 100) / 1.5, 1),
                                        ks=band('SLS', lq), fq=None, hinweis=None))
                        continue
                    if verf == 'STOLLE':
                        pr = int(clamp(round(phi((basis - 50) / 10) * 100), 1, 99))
                        t = 50 + 10 * (basis - 50) / 10
                        erg.append(dict(kennung=k['kennung'], skala='LES', skala_name='Leseleistung (STOLLE, PR)', rw=None, pr=pr,
                                        tw=round(clamp(t, 20, 80), 1), ks=band('STOLLE', pr), fq=None, hinweis=None))
                        continue
                    nicht_auswertbar = rnd.random() < 0.015
                    for sk in skalen(stufe):
                        if nicht_auswertbar:
                            erg.append(dict(kennung=k['kennung'], skala=sk, skala_name=SKALEN[sk], rw=None, pr=None, tw=None,
                                            ks=None, fq=None, hinweis='nicht auswertbar'))
                            continue
                        t = clamp(basis + rnd.gauss(0, 5), 20, 80)
                        if verf == 'HSP':
                            t = int(round(t)); hinweis = 'hochgerechnet' if rnd.random() < 0.03 else None
                        else:
                            t = round(t, 1); hinweis = 'Grenzwert (T-Wert nicht genau bestimmbar)' if (t <= 30 or t >= 70) else None
                        erg.append(dict(kennung=k['kennung'], skala=sk, skala_name=SKALEN[sk], rw=None,
                                        pr=int(clamp(round(phi((t - 50) / 10) * 100), 1, 99)), tw=t, ks=None, fq=None, hinweis=hinweis))
                meta = dict(klasse=f'{stufe}{zug}', stufe=stufe, schuljahr=sj, testdatum=datum, testversion=tv(stufe),
                            norm=(norm(stufe) if norm else ('Stufen laut Testvorlage (LQ unter 90 = Risikogruppe)' if verf == 'SLS'
                                  else 'Stufen laut Testvorlage (PR ≤ 24 = Risikogruppe)')),
                            datei=DATEI, verfahren=verf, fach=FACH[verf])
                tests.append({'meta': meta, 'demo': True, 'ergebnisse': erg})
    return tests

def schreibe(tests):
    kopf = ('/* Beispieldaten für den lokalen Modus – vollständig fiktiv, erzeugt mit demo/erzeuge_demodaten.py.\n'
            '   Keine echten Ergebnisse, keine Verlagsnormen oder Rohwerttabellen. */\n')
    (ROOT / 'js' / 'demo-data.js').write_text(kopf + 'window.DEMO_DATA = ' +
        json.dumps(tests, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    spalten = ['verfahren', 'fach', 'testversion', 'klasse', 'stufe', 'schuljahr', 'testdatum', 'norm',
               'kennung', 'skala', 'skala_name', 'rw', 'pr', 'tw', 'ks', 'fq', 'hinweis']
    buf = io.StringIO()
    w = csv.writer(buf, delimiter=';', lineterminator='\n')
    w.writerow(spalten)
    for t in tests:
        m = t['meta']
        for e in t['ergebnisse']:
            row = {**m, **e}
            w.writerow(['' if row.get(s) is None else row[s] for s in spalten])
    (ROOT / 'demo' / CSV_NAME).write_text(buf.getvalue(), encoding='utf-8')

if __name__ == '__main__':
    tests = erzeuge()
    schreibe(tests)
    kinder = {e['kennung'] for t in tests for e in t['ergebnisse']}
    print(f'{len(tests)} Tests, {sum(len(t["ergebnisse"]) for t in tests)} Einzelwerte, {len(kinder)} fiktive Kinder')
