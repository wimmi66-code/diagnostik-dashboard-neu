/* Fallbesprechung (B-45): Regeln ohne Oberfläche. Gleiche Prüfungen wie Migration 0004 in der Datenbank.
   Nur Rollen, keine Namen. Stufe 3 erst nach dokumentierter Fallbesprechung für denselben Bereich (höchstens 90 Tage alt, A-31). */
(function (root) {
  'use strict';
  const ROLLEN = [['klassenleitung', 'Klassenleitung'], ['fachlehrkraft', 'Fachlehrkraft'], ['foerderlehrkraft', 'Förderlehrkraft'],
    ['sonderpaedagogik', 'Sonderpädagogik'], ['schulleitung', 'Schulleitung'], ['schulsozialarbeit', 'Schulsozialarbeit'], ['eltern', 'Eltern']];
  const BEREICHE = ['Lesen', 'Rechtschreibung', 'Mathematik'];
  const TAGE = 90;
  const ANREDE = /(Frau|Herr|Fr\.|Hr\.)\s*[A-ZÄÖÜ]/;
  const rolle = (r) => (ROLLEN.find(x => x[0] === r) || [r, r])[1];
  const tageZwischen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  /** Liefert eine Liste von Fehlertexten; leer = in Ordnung. heute als 'JJJJ-MM-TT'. */
  function pruefe(f, heute) {
    const fe = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.datum || '')) fe.push('Datum fehlt.');
    else if (f.datum > heute) fe.push('Das Datum liegt in der Zukunft.');
    const b = f.beteiligte || [];
    if (b.length < 2) fe.push('Mindestens zwei beteiligte Rollen ankreuzen.');
    if (b.some(r => !ROLLEN.some(x => x[0] === r))) fe.push('Unbekannte Rolle.');
    if ((f.bereiche || []).some(x => !BEREICHE.includes(x))) fe.push('Unbekannter Bereich.');
    const t = (f.beschluss || '').trim();
    if (t.length < 10) fe.push('Beschluss in mindestens 10 Zeichen festhalten.');
    if (t.length > 2000) fe.push('Beschluss höchstens 2000 Zeichen.');
    if (ANREDE.test(t)) fe.push('Bitte keine Namen eintragen (z. B. „Frau …“), nur Rollen.');
    if (f.naechster_termin && f.datum && f.naechster_termin <= f.datum) fe.push('Der nächste Termin muss nach der Fallbesprechung liegen.');
    return fe;
  }

  /** Jüngste Fallbesprechung, die Stufe 3 für den Bereich trägt, oder null. */
  function basisStufe3(faelle, bereich, heute) {
    return (faelle || []).filter(f => (f.bereiche || []).includes(bereich) && f.datum <= heute && tageZwischen(f.datum, heute) <= TAGE)
      .sort((a, b) => String(b.datum).localeCompare(String(a.datum)))[0] || null;
  }

  const Fall = { ROLLEN, BEREICHE, TAGE, rolle, pruefe, basisStufe3 };
  root.Fall = Fall;
  if (typeof module !== 'undefined') module.exports = Fall;
})(typeof window !== 'undefined' ? window : globalThis);
