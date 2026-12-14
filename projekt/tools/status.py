#!/usr/bin/env python3
"""Projektstatus aus Backlog, Risikoregister und Annahmen (docs/06_ueberwachung.md)."""
from collections import defaultdict
from pathlib import Path

KAP = {f"S{i}": 8 for i in range(1, 18)} | {"S1": 6, "S2": 4, "S8": 4, "S13": 6}
KAPAZITAET = sum(KAP.values())
DOCS = Path(__file__).resolve().parent.parent / "docs"

def tabelle(datei, erste_spalte):
    zeilen = []
    for z in (DOCS / datei).read_text(encoding="utf-8").splitlines():
        if z.startswith(f"| {erste_spalte}"):
            zeilen.append([c.strip() for c in z.strip("|").split("|")])
    return zeilen

def main():
    stories = tabelle("04_backlog.md", "B-")
    sp = defaultdict(lambda: defaultdict(int))
    muss_ges = muss_fertig = 0
    for _id, _epic, _story, prio, punkte, it, status in stories:
        p = int(punkte)
        sp[it][status] += p
        if prio == "M":
            muss_ges += p
            muss_fertig += p if status == "fertig" else 0
    print("Storypoints je Iteration")
    order = sorted(sp, key=lambda s: (s == "–", int(s[1:]) if s[1:].isdigit() else 99))
    for it in order:
        werte = ", ".join(f"{k} {v}" for k, v in sorted(sp[it].items()))
        print(f"  {it:>4}: {sum(sp[it].values()):>3} SP ({werte})")
    geplant = sum(sum(v.values()) for k, v in sp.items() if k[1:].isdigit())
    print(f"In Iterationen geplant: {geplant} SP von {KAPAZITAET} SP Kapazität (1 SP ≈ 2 Std.)")
    for it in order:
        offen = sum(v for k, v in sp[it].items() if k != "fertig")
        if it in KAP and offen > KAP[it] + 1:
            print(f"  WARNUNG {it}: {offen} SP offen > Kapazität {KAP[it]} SP")
        elif it in KAP and sum(sp[it].values()) > KAP[it] + 1:
            print(f"  Hinweis {it}: {sum(sp[it].values())} SP, davon über Kapazität nur bereits erledigte Arbeit")
    print(f"Muss-Fortschritt: {muss_fertig}/{muss_ges} SP ({(muss_fertig/muss_ges*100 if muss_ges else 0):.0f} %)")

    risiken = tabelle("05_risikoregister.md", "R-")
    rot = [r for r in risiken if int(r[5]) >= 6 and r[-1] != "geschlossen"]
    print(f"Rote Risiken (Wert ≥ 6): {len(rot)} – " + ", ".join(r[0] for r in rot))

    annahmen = tabelle("00_annahmen.md", "A-")
    offen = [a[0] for a in annahmen if a[-1] == "offen"]
    infos = tabelle("00_annahmen.md", "I-")
    print(f"Offene Annahmen: {len(offen)} · offene Informationen: {len(infos)}")

if __name__ == "__main__":
    main()
