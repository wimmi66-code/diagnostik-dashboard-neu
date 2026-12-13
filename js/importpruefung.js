/* Importprüfung vor dem Speichern (B-08, Pflichtenheft 4.1): Messzeitpunkt, Kennungen, Wertebereiche, Plausibilität.
   Reine Funktion ohne Seiteneffekte; app.js zeigt das Ergebnis in der Importvorschau an. */
(function (root) {
  'use strict';

  const KENNUNG = /^[A-Za-z0-9_-]{1,32}$/;            // wie Migration 0002 (Tabelle kind)
  const KLASSE = /^[1-4][a-z]$/i;
  const BEREICH = { pr: [0, 100, 'Prozentrang'], tw: [20, 80, 'T-Wert'] };

  function halbjahrVon(datum) {                       // wie js/spiegel.js und SQL halbjahr_von
    const m = +String(datum).slice(5, 7);
    return (m >= 8 || m === 1) ? 1 : 2;
  }
  function schuljahrVon(datum) {
    const j = +String(datum).slice(0, 4), m = +String(datum).slice(5, 7);
    const s = m >= 8 ? j : j - 1;
    return `${s}/${String((s + 1) % 100).padStart(2, '0')}`;
  }
  const datumDe = (d) => d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : '';

  /**
   * @param test   { meta, ergebnisse } aus dem Parser (Metadaten ggf. von Hand ergänzt)
   * @param bestand  gespeicherte Tests, die die Person sehen darf
   * @returns { messzeitpunkt, fehler: [], warnungen: [], hinweise: [], kinder, neu }
   *   fehler blockieren das Speichern, warnungen nicht.
   */
  function pruefe(test, bestand) {
    const m = test.meta || {}, erg = test.ergebnisse || [];
    const fehler = [], warnungen = [], hinweise = [];

    // Pflichtangaben und Messzeitpunkt (LH-A2)
    if (!m.klasse) fehler.push('Klasse fehlt.');
    else if (!KLASSE.test(String(m.klasse).trim())) warnungen.push(`Klasse „${m.klasse}“ hat nicht die Form Jahrgang + Buchstabe (z. B. 3a).`);
    if (!/^\d{4}\/\d{2}$/.test(m.schuljahr || '')) fehler.push('Schuljahr fehlt oder hat nicht die Form 2026/27.');
    if (m.klasse && m.stufe && /^\d/.test(m.klasse) && +String(m.klasse)[0] !== +m.stufe)
      warnungen.push(`Stufe ${m.stufe} passt nicht zur Klasse ${m.klasse}.`);
    let messzeitpunkt = null;
    if (!m.testdatum) warnungen.push('Kein Testdatum: Der Test erhält keinen Messzeitpunkt und fehlt im Verlauf je Kind.');
    else {
      messzeitpunkt = { schuljahr: m.schuljahr, halbjahr: halbjahrVon(m.testdatum), datum: m.testdatum,
        text: `${m.verfahren || 'Test'} · ${halbjahrVon(m.testdatum)}. Halbjahr ${m.schuljahr || '?'} · ${datumDe(m.testdatum)}` };
      if (m.schuljahr && schuljahrVon(m.testdatum) !== m.schuljahr)
        warnungen.push(`Testdatum ${datumDe(m.testdatum)} liegt im Schuljahr ${schuljahrVon(m.testdatum)}, angegeben ist ${m.schuljahr}.`);
      if (new Date(m.testdatum) > new Date(Date.now() + 86400000)) warnungen.push('Testdatum liegt in der Zukunft.');
    }

    // Kennungen
    const kennungen = [...new Set(erg.map(e => String(e.kennung)))];
    const ungueltig = kennungen.filter(k => !KENNUNG.test(k));
    if (ungueltig.length) fehler.push(`${ungueltig.length} Kennung(en) mit unzulässigen Zeichen (erlaubt: Buchstaben, Ziffern, _ und -, höchstens 32 Zeichen). Namen gehören nicht in die Datei.`);
    const doppelt = new Set(), gesehen = new Set();
    erg.forEach(e => { const k = e.kennung + '|' + e.skala; if (gesehen.has(k)) doppelt.add(e.kennung); gesehen.add(k); });
    if (doppelt.size) warnungen.push(`${doppelt.size} Kennung(en) kommen mit derselben Skala mehrfach vor; gespeichert wird nur ein Wert.`);

    const bekannt = new Map();     // kennung -> Set "klasse schuljahr"
    (bestand || []).forEach(t => (t.ergebnisse || []).forEach(e => {
      if (!bekannt.has(e.kennung)) bekannt.set(e.kennung, new Set());
      bekannt.get(e.kennung).add(`${String(t.klasse).toLowerCase()} ${t.schuljahr}`);
    }));
    const neu = kennungen.filter(k => !bekannt.has(k));
    if (bestand && bestand.length) {
      if (neu.length === kennungen.length && kennungen.length) warnungen.push('Keine Kennung ist bisher bekannt. Stimmen Klasse und Schuljahr, und vergibt dieses Verfahren dieselben Kennungen wie die anderen (I-16)?');
      else if (neu.length) hinweise.push(`${neu.length} von ${kennungen.length} Kennungen sind in den sichtbaren Daten neu.`);
      const kl = String(m.klasse || '').toLowerCase();
      const anderswo = kennungen.filter(k => bekannt.has(k) && [...bekannt.get(k)].some(x => x.endsWith(' ' + m.schuljahr) && !x.startsWith(kl + ' ')));
      if (anderswo.length) warnungen.push(`${anderswo.length} Kennung(en) gehören im Schuljahr ${m.schuljahr} schon zu einer anderen Klasse (Klassenwechsel oder Verwechslung?).`);
    }

    // Wertebereiche
    const aus = {};
    erg.forEach(e => {
      for (const [f, [lo, hi]] of Object.entries(BEREICH)) {
        if (e[f] == null || e[f] === '') continue;
        const v = Number(e[f]);
        if (Number.isNaN(v) || v < lo || v > hi) aus[f] = (aus[f] || 0) + 1;
      }
      if (m.verfahren === 'SLS' && e.skala === 'LQ' && e.rw != null && (e.rw < 40 || e.rw > 160)) aus.lq = (aus.lq || 0) + 1;
    });
    Object.entries(aus).forEach(([f, n]) => warnungen.push(`${n} Wert(e) außerhalb des gültigen Bereichs: ${f === 'lq' ? 'Lesequotient 40–160' : `${BEREICH[f][2]} ${BEREICH[f][0]}–${BEREICH[f][1]}`}.`));
    const ohneWert = erg.filter(e => ['rw', 'pr', 'tw', 'ks'].every(f => e[f] == null || e[f] === '')).length;
    if (ohneWert) hinweise.push(`${ohneWert} Einträge ohne Wert (z. B. nicht getestet).`);

    return { messzeitpunkt, fehler, warnungen, hinweise, kinder: kennungen.length, neu: neu.length };
  }

  const ImportPruefung = { pruefe, halbjahrVon, schuljahrVon };
  root.ImportPruefung = ImportPruefung;
  if (typeof module !== 'undefined') module.exports = ImportPruefung;
})(typeof window !== 'undefined' ? window : globalThis);
