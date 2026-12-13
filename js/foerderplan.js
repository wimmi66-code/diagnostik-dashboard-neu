/* Förderplanvorschlag je Kind (B-25, Pflichtenheft 4.5). Regelbasiert, ohne KI.
   Grundlage ist die Förderempfehlung (js/empfehlung.js): Bereiche mit Förderstufe ab 1, je Bereich die schwächsten
   Teilbereiche des letzten Tests mit Befunden aus den letzten zwei Messzeitpunkten. Höchstens 3 Ziele, Zeitraum 8 Wochen
   (config/kriterien.json, A-11). Reihenfolge: je Runde ein Ziel je Bereich in der Folge Lesen, Rechtschreibung,
   Mathematik, damit Mathematik parallel berücksichtigt wird [ANNAHME A-30]. Der Vorschlag ist ein Entwurf;
   gültig wird ein Plan erst mit der Freigabe durch eine Lehrkraft (B-26). */
(function (root) {
  'use strict';

  const MAX_ZIELE = 3, WOCHEN = 8, MAX_ZIELE_LEHRKRAFT = 5;
  const REIHENFOLGE = ['lesen', 'rs', 'mathe'];
  const STATUS = { entwurf: 'Entwurf', in_bearbeitung: 'in Bearbeitung', freigegeben: 'freigegeben', ueberprueft: 'überprüft', fortgeschrieben: 'fortgeschrieben' };

  function plusTage(iso, n) {
    const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }
  const befundSchluessel = (b) => `${b.test_id}|${b.skala}`;

  function zielAus(k, b) {
    return {
      bereich: b.bereich, kompetenz: null, ziel: k.ziel || '', massnahmen: (k.massnahmen || []).slice(0, 3), material: '',
      befunde: k.befunde.map(x => Object.assign({}, x)),
      begruendung: `${b.bereich}: Förderstufe ${b.stufe} (${b.stufeName}). Förderrichtung „${k.titel}“.`
    };
  }

  /** Vorschlag aus dem Ergebnis von Empfehlung.erstelle. heute: 'JJJJ-MM-TT'. */
  function vorschlag(E, heute, regelversion) {
    const bereiche = REIHENFOLGE.map(k => E.bereiche.find(b => b.key === k)).filter(b => b && b.getestet && b.stufe > 0);
    const ziele = [];
    for (let runde = 0; ziele.length < MAX_ZIELE; runde++) {
      let neu = false;
      for (const b of bereiche) {
        const k = (b.kandidaten || [])[runde];
        if (k && ziele.length < MAX_ZIELE) { ziele.push(zielAus(k, b)); neu = true; }
      }
      if (!neu) break;
    }
    return { kind: E.kennung, version: 1, vorgaenger: null, status: 'entwurf', regelversion,
      beginn: heute, ueberpruefung: plusTage(heute, WOCHEN * 7), ziele };
  }

  /** Förderrichtungen, die im Plan noch nicht vorkommen (zum Ergänzen durch die Lehrkraft). */
  function weitere(E, plan) {
    const belegt = new Set(plan.ziele.flatMap(z => (z.befunde || []).map(befundSchluessel)));
    return E.bereiche.filter(b => b.getestet).flatMap(b => (b.kandidaten || [])
      .filter(k => !belegt.has(befundSchluessel(k.befunde[0])))
      .map(k => ({ b, k })));
  }

  /** Prüft einen Plan vor Speichern oder Freigabe; liefert Fehlertexte. */
  function pruefe(plan, freigabe) {
    const f = [];
    if (!plan.ziele.length) f.push('Der Plan braucht mindestens ein Förderziel.');
    if (plan.ziele.length > MAX_ZIELE_LEHRKRAFT) f.push(`Höchstens ${MAX_ZIELE_LEHRKRAFT} Förderziele.`);
    plan.ziele.forEach((z, i) => {
      if (!String(z.ziel || '').trim()) f.push(`Ziel ${i + 1}: Zielformulierung fehlt.`);
      if (freigabe && !(z.massnahmen || []).some(m => String(m).trim())) f.push(`Ziel ${i + 1}: mindestens eine Maßnahme eintragen.`);
      if (!(z.befunde || []).length) f.push(`Ziel ${i + 1}: kein Befund verknüpft.`);
    });
    if (!plan.beginn || !plan.ueberpruefung || plan.ueberpruefung <= plan.beginn) f.push('Der Überprüfungstermin muss nach dem Beginn liegen.');
    return f;
  }

  /** Neue Version eines freigegebenen Plans als Entwurf. */
  function neueVersion(plan, heute) {
    return { kind: plan.kind, version: (plan.version || 1) + 1, vorgaenger: plan.id, status: 'entwurf', regelversion: plan.regelversion,
      beginn: heute, ueberpruefung: plusTage(heute, WOCHEN * 7),
      ziele: plan.ziele.map(z => ({ bereich: z.bereich, kompetenz: z.kompetenz || null, ziel: z.ziel, massnahmen: (z.massnahmen || []).slice(), material: z.material || '',
        befunde: (z.befunde || []).map(x => Object.assign({}, x)), begruendung: z.begruendung || '' })) };
  }

  const Foerderplan = { vorschlag, weitere, pruefe, neueVersion, zielAus, plusTage, STATUS, MAX_ZIELE, MAX_ZIELE_LEHRKRAFT, WOCHEN };
  root.Foerderplan = Foerderplan;
  if (typeof module !== 'undefined') module.exports = Foerderplan;
})(typeof window !== 'undefined' ? window : globalThis);
