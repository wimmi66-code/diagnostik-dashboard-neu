/* Schuljahreswechsel und Löschfrist (B-30, B-31; Migration 0006). Reine Funktionen, gleiche Regeln wie in der Datenbank.
   Die App entscheidet nichts über den Bildungsgang: Alle Kinder rücken einen Jahrgang auf, Ausnahmen legt die Schulleitung fest (A-35). */
(function (root) {
  'use strict';
  const SJ = /^(\d{4})\/(\d{2})$/;

  /** '2026/27' → '2027/28'; null bei ungültiger Angabe */
  function naechstes(sj) {
    const m = SJ.exec(String(sj || '')); if (!m) return null;
    const j = +m[1] + 1; return j + '/' + String(j + 1).slice(2);
  }
  /** Schuljahresende 31.07. (A-27) */
  function ende(sj) { const m = SJ.exec(String(sj || '')); return m ? (+m[1] + 1) + '-07-31' : null; }
  /** Schuljahr eines Datums: '2026-12-14' → '2026/27' (Beginn 01.08.) */
  function aktuell(heute) { const d = String(heute).slice(0, 10), j = +d.slice(0, 4) - (d.slice(5) < '08-01' ? 1 : 0); return j + '/' + String(j + 1).slice(2); }
  /** Ausgangsjahr des Wechsels: Schuljahr von heute minus 3 Monaten (bis 31.10. das gerade beendete, danach das laufende), wie in 0006 */
  function ausgangsjahr(heute) { const d = new Date(String(heute).slice(0, 10) + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 3); return aktuell(d.toISOString()); }
  /** Löschgrenze (A-14, wie loesch_grenze() in 0006): fällig ist jeder Abgang bis einschließlich dieses Datums,
      also nach Ende des Schuljahrs, das auf den Abgang folgt. '2026-12-14' → '2025-07-31' */
  function loeschGrenze(heute) {
    const d = String(heute).slice(0, 10), j = +d.slice(0, 4);
    return (d > j + '-07-31' ? j - 1 : j - 2) + '-07-31';
  }
  /** Tag, ab dem die Grenze um ein Jahr weiterrückt: '2026-12-14' → '2027-08-01' */
  function naechsterStichtag(heute) {
    const d = String(heute).slice(0, 10), j = +d.slice(0, 4);
    return (d > j + '-07-31' ? j + 1 : j) + '-08-01';
  }

  /** Aktuelle Klasse je Kennung wie aktuelle_klasse() in 0006: jüngstes Schuljahr, darin der jüngste Eintrag aus Test oder Festlegung.
      tests: [{ schuljahr, klasse, testdatum, importiert_am, ergebnisse: [{ kennung }] }]; zuordnungen: [{ kind, schuljahr, klasse, gesetzt_am }] */
  function aktuelleKlassen(tests, zuordnungen) {
    const m = new Map();
    const nimm = (k, sj, kl, zp) => {
      const a = m.get(k), z = String(zp || '');
      if (!a || sj > a.schuljahr || (sj === a.schuljahr && z > a.zp)) m.set(k, { schuljahr: sj, klasse: String(kl).toLowerCase(), zp: z });
    };
    for (const t of tests || []) {
      const zp = t.testdatum || t.importiert_am || '';
      const ks = new Set((t.ergebnisse || []).map(e => e.kennung));
      ks.forEach(k => nimm(k, t.schuljahr, t.klasse, zp));
    }
    for (const z of zuordnungen || []) nimm(z.kind, z.schuljahr, z.klasse, z.gesetzt_am || '9999');
    return m;
  }

  /** Plan des Wechsels von → nach. aktuell: Map aus aktuelleKlassen; abgang: Set der Kennungen mit Abgangsdatum.
      Liefert Zählung wie schuljahreswechsel() in 0006 und die einzelnen Schritte. */
  function wechsel(klassen, abgang, ausnahmen, von, nach, heute) {
    if (!SJ.test(von) || naechstes(von) !== nach) throw new Error(`Schuljahr ${nach} folgt nicht auf ${von}.`);
    if (heute && von !== ausgangsjahr(heute)) throw new Error(`Der Wechsel geht derzeit nur aus dem Schuljahr ${ausgangsjahr(heute)}, nicht aus ${von}.`);
    const aus = new Set(ausnahmen || []), r = { von, nach, aufruecken: 0, abgang: 0, abgang_datum: ende(von), ausnahmen: 0, unklar: 0, klassen: [], schritte: [] };
    const kennungen = [...klassen.keys()].sort();
    for (const k of kennungen) {
      const a = klassen.get(k);
      if (a.schuljahr !== von || (abgang && abgang.has(k))) continue;
      if (aus.has(k)) { r.ausnahmen++; continue; }
      if (/^4/.test(a.klasse)) { r.abgang++; r.schritte.push({ kind: k, abgang: r.abgang_datum }); continue; }
      if (!/^[1-3][a-z0-9]{0,4}$/.test(a.klasse)) { r.unklar++; continue; }
      const neu = (+a.klasse[0] + 1) + a.klasse.slice(1), b = a.klasse + ' → ' + neu;
      r.aufruecken++; r.schritte.push({ kind: k, klasse: neu });
      if (r.klassen.length < 16 && !r.klassen.includes(b)) r.klassen.push(b);
    }
    return r;
  }

  /** Ausnahmen aus einem Textfeld: Kennungen, getrennt durch Leerzeichen, Komma, Semikolon oder Zeilenumbruch */
  function kennungenAus(text) { return [...new Set(String(text || '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean))]; }

  const API = { naechstes, ende, aktuell, ausgangsjahr, loeschGrenze, naechsterStichtag, aktuelleKlassen, wechsel, kennungenAus };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Schuljahr = API;
})(typeof window !== 'undefined' ? window : globalThis);
