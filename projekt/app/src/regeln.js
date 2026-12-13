// Regel-Engine dfg-nrw (Pflichtenheft 4.2, 4.5). Deterministisch, ohne KI.
// Jede Ausgabe nennt Regel-ID, Regelversion und auslösenden Befund.

const VERGLEICH = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b };

/** Liefert die Risikoregeln, die auf einen Befund zutreffen. */
export function risikoTreffer(befund, regelwerk) {
  return regelwerk.regeln.filter(r =>
    r.verfahren === befund.verfahren &&
    r.bereich === befund.bereich &&
    (!r.teilbereich || r.teilbereich === befund.teilbereich) &&
    r.wertart === befund.wertart &&
    VERGLEICH[r.vergleich](befund.wert, r.schwelle));
}

/** Ampel aus Anteil der Risikogruppe: < 20 % Grün, 20–30 % Gelb, > 30 % Rot. */
export function ampel(anteil, regelwerk) {
  const a = regelwerk.ampel;
  if (anteil < a.gruen_unter) return 'gruen';
  if (anteil <= a.gelb_bis_einschliesslich) return 'gelb';
  return 'rot';
}

/** Risikogruppe einer Klasse in einem Bereich. befunde: [{kind, verfahren, bereich, ...}] */
export function klassenauswertung(kinder, befunde, bereich, regelwerk) {
  const risiko = new Set(befunde.filter(b => b.bereich === bereich && risikoTreffer(b, regelwerk).length).map(b => b.kind));
  const anteil = kinder.length ? risiko.size / kinder.length : 0;
  return { bereich, risikogruppe: [...risiko].sort(), anteil, ampel: ampel(anteil, regelwerk), regelversion: regelwerk.version };
}

/** Kriteriumsorientierte Stufe für eigene Aufgaben. Kein Prozentrang, kein T-Wert. */
export function stufe(geloest, gesamt, kriterien) {
  if (gesamt < kriterien.mindestanzahl_aufgaben_je_kompetenz) return { stufe: 'zu wenige Aufgaben', loesungsquote: null };
  const q = geloest / gesamt;
  const s = kriterien.stufen.find(x => q >= x.min_loesungsquote);
  return { stufe: s.stufe, loesungsquote: q };
}

const BEREICH_PRIO = { Lesen: 1, Rechtschreibung: 2, Sprachgebrauch: 3, Mathematik: 1 };

/**
 * Förderplanvorschlag (Status "entwurf"). Wird erst durch Freigabe einer Lehrkraft wirksam.
 * befunde: alle Befunde des Kindes, jeweils mit id, verfahren, bereich, teilbereich, wertart, wert, datum;
 *          eigene Aufgaben zusätzlich mit kompetenz und stufe.
 * zuordnung: [{verfahren, bereich, teilbereich?, kompetenz}]
 */
export function foerderplanVorschlag({ kind, befunde, regelwerk, kriterien, kompetenzen, zuordnung, massnahmen, jahrgang, beginn }) {
  const bedarf = new Map(); // kompetenz -> [{befund, grund}]
  for (const b of befunde) {
    let komp = null, grund = null;
    if (b.verfahren === 'EIGEN' && b.stufe === 'noch nicht') { komp = b.kompetenz; grund = `Stufe „noch nicht“ (${Math.round(b.wert * 100)} %)`; }
    else {
      const t = risikoTreffer(b, regelwerk);
      if (t.length) {
        const z = zuordnung.find(z => z.verfahren === b.verfahren && z.bereich === b.bereich && (!z.teilbereich || z.teilbereich === b.teilbereich));
        komp = z?.kompetenz ?? null;
        grund = `Regel ${t[0].id}: ${b.wertart} ${b.wert} ${t[0].vergleich} ${t[0].schwelle}`;
      }
    }
    if (!komp || !kompetenzen[komp]) continue; // ohne Zuordnung kein automatisches Ziel
    if (!bedarf.has(komp)) bedarf.set(komp, []);
    bedarf.get(komp).push({ befund: b.id, grund, datum: b.datum });
  }
  const ziele = [...bedarf.entries()]
    .sort(([a], [b]) => (BEREICH_PRIO[kompetenzen[a].bereich] - BEREICH_PRIO[kompetenzen[b].bereich]) || a.localeCompare(b))
    .slice(0, kriterien.foerderplan.max_ziele)
    .map(([komp, begruendung]) => ({
      kompetenz: komp,
      ziel: kompetenzen[komp].foerderziel_vorlage,
      begruendung,
      massnahmen: massnahmen.filter(m => m.kompetenz === komp && m.jahrgang.includes(jahrgang)).slice(0, 3)
        .map(m => ({ id: m.id, beschreibung: m.beschreibung, material: m.material, lizenz: m.lizenz })),
    }));
  const start = new Date(beginn);
  const ende = new Date(start.getTime() + kriterien.foerderplan.zeitraum_wochen * 7 * 864e5);
  const plan = {
    kind, status: 'entwurf', regelversion: regelwerk.version,
    beginn: start.toISOString().slice(0, 10), ueberpruefung: ende.toISOString().slice(0, 10),
    ziele, hinweis: 'Vorschlag. Wird erst nach Prüfung und Freigabe durch die Lehrkraft wirksam.',
  };
  pruefeSperrbegriffe(plan, kriterien);
  return plan;
}

/** Wirft, wenn automatisch erzeugter Text Laufbahn- oder AO-SF-Begriffe enthält (LH 3.3). */
export function pruefeSperrbegriffe(obj, kriterien) {
  const text = JSON.stringify(obj).toLowerCase();
  const treffer = kriterien.foerderplan.sperrbegriffe.filter(w => text.includes(w.toLowerCase()));
  if (treffer.length) throw new Error('Sperrbegriff im Vorschlag: ' + treffer.join(', '));
  return true;
}

/** Freigabe nur, wenn jedes Ziel mit Kompetenzbezug einen Befund nennt. */
export function freigeben(plan, benutzer, jetzt = new Date()) {
  if (!benutzer) throw new Error('Freigabe nur durch angemeldete Lehrkraft');
  for (const z of plan.ziele) if (z.kompetenz && !(z.begruendung?.length)) throw new Error('Förderziel ohne Befund: ' + z.kompetenz);
  return { ...plan, status: 'freigegeben', freigegeben_von: benutzer, freigegeben_am: jetzt.toISOString() };
}
