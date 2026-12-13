/* Risikoregeln und Ampelgrenzen, versioniert (B-11).
   Die eingebaute Fassung entspricht den Regeln, die das Dashboard bis 12/2026 fest im Code hatte.
   Eine neue Fassung lädt die Schulleitung unter Verwaltung › Risikoregeln als JSON-Datei. */
(function (root) {
  'use strict';

  const STANDARD = {
    version: '2026-12-13.1',
    regeln: [
      { id: 'SLS-LQ', verfahren: 'SLS', bereich: 'Lesen', wertart: 'LQ', vergleich: '<', schwelle: 90 },
      { id: 'STOLLE-PR', verfahren: 'STOLLE', bereich: 'Lesen', wertart: 'PR', vergleich: '<=', schwelle: 24 },
      { id: 'HSP-STR', verfahren: 'HSP', bereich: 'Rechtschreibung', teilbereich: 'Strategie', wertart: 'T', vergleich: '<', schwelle: 40,
        hinweis: 'mindestens eine Strategie (A, O, M, O+M, WÜ)' },
      { id: 'LRP-PR', verfahren: 'LRP', bereich: 'Mathematik', wertart: 'PR', vergleich: '<', schwelle: 15,
        hinweis: 'gilt für alle Mathematiktests mit Prozentrang' },
      { id: 'MATHE-T', verfahren: '*', bereich: 'Mathematik', wertart: 'T', vergleich: '<', schwelle: 39.6,
        hinweis: 'nur wenn kein Prozentrang vorliegt' },
      { id: 'SONST-T', verfahren: '*', bereich: '*', wertart: 'T', vergleich: '<', schwelle: 40,
        hinweis: 'übrige Tests und HSP ohne Strategiewerte' }
    ],
    ampel: { gruen_unter: 0.20, gelb_bis_einschliesslich: 0.30 }
  };
  const PFLICHT = STANDARD.regeln.map(r => r.id);
  const BEREICH = { PR: [0, 100], T: [20, 80], LQ: [40, 160] };
  const VERGLEICH = { '<': (a, b) => a < b, '<=': (a, b) => a <= b };
  const ZEICHEN = { '<': 'unter', '<=': '≤' };

  const kopie = (o) => JSON.parse(JSON.stringify(o));
  let aktiv = Object.assign(kopie(STANDARD), { quelle: 'eingebaut' });

  /** Prüft ein Regelwerk; liefert eine Liste von Fehlern (leer = gültig). */
  function pruefe(rw) {
    const f = [];
    if (!rw || typeof rw !== 'object') return ['Keine gültige Regeldatei.'];
    if (!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(String(rw.version || ''))) f.push('„version“ fehlt oder hat nicht die Form JJJJ-MM-TT.N.');
    const regeln = Array.isArray(rw.regeln) ? rw.regeln : [];
    for (const id of PFLICHT) {
      const r = regeln.find(x => x && x.id === id);
      if (!r) { f.push(`Regel ${id} fehlt.`); continue; }
      const s = STANDARD.regeln.find(x => x.id === id);
      if (r.wertart !== s.wertart) f.push(`${id}: Wertart muss ${s.wertart} sein.`);
      if (!VERGLEICH[r.vergleich]) f.push(`${id}: Vergleich muss „<“ oder „<=“ sein.`);
      const [lo, hi] = BEREICH[s.wertart];
      if (typeof r.schwelle !== 'number' || !(r.schwelle >= lo && r.schwelle <= hi)) f.push(`${id}: Schwelle muss eine Zahl zwischen ${lo} und ${hi} sein.`);
    }
    const a = rw.ampel || {};
    if (!(typeof a.gruen_unter === 'number' && typeof a.gelb_bis_einschliesslich === 'number' &&
          a.gruen_unter > 0 && a.gruen_unter <= a.gelb_bis_einschliesslich && a.gelb_bis_einschliesslich < 1))
      f.push('Ampel: 0 < gruen_unter ≤ gelb_bis_einschliesslich < 1 (Anteile, z. B. 0.2 und 0.3).');
    return f;
  }

  function regel(id) { return aktiv.regeln.find(r => r.id === id) || STANDARD.regeln.find(r => r.id === id); }

  const Regeln = {
    standard: () => kopie(STANDARD),
    aktiv: () => kopie(aktiv),
    version: () => aktiv.version,
    quelle: () => aktiv.quelle,
    pruefe,
    /** Neues Regelwerk aktivieren; wirft bei Fehlern. */
    setze(rw, quelle) {
      const f = pruefe(rw);
      if (f.length) throw new Error('Regeldatei ungültig: ' + f.join(' '));
      aktiv = Object.assign(kopie(rw), { quelle: quelle || 'hochgeladen' });
    },
    zuruecksetzen() { aktiv = Object.assign(kopie(STANDARD), { quelle: 'eingebaut' }); },
    /** Trifft die Regel auf den Wert zu? Fehlender Wert = nein. */
    trifft(id, wert) {
      if (wert == null || wert === '' || Number.isNaN(Number(wert))) return false;
      const r = regel(id);
      return VERGLEICH[r.vergleich](Number(wert), r.schwelle);
    },
    /** Kurztext, z. B. „PR ≤ 24“ oder „LQ unter 90“ */
    text(id) { const r = regel(id); return `${r.wertart} ${ZEICHEN[r.vergleich]} ${String(r.schwelle).replace('.', ',')}`; },
    /** Ampel aus Anteil der Risikogruppe */
    ampel(p) {
      if (p == null) return null;
      const a = aktiv.ampel;
      return p < a.gruen_unter ? 'Grün' : p <= a.gelb_bis_einschliesslich ? 'Gelb' : 'Rot';
    },
    ampelText() {
      const a = aktiv.ampel, pc = (x) => Math.round(x * 100) + ' %';
      return { gruen: 'unter ' + pc(a.gruen_unter), gelb: pc(a.gruen_unter) + ' bis ' + pc(a.gelb_bis_einschliesslich), rot: 'über ' + pc(a.gelb_bis_einschliesslich) };
    },
    /** Anzeige „Regelversion …“ für jede Auswertung */
    label() { return 'Regelversion ' + aktiv.version + (aktiv.quelle === 'eingebaut' ? ' (Standard)' : ''); }
  };

  root.Regeln = Regeln;
  if (typeof module !== 'undefined') module.exports = Regeln;
})(typeof window !== 'undefined' ? window : globalThis);
