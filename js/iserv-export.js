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

  /** B-14: Verlauf je Kennung (eine Zeile je Kennung, Verfahren und Halbjahr), aus den Zeilen des Blatts „Eingabe“ */
  function verlauf(z, tests) {
    const fach = new Map(tests.map(t => [t.verfahren, t.fach]));
    return z.map(r => [r[5], fach.get(r[4]) || null, r[4], r[0], r[1], r[3], r[6], r[7], r[8]])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'de', { numeric: true }) || String(a[2]).localeCompare(String(b[2])) ||
        String(a[3]).localeCompare(String(b[3])) || (a[4] || 0) - (b[4] || 0));
  }
  /** B-14, LH-C4: nur freigegebene Förderpläne (freigegeben_am gesetzt), je Ziel eine Zeile */
  function planZeilen(plaene) {
    const d = (x) => x ? String(x).slice(0, 10) : null;
    const STATUS = { freigegeben: 'freigegeben', ueberprueft: 'überprüft', fortgeschrieben: 'fortgeschrieben' };
    const out = [];
    for (const p of [...(plaene || [])].filter(p => p.freigegeben_am)
      .sort((a, b) => String(a.kind).localeCompare(String(b.kind), 'de', { numeric: true }) || a.version - b.version)) {
      const ziele = p.ziele && p.ziele.length ? p.ziele : [{}];
      ziele.forEach((z, i) => out.push([p.kind, p.version, STATUS[p.status] || p.status, d(p.beginn), d(p.ueberpruefung), d(p.freigegeben_am),
        z.ziel ? i + 1 : null, z.bereich || null, z.ziel || null, (z.massnahmen || []).join('; ') || null, z.begruendung || null]));
    }
    return out;
  }
  const SPALTE = (n) => String.fromCharCode(65 + n);
  /** Neues Blatt am Ende der Mappe; Kopfzeile im Stil der Kopfzeile von „Eingabe“, erste Zeile fixiert */
  function neuesBlatt(dateien, dec, enc, name, kopf, daten, breiten, kopfStil) {
    const nr = Object.keys(dateien).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).map(n => +n.match(/(\d+)\.xml$/)[1]).reduce((a, b) => Math.max(a, b), 0) + 1;
    const zeile = (r, werte, stil) => `<row r="${r}">${werte.map((w, j) => zelle(SPALTE(j) + r, stil, w)).join('')}</row>`;
    dateien[`xl/worksheets/sheet${nr}.xml`] = enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      `<cols>${breiten.map((b, j) => `<col min="${j + 1}" max="${j + 1}" width="${b}" customWidth="1"/>`).join('')}</cols>` +
      `<sheetData>${zeile(1, kopf, kopfStil)}${daten.map((r, i) => zeile(i + 2, r, 0)).join('')}</sheetData></worksheet>`);
    let wb = dec(dateien['xl/workbook.xml']), rels = dec(dateien['xl/_rels/workbook.xml.rels']), ct = dec(dateien['[Content_Types].xml']);
    const ids = [...rels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]), rid = 'rId' + (Math.max(0, ...ids) + 1);
    const sid = Math.max(0, ...[...wb.matchAll(/sheetId="(\d+)"/g)].map(m => +m[1])) + 1;
    wb = wb.replace('</sheets>', `<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${xml(name)}" sheetId="${sid}" state="visible" r:id="${rid}"/></sheets>`);
    rels = rels.replace('</Relationships>', `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet${nr}.xml" Id="${rid}"/></Relationships>`);
    ct = ct.replace('</Types>', `<Override PartName="/xl/worksheets/sheet${nr}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
    dateien['xl/workbook.xml'] = enc(wb); dateien['xl/_rels/workbook.xml.rels'] = enc(rels); dateien['[Content_Types].xml'] = enc(ct);
  }

  async function erstelle(tests, notizen, plaene) {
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
    const pE = blattPfad(dateien, dec, 'Eingabe');
    const kopfStil = ((dec(dateien[pE]).match(/<c r="A1" s="(\d+)"/) || [])[1]) || 0;
    const vz = verlauf(z, tests);
    neuesBlatt(dateien, dec, enc, 'Verlauf', ['Kennung', 'Fach', 'Verfahren', 'Schuljahr', 'Halbjahr', 'Klasse', 'T-Wert', 'Prozentrang', 'Rohwert/LQ'], vz, [12, 14, 11, 11, 9, 8, 9, 11, 11], kopfStil);
    const pz = planZeilen(plaene);
    neuesBlatt(dateien, dec, enc, 'Förderpläne', ['Kennung', 'Version', 'Status', 'Beginn', 'Überprüfung', 'Freigegeben am', 'Ziel Nr.', 'Bereich', 'Förderziel', 'Maßnahmen', 'Befundbezug'],
      pz.length ? pz : [['Keine freigegebenen Förderpläne.']], [12, 8, 13, 11, 11, 14, 8, 15, 50, 50, 50], kopfStil);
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
    return { blob, anzahl: z.length, notizen: nz.length, ohneHalbjahr, schuljahre: jahre, verlauf: vz.length, plaene: new Set(pz.map(r => r[0] + '/' + r[1])).size };
  }

  root.IServExport = { zeilen, erstelle, halbjahr, verlauf, planZeilen };
})(typeof window !== 'undefined' ? window : globalThis);
