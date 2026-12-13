/* Export für IServ: füllt die Arbeitsmappe vorlagen/Diagnostik_IServ_leer.xlsx (Blatt „Eingabe“, Spalten A–J)
   mit allen geladenen Tests. Formeln, Diagramme und Formatierung der Vorlage bleiben erhalten,
   IServ Office rechnet beim Öffnen neu (fullCalcOnLoad). Benötigt js/fflate.min.js. */
(function (root) {
  'use strict';
  const VORLAGE = 'vorlagen/Diagnostik_IServ_leer.xlsx';
  const MAX_ZEILEN = 8000;
  const STRAT = ['A', 'O', 'M', 'O+M', 'WÜ'];

  function halbjahr(t) {
    const m = String(t.testdatum || '').match(/^(\d{4})-(\d{2})/);
    if (m) { const mo = +m[2]; return (mo >= 8 || mo === 1) ? 1 : 2; }
    const s = ((t.testversion || '') + ' ' + (t.zeitpunkt || '')).toLowerCase();
    if (/aug|sep|anfang|herbst/.test(s)) return 1;
    if (/mitte|ende|frühjahr|apr|mai/.test(s)) return 2;
    return null;
  }

  /** Tests -> Zeilen [Schuljahr, Halbjahr, Stufe, Klasse, Verfahren, Kennung, T, PR, Roh/LQ, Strategie] */
  function zeilen(tests) {
    const out = [], ohneHj = new Set();
    const sortiert = [...tests].sort((a, b) => String(a.schuljahr).localeCompare(String(b.schuljahr)) ||
      String(a.klasse).localeCompare(String(b.klasse)) || String(a.verfahren).localeCompare(String(b.verfahren)));
    for (const t of sortiert) {
      const v = t.verfahren, hj = halbjahr(t);
      if (!['HSP', 'LRP', 'SLS', 'STOLLE'].includes(v)) continue;
      if (hj == null) ohneHj.add(`${t.klasse} ${v} ${t.schuljahr}`);
      const stufe = t.stufe || parseInt((String(t.klasse).match(/\d+/) || [])[0], 10) || null;
      const je = new Map();
      for (const e of t.ergebnisse || []) { if (!je.has(e.kennung)) je.set(e.kennung, {}); je.get(e.kennung)[e.skala] = e; }
      for (const [kennung, sk] of je) {
        let tw = null, pr = null, roh = null, strat = null;
        if (v === 'HSP' || v === 'LRP') {
          const h = (v === 'HSP' ? ['GT', 'GP'] : ['OV', 'ZV']).map(k => sk[k]).find(e => e && e.tw != null);
          if (!h) continue;
          tw = h.tw; pr = h.pr; roh = h.rw;
          if (v === 'HSP') { const st = STRAT.map(k => sk[k]).filter(e => e && e.tw != null); strat = st.length ? (st.some(e => window.Regeln.trifft('HSP-STR', e.tw)) ? 'ja' : 'nein') : null; }
        } else if (v === 'SLS') { const e = sk.LQ; if (!e || e.rw == null) continue; roh = e.rw; }
        else { const e = sk.LES; if (!e || e.pr == null) continue; pr = e.pr; roh = e.rw; }
        out.push([t.schuljahr, hj, stufe, t.klasse, v, kennung, tw, pr, roh, strat]);
      }
    }
    return { zeilen: out, ohneHalbjahr: [...ohneHj] };
  }

  const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function zelle(ref, stil, wert) {
    if (wert == null || wert === '') return `<c r="${ref}" s="${stil}"/>`;
    if (typeof wert === 'number' && Number.isFinite(wert)) return `<c r="${ref}" s="${stil}"><v>${wert}</v></c>`;
    return `<c r="${ref}" s="${stil}" t="inlineStr"><is><t>${xml(wert)}</t></is></c>`;
  }
  // Wert in eine vorhandene (leere oder gefüllte) Zelle der Vorlage schreiben, Stil bleibt
  function setze(sheet, ref, wert) {
    const re = new RegExp(`<c r="${ref}"( s="\\d+")?[^>]*?(/>|>[\\s\\S]*?</c>)`);
    return sheet.replace(re, (m, s) => zelle(ref, s ? s.match(/\d+/)[0] : 0, wert));
  }
  function blattPfad(dateien, dec, name) {
    const wb = dec(dateien['xl/workbook.xml']), rels = dec(dateien['xl/_rels/workbook.xml.rels']);
    const m = wb.match(new RegExp(`<sheet[^>]*name="${name}"[^>]*r:id="(rId\\d+)"`));
    const t = rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${m[1]}"|Id="${m[1]}"[^>]*Target="([^"]+)"`));
    return (t[1] || t[2]).replace(/^\//, '');
  }

  async function erstelle(tests, notizen) {
    const F = root.fflate; if (!F) throw new Error('Zip-Bibliothek fehlt (js/fflate.min.js).');
    const { zeilen: z, ohneHalbjahr } = zeilen(tests);
    if (!z.length) throw new Error('Keine Ergebnisse für HSP, LRP, SLS oder STOLLE vorhanden.');
    if (z.length > MAX_ZEILEN) throw new Error(`Zu viele Zeilen (${z.length}). Die Vorlage fasst ${MAX_ZEILEN}. Bitte nach Schuljahren aufteilen.`);
    const res = await fetch(VORLAGE, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Vorlage nicht gefunden: ' + VORLAGE);
    const dateien = F.unzipSync(new Uint8Array(await res.arrayBuffer()));
    const dec = (u) => F.strFromU8(u), enc = (s) => F.strToU8(s);

    // Zeilen ab 2 in die Spalten A.. eines Blatts schreiben
    const fuelle = (name, daten, spalten) => {
      const p = blattPfad(dateien, dec, name);
      dateien[p] = enc(dec(dateien[p]).replace(/<row r="(\d+)"([^>]*)>([\s\S]*?)<\/row>/g, (m, nr, attr, inhalt) => {
        const i = +nr - 2; if (i < 0 || i >= daten.length) return m;
        for (let j = 0; j < spalten.length; j++) {
          const ref = spalten[j] + nr;
          inhalt = inhalt.replace(new RegExp(`<c r="${ref}"( s="\\d+")?[^>]*?(/>|>[\\s\\S]*?</c>)`), (mm, st) => zelle(ref, st ? st.match(/\d+/)[0] : 0, daten[i][j]));
        }
        return `<row r="${nr}"${attr}>${inhalt}</row>`;
      }));
    };
    fuelle('Eingabe', z, 'ABCDEFGHIJ');
    // Klassenleitung und Maßnahmen aus dem Jahrgangsspiegel des Dashboards
    const nz = (notizen || []).filter(n => n.klassenleitung || n.text).slice(0, 400)
      .map(n => [n.schuljahr, +n.halbjahr || null, n.klasse ? n.klasse : 'Jg' + n.stufe, n.klassenleitung || null, n.text || null]);
    if (nz.length) fuelle('Notizen', nz, 'ABCDE');

    // Jahrgangsspiegel auf das neueste Schuljahr/Halbjahr stellen
    const neu = z.reduce((a, r) => (String(r[0]) + (r[1] || 0)) > (String(a[0]) + (a[1] || 0)) ? r : a, z[0]);
    const pJ = blattPfad(dateien, dec, 'Jahrgangsspiegel');
    let j = dec(dateien[pJ]);
    j = setze(j, 'B2', neu[0]); if (neu[1]) j = setze(j, 'D2', neu[1]);
    dateien[pJ] = enc(j);

    // Analysen: Schuljahre für den Verlauf (bis zu 6, die neuesten)
    const jahre = [...new Set(z.map(r => r[0]))].sort().slice(-6);
    const pA = blattPfad(dateien, dec, 'Analysen');
    let a = dec(dateien[pA]);
    for (let k = 0; k < 6; k++) a = setze(a, 'A' + (30 + k), jahre[k] || null);
    dateien[pA] = enc(a);

    const blob = new Blob([F.zipSync(dateien, { level: 6 })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    return { blob, anzahl: z.length, notizen: nz.length, ohneHalbjahr, schuljahre: jahre };
  }

  root.IServExport = { zeilen, erstelle, halbjahr };
})(typeof window !== 'undefined' ? window : globalThis);
