/* Diagnostik-Dashboard – Oberfläche */
(function () {
  'use strict';

  /* Beispieldaten (ca. 1 MB) nur bei Bedarf laden: im Online-Betrieb nie (B-40). */
  function demoDatenLaden() {
    if (window.DEMO_DATA) return Promise.resolve(window.DEMO_DATA);
    return new Promise((ok, fehler) => {
      const s = document.createElement('script');
      s.src = 'js/demo-data.js';
      s.onload = () => ok(window.DEMO_DATA || []);
      s.onerror = () => fehler(new Error('Beispieldaten konnten nicht geladen werden.'));
      document.head.appendChild(s);
    });
  }
  const P = window.KlettParser, S = window.Store;
  const ROLLEN = { leitung: 'Schulleitung', lehrkraft: 'Lehrkraft', fachkonferenz: 'Fachkonferenz' };   // B-06; fachkonferenz erst mit Migration 0002
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 1) => v == null || Number.isNaN(v) ? '–' : Number(v).toLocaleString('de-DE', { maximumFractionDigits: d });
  const pct = (v) => v == null ? '–' : Math.round(v * 100) + ' %';
  const datum = (iso) => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('de-DE') : '–';

  /* ================= Fachlogik ================= */
  const BAENDER = [
    { k: 'du', name: 'deutlich unterdurchschnittlich', kurz: 'T < 35' },
    { k: 'u', name: 'unterdurchschnittlich', kurz: 'T 35–39' },
    { k: 'd', name: 'durchschnittlich', kurz: 'T 40–60' },
    { k: 'ue', name: 'überdurchschnittlich', kurz: 'T > 60' }
  ];
  // Prozentrang -> T-Wert (Normalverteilung), falls nur PR vorliegt
  function prToT(pr) {
    if (pr == null) return null;
    const p = Math.min(Math.max(pr / 100, 0.001), 0.999);
    // Acklam-Näherung der Normalquantilfunktion
    const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
    const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
    const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
    const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    let q, z;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); z = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); z = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { q = p - 0.5; const r = q * q; z = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    return 50 + 10 * z;
  }
  const tWert = (e) => e.tw != null ? Number(e.tw) : prToT(e.pr == null ? null : Number(e.pr));
  function band(e) {
    const t = tWert(e);
    if (t == null) return 'na';
    return t < 35 ? 'du' : t < 40 ? 'u' : t <= 60 ? 'd' : 'ue';
  }
  const foerder = (e) => { const b = band(e); return b === 'du' || b === 'u'; };
  /* Ampel (B-58): drei Zustände mit Farbe, Form und Wort; Grenzen wie die Bänder (T 35, T 40) */
  const AMPEL = { rot: { wort: 'Fördern', form: '■' }, gelb: { wort: 'Beobachten', form: '▲' }, gruen: { wort: 'Im Plan', form: '●' } };
  const AMPEL_RANG = { rot: 3, gelb: 2, gruen: 1 };
  const ampelVonBand = (b) => b === 'du' ? 'rot' : b === 'u' ? 'gelb' : (b === 'd' || b === 'ue') ? 'gruen' : null;
  const ampelVon = (e) => e ? ampelVonBand(band(e)) : null;
  const ampelChip = (a, tip) => a ? `<span class="ampel ${a}"${tip ? ` data-tip="${tip}"` : ''}><i aria-hidden="true">${AMPEL[a].form}</i>${AMPEL[a].wort}</span>` : '<span class="muted">–</span>';
  const schlimmste = (liste) => liste.filter(Boolean).sort((a, b) => AMPEL_RANG[b] - AMPEL_RANG[a])[0] || null;
  function quantil(arr, q) {
    const s = arr.filter(v => v != null).sort((a, b) => a - b);
    if (!s.length) return null;
    const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }
  function skalen(test) {
    const seen = []; for (const e of test.ergebnisse) if (!seen.includes(e.skala)) seen.push(e.skala);
    return seen;
  }
  const skalaName = (test, sk) => (test.ergebnisse.find(e => e.skala === sk) || {}).skala_name || P.SKALEN[sk] || sk;
  function hauptskala(test) {
    const sk = skalen(test);
    for (const h of (P.HAUPTSKALA[test.verfahren] || [])) if (sk.includes(h)) return h;
    // Skalen ohne T-Wert (z. B. ÜOE) nicht als Hauptskala
    return sk.find(s => test.ergebnisse.some(e => e.skala === s && tWert(e) != null)) || sk[0];
  }
  function statistik(rows) {
    const gueltig = rows.filter(e => tWert(e) != null);
    const ts = gueltig.map(tWert);
    const counts = { du: 0, u: 0, d: 0, ue: 0 };
    gueltig.forEach(e => counts[band(e)]++);
    const n = gueltig.length;
    return {
      n, nGesamt: rows.length, counts,
      median: quantil(ts, 0.5), q1: quantil(ts, 0.25), q3: quantil(ts, 0.75),
      anteilFoerder: n ? (counts.du + counts.u) / n : null
    };
  }
  const erg = (test, sk) => test.ergebnisse.filter(e => e.skala === sk);
  const kennungen = (test) => [...new Set(test.ergebnisse.map(e => e.kennung))];
  const sjStart = (sj) => parseInt(String(sj).slice(0, 4), 10);
  const jahrgang = (t) => sjStart(t.schuljahr) - (t.stufe || 1) + 1;   // Einschulungsjahr
  const zug = (t) => (String(t.klasse).match(/[a-zA-Z]+$/) || [''])[0].toLowerCase();
  const testLabel = (t) => `${t.klasse} · ${t.testversion || t.verfahren} · ${t.schuljahr}${t.testdatum ? ' · ' + datum(t.testdatum) : ''}`;
  const sortTests = (a, b) => (b.schuljahr || '').localeCompare(a.schuljahr || '') || (a.stufe - b.stufe) ||
    String(a.klasse).localeCompare(String(b.klasse), 'de', { numeric: true }) || String(a.testdatum || '').localeCompare(String(b.testdatum || ''));

  /* ================= Zustand ================= */
  const state = { tests: [], session: null, filter: { schuljahr: '', fach: '' }, view: 'overview',
    klasseTest: null, klasseWert: 'tw', kind: { kennung: null, klasse: null, teile: false }, stufe: { stufe: null, version: null, skala: null }, jg: { jahrgang: null } };

  const gefiltert = () => state.tests.filter(t =>
    (!state.filter.schuljahr || t.schuljahr === state.filter.schuljahr) && (!state.filter.fach || t.fach === state.filter.fach)).sort(sortTests);

  /* ================= Tooltip ================= */
  const tip = $('#tooltip');
  function showTip(ev, html) {
    tip.innerHTML = html; tip.style.opacity = 1;
    const x = Math.min(ev.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    const y = Math.max(8, ev.clientY - tip.offsetHeight - 10);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('pointermove', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-tip]');
    if (el) showTip(ev, el.getAttribute('data-tip')); else tip.style.opacity = 0;
  });
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest && ev.target.closest('[data-tip]');
    if (el) showTip(ev, el.getAttribute('data-tip'));
  });

  /* ================= Bausteine ================= */
  function legendeBaender() {
    return `<div class="legend">${BAENDER.map(b => `<span><i class="dot ${b.k}"></i>${AMPEL[ampelVonBand(b.k)].wort}: ${b.name} (${b.kurz})</span>`).join('')}</div>`;
  }
  function stackBar(st) {
    if (!st.n) return '<span class="muted small">keine auswertbaren Werte</span>';
    return `<div class="stack" role="img" aria-label="Verteilung">${BAENDER.map(b => {
      const c = st.counts[b.k]; if (!c) return '';
      return `<span class="${b.k}" style="flex:${c}" data-tip="${esc(b.name)}: ${c} von ${st.n} (${pct(c / st.n)})"></span>`;
    }).join('')}</div>`;
  }
  function wertZelle(e, wert = 'tw') {
    if (!e) return '<span class="muted">–</span>';
    const b = band(e);
    let v = wert === 'pr' ? e.pr : wert === 'rw' ? e.rw : wert === 'ks' ? e.ks : tWert(e);
    const shown = wert === 'ks' ? (v || '–') : fmt(v);
    const t = tWert(e);
    const tipTxt = `${esc(e.skala_name || e.skala)}<br>T-Wert ${fmt(t)} · PR ${fmt(e.pr)} · RW ${fmt(e.rw)}${e.ks ? ' · KS ' + esc(e.ks) : ''}${e.fq != null ? ' · gFQ ' + fmt(e.fq) + ' %' : ''}${e.hinweis ? '<br><i>' + esc(e.hinweis) + '</i>' : ''}${e.tw == null && t != null ? '<br><i>T-Wert aus PR geschätzt</i>' : ''}${UMR[e.skala] ? '<br><i>' + UMR[e.skala].kurz + '</i>' : ''}`;
    return `<span class="cell" data-tip="${tipTxt}"><i class="dot ${b}"></i>${shown}${e.hinweis ? '<span class="flag">*</span>' : ''}</span>`;
  }

  /** Punktdiagramm: Median (Punkt) + mittlere 50 % (Linie), Normbereich T 40–60 hinterlegt */
  function dotChart(rows, opts = {}) {
    const w = Math.max(300, Math.round(opts.w || 640));
    const lw = Math.min(opts.labelWidth || 120, Math.round(w * 0.4)), rh = 30, top = 24, h = top + rows.length * rh + 8;
    const x0 = lw + 8, x1 = w - 16, lo = 20, hi = 80;
    const X = (t) => x0 + (Math.min(Math.max(t, lo), hi) - lo) / (hi - lo) * (x1 - x0);
    let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(opts.title || 'Diagramm')}">`;
    s += `<rect class="normband" x="${X(40)}" y="${top - 6}" width="${X(60) - X(40)}" height="${h - top}" />`;
    s += '<g class="grid">';
    for (let t = lo; t <= hi; t += 10) s += `<line x1="${X(t)}" x2="${X(t)}" y1="${top - 6}" y2="${h - 2}" /><text x="${X(t)}" y="12" text-anchor="middle">${t}</text>`;
    s += '</g>';
    s += `<line class="base" x1="${X(50)}" x2="${X(50)}" y1="${top - 6}" y2="${h - 2}" stroke-dasharray="3 3" />`;
    rows.forEach((r, i) => {
      const cy = top + i * rh + rh / 2;
      s += `<text class="lbl" x="${lw}" y="${cy + 4}" text-anchor="end">${esc(r.label)}</text>`;
      if (r.median == null) { s += `<text x="${x0 + 4}" y="${cy + 4}">keine Werte</text>`; return; }
      const col = r.color || 'var(--s1)';
      if (r.q1 != null && r.q3 != null) s += `<line x1="${X(r.q1)}" x2="${X(r.q3)}" y1="${cy}" y2="${cy}" stroke="${col}" stroke-width="3" stroke-linecap="round" opacity="0.55" />`;
      s += `<circle cx="${X(r.median)}" cy="${cy}" r="6" fill="${col}" stroke="var(--surface)" stroke-width="2" />`;
      s += `<rect class="hit" x="${x0}" y="${cy - rh / 2}" width="${x1 - x0}" height="${rh}" data-tip="${esc(r.tip || '')}" />`;
    });
    return s + '</svg>';
  }

  /** Liniendiagramm für Jahrgangsverlauf */
  function lineChart(xLabels, series, cw) {
    const w = Math.max(300, Math.round(cw || 640)), h = 260, l = 40, r = 16, t = 16, b = 46, lo = 20, hi = 80;
    const n = xLabels.length;
    const pad = n > 1 ? Math.min(70, (w - l - r) / (2 * n)) : 0;
    const X = (i) => n === 1 ? (l + w - r) / 2 : l + pad + i * (w - l - r - 2 * pad) / (n - 1);
    const Y = (v) => t + (hi - Math.min(Math.max(v, lo), hi)) / (hi - lo) * (h - t - b);
    let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verlauf">`;
    s += `<rect class="normband" x="${l}" y="${Y(60)}" width="${w - l - r}" height="${Y(40) - Y(60)}" />`;
    s += '<g class="grid">';
    for (let v = lo; v <= hi; v += 10) s += `<line x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" /><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    s += '</g>';
    xLabels.forEach((lab, i) => {
      const parts = lab.split('\n');
      parts.forEach((p, k) => { s += `<text x="${X(i)}" y="${h - b + 18 + k * 13}" text-anchor="middle">${esc(p)}</text>`; });
    });
    series.forEach(se => {
      const off = (series.indexOf(se) - (series.length - 1) / 2) * 7;   // leichte Versetzung gegen Überdeckung
      const pts = se.values.map((v, i) => v == null ? null : [X(i) + off, Y(v.median), v]).filter(Boolean);
      if (pts.length > 1) s += `<polyline fill="none" stroke="${se.color}" stroke-width="2" points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" />`;
      pts.forEach(p => {
        s += `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${se.color}" stroke="var(--surface)" stroke-width="2" />`;
        s += `<circle class="hit" cx="${p[0]}" cy="${p[1]}" r="14" data-tip="${esc(se.name)}<br>${esc(p[2].tip)}" />`;
      });
    });
    return s + '</svg>';
  }

  /** Verlauf eines Kindes in einem Bereich (B-12): Zeitachse nach Testdatum, T-Werte 20–80.
      series: [{ name, color, haupt, punkte: [{ datum, t, tip, umgerechnet }] }] */
  function verlaufChart(series, cw) {
    const w = Math.max(300, Math.round(cw || 560)), h = 240, l = 40, r = 20, t = 14, b = 34, lo = 20, hi = 80;
    const ms = (d) => new Date(d + 'T00:00:00').getTime();
    const daten = [...new Set(series.flatMap(s => s.punkte.map(p => p.datum)))].sort();
    if (!daten.length) return '<p class="muted small">Keine T-Werte vorhanden.</p>';
    const d0 = ms(daten[0]), d1 = ms(daten[daten.length - 1]), span = Math.max(d1 - d0, 1);
    const pad = 28;
    const X = (d) => daten.length === 1 ? (l + w - r) / 2 : l + pad + (ms(d) - d0) / span * (w - l - r - 2 * pad);
    const Y = (v) => t + (hi - Math.min(Math.max(v, lo), hi)) / (hi - lo) * (h - t - b);
    let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Verlauf T-Werte">`;
    s += `<rect class="normband" x="${l}" y="${Y(60)}" width="${w - l - r}" height="${Y(40) - Y(60)}" />`;
    s += '<g class="grid">';
    for (let v = lo; v <= hi; v += 10) s += `<line x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" /><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    s += '</g>';
    s += `<line x1="${l}" x2="${w - r}" y1="${Y(40)}" y2="${Y(40)}" stroke="var(--b-du)" stroke-dasharray="4 3" opacity="0.7" />`;
    let letztesX = -99;
    daten.forEach(d => { const x = X(d); if (x - letztesX < 40) return; letztesX = x;
      s += `<text x="${x}" y="${h - b + 16}" text-anchor="middle">${d.slice(8, 10)}.${d.slice(5, 7)}.</text><text x="${x}" y="${h - b + 29}" text-anchor="middle">${d.slice(0, 4)}</text>`; });
    for (const se of series.filter(x => !x.haupt).concat(series.filter(x => x.haupt))) {
      const pts = se.punkte.slice().sort((a, b) => a.datum.localeCompare(b.datum)).map(p => [X(p.datum), Y(p.t), p]);
      const sw = se.haupt ? 2.5 : 1.5, op = se.haupt ? 1 : 0.75;
      if (pts.length > 1) s += `<polyline fill="none" stroke="${se.color}" stroke-width="${sw}" opacity="${op}" ${se.haupt ? '' : 'stroke-dasharray="5 3"'} points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" />`;
      pts.forEach(p => {
        s += p[2].umgerechnet ? `<circle cx="${p[0]}" cy="${p[1]}" r="${se.haupt ? 5 : 4}" fill="var(--surface)" stroke="${se.color}" stroke-width="2" />`
          : `<circle cx="${p[0]}" cy="${p[1]}" r="${se.haupt ? 5 : 4}" fill="${se.color}" stroke="var(--surface)" stroke-width="2" opacity="${op}" />`;
        s += `<circle class="hit" cx="${p[0]}" cy="${p[1]}" r="12" data-tip="${esc(se.name)}<br>${p[2].tip}" />`;
      });
    }
    return s + '</svg>';
  }

  /** sortierbare Tabelle */
  function tabelle(container, cols, rows, opts = {}) {
    let sortKey = opts.sortKey || null, dir = opts.dir || 1;
    function draw() {
      const data = rows.slice();
      if (sortKey) {
        const c = cols.find(c => c.key === sortKey);
        data.sort((a, b) => {
          const va = c.sort ? c.sort(a) : a[sortKey], vb = c.sort ? c.sort(b) : b[sortKey];
          if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
          return (typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'de', { numeric: true })) * dir;
        });
      }
      container.innerHTML = `<div class="table-wrap"><table><thead><tr>${cols.map(c =>
        `<th class="${c.sortable === false ? '' : 'sortable'} ${c.r ? 'r' : ''} ${c.key === sortKey ? (dir > 0 ? 'sort-asc' : 'sort-desc') : ''} ${c.sticky ? 'sticky-col' : ''}" data-k="${c.key}">${c.label}</th>`).join('')}</tr></thead>
        <tbody>${data.map((r, i) => `<tr class="${opts.onRow ? 'clickable' : ''}" data-i="${rows.indexOf(r)}">${cols.map(c =>
          `<td class="${c.r ? 'r num' : ''} ${c.sticky ? 'sticky-col' : ''}">${c.html ? c.html(r) : esc(r[c.key] ?? '–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      $$('th.sortable', container).forEach(th => th.onclick = () => {
        const k = th.dataset.k; if (sortKey === k) dir = -dir; else { sortKey = k; dir = 1; } draw();
      });
      if (opts.onRow) $$('tbody tr', container).forEach(tr => tr.onclick = (ev) => {
        if (ev.target.closest('button,select,input,a')) return;
        opts.onRow(rows[+tr.dataset.i]);
      });
    }
    draw();
  }
  function leer(text) { return `<div class="card empty">${text}</div>`; }
  const farbe = (i) => `var(--s${(i % 8) + 1})`;

  /* ================= Filter ================= */
  function renderFilter() {
    const sjs = [...new Set(state.tests.map(t => t.schuljahr))].sort().reverse();
    const faecher = [...new Set(state.tests.map(t => t.fach))].sort();
    $('#f-schuljahr').innerHTML = '<option value="">Alle Schuljahre</option>' + sjs.map(s => `<option ${s === state.filter.schuljahr ? 'selected' : ''}>${esc(s)}</option>`).join('');
    $('#f-fach').innerHTML = '<option value="">Alle Fächer</option>' + faecher.map(s => `<option ${s === state.filter.fach ? 'selected' : ''}>${esc(s)}</option>`).join('');
  }
  $('#f-schuljahr').onchange = (e) => { state.filter.schuljahr = e.target.value; renderAll(); };
  $('#f-fach').onchange = (e) => { state.filter.fach = e.target.value; renderAll(); };

  /* ================= Überblick ================= */
  function renderOverview() {
    const el = $('#view-overview'); const tests = gefiltert();
    if (!state.tests.length) {
      el.innerHTML = leer(S.online && state.session && state.session.rolle === 'fachkonferenz'
        ? 'Die Rolle Fachkonferenz pflegt Kompetenzmodell und Maßnahmenkatalog und sieht keine Ergebnisse einzelner Kinder.'
        : S.online && state.session && state.session.rolle !== 'leitung'
        ? 'Ihnen sind noch keine Klassen zugeordnet oder es wurden noch keine Tests importiert.'
        : 'Noch keine Daten. Importieren Sie eine Klett-Auswertung (PDF) im Reiter <b>Import</b>' + (S.online ? '.' : ' oder laden Sie dort die Beispieldaten.'));
      return;
    }
    let schueler = 0, foerderHaupt = 0, gueltigHaupt = 0;
    const klassen = new Set(), proKlasse = new Map();
    tests.forEach(t => {
      const kk = t.schuljahr + '|' + t.klasse;
      klassen.add(kk);
      const n = kennungen(t).length;
      schueler += n;
      proKlasse.set(kk, Math.max(proKlasse.get(kk) || 0, n));   // Klassengröße = größter Test der Klasse
      const st = statistik(erg(t, hauptskala(t)));
      foerderHaupt += st.counts.du + st.counts.u; gueltigHaupt += st.n;
    });
    el.innerHTML = `
      <div class="grid tiles">
        <div class="card tile"><div class="label">Testdurchführungen</div><div class="value">${tests.length}</div><div class="sub">${[...new Set(tests.map(t => t.verfahren))].join(', ') || '–'}</div></div>
        <div class="card tile"><div class="label">Klassen</div><div class="value">${klassen.size}</div><div class="sub">in ${new Set(tests.map(t => t.schuljahr)).size} Schuljahr(en)</div></div>
        ${(() => { const nSj = new Set(tests.map(t => t.schuljahr)).size, kinder = [...proKlasse.values()].reduce((a, b) => a + b, 0);
          return nSj > 1
            ? `<div class="card tile"><div class="label">Kinder je Schuljahr</div><div class="value">${Math.round(kinder / nSj)}</div><div class="sub">Durchschnitt über ${nSj} Schuljahre (${kinder} insgesamt)</div></div>`
            : `<div class="card tile"><div class="label">Kinder</div><div class="value">${kinder}</div><div class="sub">Summe der Klassengrößen</div></div>`; })()}
        <div class="card tile"><div class="label">Einzelergebnisse</div><div class="value">${schueler.toLocaleString('de-DE')}</div><div class="sub">jedes Kind zählt einmal pro Test</div></div>
        <div class="card tile"><div class="label">Förderbedarf (Hauptskala)</div><div class="value">${gueltigHaupt ? pct(foerderHaupt / gueltigHaupt) : '–'}</div><div class="sub">${foerderHaupt.toLocaleString('de-DE')} von ${gueltigHaupt.toLocaleString('de-DE')} Testergebnissen unter T 40</div></div>
      </div>
      <div class="card">
        <div class="card-head"><h2>Alle Testdurchführungen</h2><span class="muted small">Zeile antippen öffnet die Klassenansicht</span></div>
        ${legendeBaender()}
        <div id="ov-table" style="margin-top:10px"></div>
      </div>`;
    const rows = tests.map(t => {
      const hs = hauptskala(t), st = statistik(erg(t, hs));
      return { t, klasse: t.klasse, stufe: t.stufe, fach: t.fach, version: t.testversion || t.verfahren, sj: t.schuljahr,
        datum: t.testdatum, hs: skalaName(t, hs), n: st.n, nG: kennungen(t).length, median: st.median, foerder: st.anteilFoerder, st };
    });
    tabelle($('#ov-table'), [
      { key: 'klasse', label: 'Klasse', html: r => `<b>${esc(r.klasse)}</b>${r.t.demo ? ' <span class="badge">Beispiel</span>' : ''}` },
      { key: 'sj', label: 'Schuljahr' },
      { key: 'fach', label: 'Fach' },
      { key: 'version', label: 'Test' },
      { key: 'datum', label: 'Datum', html: r => datum(r.datum) },
      { key: 'n', label: 'n', r: true, html: r => `${r.n}<span class="muted">/${r.nG}</span>` },
      { key: 'hs', label: 'Hauptskala' },
      { key: 'median', label: 'Median T', r: true, html: r => fmt(r.median) },
      { key: 'foerder', label: 'Förderbedarf', r: true, html: r => pct(r.foerder) },
      { key: 'vert', label: 'Verteilung', sortable: false, html: r => stackBar(r.st) }
    ], rows, { onRow: r => { state.klasseTest = r.t.id; zeige('klasse'); } });
  }

  /* ================= Klasse ================= */
  function renderKlasse() {
    const el = $('#view-klasse'); const tests = gefiltert();
    if (!tests.length) { el.innerHTML = leer('Keine Tests im aktuellen Filter.'); return; }
    let t = tests.find(x => x.id === state.klasseTest) || tests[0];
    state.klasseTest = t.id;
    const sks = skalen(t);
    const stats = sks.map(sk => ({ sk, name: skalaName(t, sk), st: statistik(erg(t, sk)) }));
    el.innerHTML = `
      <div class="filters">
        <div class="field" style="flex:1;min-width:220px"><label for="k-test">Test</label>
          <select id="k-test">${tests.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(testLabel(x))}</option>`).join('')}</select></div>
      </div>
      ${klassenAmpel(t, sks)}
      ${risikoEntwicklung(t)}
      <details class="k-zahlen" id="k-zahlen" ${state.klasseZahlen ? 'open' : ''}><summary class="btn">Zahlen zeigen: Klassenprofil, T-Werte, Export</summary>
      <div class="filters" style="margin-top:12px">
        <div class="field"><label>Wert in der Tabelle</label>
          <select id="k-wert">${(t.verfahren === 'SLS' ? [['tw', 'T-Wert'], ['rw', 'Lesequotient'], ['pr', 'Prozentrang'], ['ks', 'Leistungsstufe']]
            : [['tw', 'T-Wert'], ['pr', 'Prozentrang'], ['rw', 'Rohwert']].concat(t.verfahren === 'HSP' ? [['ks', 'Kompetenzstufe']] : t.verfahren === 'STOLLE' ? [['ks', 'Leistungsstufe']] : []))
            .map(([v, l]) => `<option value="${v}" ${v === state.klasseWert ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <button class="btn" id="k-csv">CSV exportieren</button>
        <button class="btn" id="k-print" onclick="window.print()">Drucken</button>
      </div>
      <div class="card">
        <div class="card-head"><h2>Klasse ${esc(t.klasse)} · ${esc(t.testversion || t.verfahren)}</h2>
          <span class="muted small">${esc(t.fach)} · ${esc(t.schuljahr)} · ${datum(t.testdatum)} · Norm: ${esc(t.norm || '–')}</span></div>
        <div class="grid two">
          <div><h3 style="margin-bottom:6px">Klassenprofil</h3>
            <p class="muted small" style="margin:0 0 6px">Punkt = Median der Klasse, Linie = mittlere 50 % der Kinder, grau = Normbereich T 40–60.</p>
            <div id="k-profil"></div>
          </div>
          <div><h3 style="margin-bottom:6px">Verteilung je Bereich</h3>
            <div id="k-skalen"></div>
            <div style="margin-top:8px">${legendeBaender()}</div>
          </div>
        </div>
      </div>
      ${umrechnungsHinweis(t)}
      ${leseVerlauf(t)}
      <div class="card">
        <div class="card-head"><h2>Einzelergebnisse</h2><span class="muted small">Spaltenkopf sortiert · Zeile antippen: Kinderprofil · * = Hinweis (hochgerechnet, Grenzwert oder nicht auswertbar)</span></div>
        <div id="k-matrix"></div>
      </div></details>`;
    const kp = $('#k-profil');
    const profil = () => kp.innerHTML = dotChart(stats.filter(s => s.st.n).map(s => ({ label: s.name, median: s.st.median, q1: s.st.q1, q3: s.st.q3, color: 'var(--s1)',
      tip: `${esc(s.name)}<br>Median T ${fmt(s.st.median)} · mittlere 50 %: ${fmt(s.st.q1)}–${fmt(s.st.q3)}<br>n = ${s.st.n}` })), { labelWidth: 170, title: 'Klassenprofil', w: kp.clientWidth });
    if (state.klasseZahlen) profil();
    $('#k-zahlen').ontoggle = (e) => { state.klasseZahlen = e.target.open; if (e.target.open) profil(); };
    $$('[data-k-kind]').forEach(x => x.onclick = () => oeffneProfil(x.dataset.kKind));
    tabelle($('#k-skalen'), [
      { key: 'name', label: 'Bereich' },
      { key: 'n', label: 'n', r: true, html: r => r.st.n },
      { key: 'med', label: 'Median T', r: true, html: r => fmt(r.st.median) },
      { key: 'f', label: 'Förderbedarf', r: true, html: r => pct(r.st.anteilFoerder) },
      { key: 'v', label: 'Verteilung', sortable: false, html: r => stackBar(r.st) }
    ], stats.map(s => Object.assign(s, { n: s.st.n, med: s.st.median, f: s.st.anteilFoerder })));

    const rows = kennungen(t).map(k => {
      const r = { kennung: k, werte: {} };
      t.ergebnisse.filter(e => e.kennung === k).forEach(e => r.werte[e.skala] = e);
      r.anzFoerder = Object.values(r.werte).filter(foerder).length;
      return r;
    });
    const w = state.klasseWert;
    tabelle($('#k-matrix'), [
      { key: 'kennung', label: 'Kennung', sticky: true, html: r => `<b>${esc(r.kennung)}</b>` },
      ...sks.map(sk => ({ key: sk, label: esc(sk), r: true, html: r => wertZelle(r.werte[sk], w),
        sort: r => { const e = r.werte[sk]; if (!e) return null; return w === 'tw' ? tWert(e) : w === 'ks' ? e.ks : e[w]; } })),
      { key: 'anzFoerder', label: 'Bereiche < T40', r: true, html: r => r.anzFoerder ? `<b>${r.anzFoerder}</b>` : '0' }
    ], rows, { sortKey: hauptskala(t), dir: 1, onRow: r => oeffneProfil(r.kennung) });

    $('#k-test').onchange = (e) => { state.klasseTest = +e.target.value || e.target.value; renderKlasse(); };
    $$('[data-entw]').forEach(x => x.onchange = () => { state.entw = { test: t.id, von: $('#k-entw-von').value, bis: $('#k-entw-bis').value }; renderKlasse(); });
    $$('[data-entw-kind]').forEach(x => x.onclick = () => oeffneProfil(x.dataset.entwKind));
    $('#k-wert').onchange = (e) => { state.klasseWert = e.target.value; renderKlasse(); };
    $('#k-csv').onclick = () => {
      const kopf = ['Kennung', ...sks.flatMap(sk => [sk + '_RW', sk + '_PR', sk + '_T', sk + '_KS', sk + '_Hinweis'])];
      const lines = [kopf.join(';')].concat(rows.map(r => [r.kennung, ...sks.flatMap(sk => {
        const e = r.werte[sk] || {}; return [e.rw, e.pr, e.tw, e.ks, e.hinweis].map(v => v == null ? '' : String(v).replace('.', ','));
      })].join(';')));
      download(`${t.klasse}_${t.verfahren}_${t.schuljahr.replace('/', '-')}.csv`, '﻿' + lines.join('\n'), 'text/csv');
    };
  }

  /** Klassenansicht zuerst als Ampel (B-60): ein Kind zählt nach seinem schwächsten Bereich */
  function klassenAmpel(t, sks) {
    const kinder = kennungen(t).map(k => {
      const werte = {}; t.ergebnisse.filter(e => e.kennung === k).forEach(e => werte[e.skala] = e);
      const je = Object.fromEntries(sks.map(sk => [sk, ampelVon(werte[sk])]));
      return { k, je, a: schlimmste(Object.values(je)), rot: Object.values(je).filter(x => x === 'rot').length };
    });
    const n = (a) => kinder.filter(x => x.a === a).length;
    const ohne = kinder.filter(x => !x.a);
    const auff = kinder.filter(x => x.a === 'rot' || x.a === 'gelb').sort((x, y) => AMPEL_RANG[y.a] - AMPEL_RANG[x.a] || y.rot - x.rot || x.k.localeCompare(y.k, 'de', { numeric: true }));
    const gruen = kinder.filter(x => x.a === 'gruen').map(x => x.k).sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    const kachel = (a, txt) => `<div class="ampel-kachel ${a}"><div class="ak-wort"><i aria-hidden="true">${AMPEL[a].form}</i>${AMPEL[a].wort}</div><div class="ak-zahl">${n(a)} ${n(a) === 1 ? 'Kind' : 'Kinder'}</div><div class="ak-txt">${txt}</div></div>`;
    return `<div class="card" id="k-ampel">
      <div class="card-head"><h2>Klasse ${esc(t.klasse)} · ${esc(t.fach)}: ${kinder.length - ohne.length} Kinder mit Ergebnis</h2>
        <span class="muted small">${esc(t.testversion || t.verfahren)} vom ${datum(t.testdatum)} · Vorschlag aus Testergebnissen, keine Diagnose · ein Kind zählt nach seinem schwächsten Bereich</span></div>
      <div class="ampel-kacheln">${kachel('rot', 'mindestens ein Bereich deutlich unter dem Durchschnitt (T unter 35)')}${kachel('gelb', 'mindestens ein Bereich knapp unter dem Durchschnitt (T 35 bis 39)')}${kachel('gruen', 'alle Bereiche im oder über dem Durchschnitt (T ab 40)')}</div>
      ${auff.length ? `<h3 class="k-ampel-h">Kinder, die Förderung brauchen oder beobachtet werden sollten</h3>
      <div class="table-wrap"><table class="k-ampel-tab"><thead><tr><th>Kind</th>${sks.map(sk => `<th>${esc(skalaName(t, sk))}</th>`).join('')}<th></th></tr></thead>
        <tbody>${auff.map(x => `<tr><td><b>${esc(x.k)}</b></td>${sks.map(sk => `<td>${ampelChip(x.je[sk])}</td>`).join('')}<td class="r"><button class="btn" type="button" data-k-kind="${esc(x.k)}">Öffnen ›</button></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="msg">Kein Kind braucht nach diesem Test Förderung.</p>'}
      ${gruen.length ? `<p class="muted small" style="margin:10px 0 0">Im Plan: ${gruen.map(esc).join(', ')}</p>` : ''}
      ${ohne.length ? `<p class="muted small" style="margin:4px 0 0">Ohne auswertbaren Wert: ${ohne.map(x => esc(x.k)).join(', ')}</p>` : ''}
    </div>`;
  }

  /* Umrechnung der Lesetests in T-Werte (für die Vergleichbarkeit mit HSP/LRP) */
  const UMR = {
    LQ: { kurz: 'T-Wert umgerechnet aus dem Lesequotienten: T = 50 + (LQ − 100) / 1,5', test: 'SLS', formel: 'T = 50 + (LQ − 100) / 1,5', grenze: 'T 40 entspricht etwa LQ 85', get vorlage() { return window.Regeln.text('SLS-LQ'); } },
    LES: { kurz: 'T-Wert umgerechnet aus dem Prozentrang (Normalverteilung)', test: 'STOLLE', formel: 'Prozentrang über die Normalverteilung in T-Werte übertragen', grenze: 'T 40 entspricht etwa PR 16', get vorlage() { return window.Regeln.text('STOLLE-PR'); } }
  };
  function umrechnungsHinweis(t) {
    const u = UMR[hauptskala(t)]; if (!u) return '';
    return `<div class="msg small"><b>Hinweis zur Umrechnung:</b> Die ${u.test}-Ergebnisse wurden in T-Werte umgerechnet (${u.formel}), damit sie mit HSP und LRP vergleichbar sind.
      Klassenprofil, Einzelergebnisse und Förderliste nutzen deshalb die gemeinsame Grenze T 40; ${u.grenze}.
      Die Einstufung laut Testvorlage (Risikogruppe ${u.vorlage}) zeigen „Leistungsstufen im Verlauf“ und der Jahrgangsspiegel.</div>`;
  }

  /** B-13: Risikogruppe derselben Kinder zu zwei Zeitpunkten (gleicher Bereich, Regeln wie im Jahrgangsspiegel) */
  const BER_NAME = { lesen: 'Lesen', rs: 'Rechtschreibung', mathe: 'Mathematik' };
  function risikoEntwicklung(t) {
    const SP = window.Spiegel; if (!SP || !SP.risikoMenge) return '';
    const b = SP.bereichVon(t); if (!b) return '';
    const kinder = new Set(kennungen(t));
    const reihe = state.tests.filter(x => SP.bereichVon(x) === b && kennungen(x).some(k => kinder.has(k)))
      .sort((x, y) => String(x.testdatum || x.schuljahr).localeCompare(String(y.testdatum || y.schuljahr)) || String(x.id).localeCompare(String(y.id)));
    const kopf = `<div class="card-head"><h2>Entwicklung der Risikogruppe · ${BER_NAME[b]}</h2><span class="muted small">dieselben Kinder zu zwei Zeitpunkten · ${esc(window.Regeln.label())}</span></div>`;
    if (reihe.length < 2) return `<div class="card">${kopf}<p class="muted small">Der Vergleich erscheint, sobald Kinder dieser Klasse in diesem Bereich ein zweites Mal getestet wurden.</p></div>`;
    const e = state.entw && state.entw.test === t.id ? state.entw : {};
    const finde = (id, ersatz) => reihe.find(x => String(x.id) === String(id)) || ersatz;
    let von = finde(e.von, reihe[0]), bis = finde(e.bis, t.id === reihe[0].id ? reihe[reihe.length - 1] : t);
    if (von.id === bis.id) bis = reihe.find(x => x.id !== von.id);
    const a = SP.risikoMenge(CTX, von, b), z = SP.risikoMenge(CTX, bis, b);
    const ra = new Set(a.risiko), rz = new Set(z.risiko), ga = new Set(a.getestet), gz = new Set(z.getestet);
    const beide = [...ga].filter(k => gz.has(k));
    const gruppe = (f) => beide.filter(f).sort((x, y) => x.localeCompare(y, 'de', { numeric: true }));
    const raus = gruppe(k => ra.has(k) && !rz.has(k)), neu = gruppe(k => !ra.has(k) && rz.has(k)), bleibt = gruppe(k => ra.has(k) && rz.has(k));
    const anteil = (m) => m.getestet.length ? m.risiko.length / m.getestet.length : null;
    const zeile = (m, x) => `<td>${esc(testLabel(x))}</td><td class="r">${m.getestet.length}</td><td class="r">${m.risiko.length}</td><td class="r">${pct(anteil(m))}</td><td>${esc(window.Regeln.ampel(anteil(m)) || '–')}</td>`;
    const knoepfe = (l) => l.length ? l.map(k => `<button class="btn small" type="button" data-entw-kind="${esc(k)}">${esc(k)}</button>`).join(' ') : '<span class="muted">keine</span>';
    const wahl = (id, sel) => `<select id="${id}" data-entw>${reihe.map(x => `<option value="${esc(String(x.id))}" ${x.id === sel.id ? 'selected' : ''}>${esc(testLabel(x))}</option>`).join('')}</select>`;
    return `<div class="card">${kopf}
      <div class="filters" style="margin-bottom:10px">
        <div class="field" style="flex:1;min-width:220px"><label for="k-entw-von">Zeitpunkt 1</label>${wahl('k-entw-von', von)}</div>
        <div class="field" style="flex:1;min-width:220px"><label for="k-entw-bis">Zeitpunkt 2</label>${wahl('k-entw-bis', bis)}</div>
      </div>
      <div class="table-wrap"><table class="small"><thead><tr><th></th><th>Test</th><th class="r">getestet</th><th class="r">Risikogruppe</th><th class="r">Anteil</th><th>Ampel</th></tr></thead>
        <tbody><tr><td>1</td>${zeile(a, von)}</tr><tr><td>2</td>${zeile(z, bis)}</tr></tbody></table></div>
      <p class="small" style="margin:10px 0 4px">Zu beiden Zeitpunkten getestet: ${beide.length} Kinder.</p>
      <p class="small" style="margin:4px 0"><b>Nicht mehr in der Risikogruppe (${raus.length}):</b> ${knoepfe(raus)}</p>
      <p class="small" style="margin:4px 0"><b>Weiterhin in der Risikogruppe (${bleibt.length}):</b> ${knoepfe(bleibt)}</p>
      <p class="small" style="margin:4px 0"><b>Neu in der Risikogruppe (${neu.length}):</b> ${knoepfe(neu)}</p>
      <p class="muted small" style="margin:8px 0 0">Verschiedene Tests messen Verschiedenes. Ein Wechsel der Gruppe ist ein Anlass zum Hinsehen, kein Befund.</p>
    </div>`;
  }

  /** Leistungsstufen der Testvorlage im Verlauf (gleicher Jahrgang und Zug) */
  function leseVerlauf(t) {
    const B = LT()[t.verfahren]; if (!B) return '';
    const hj = (x) => window.Spiegel ? window.Spiegel.halbjahrVon(x) : 1;
    const reihe = state.tests.filter(x => x.verfahren === t.verfahren && jahrgang(x) === jahrgang(t) && zug(x) === zug(t))
      .sort((a, b) => a.schuljahr.localeCompare(b.schuljahr) || hj(a) - hj(b));
    const zp = (x) => (x.testversion || '').replace(/^(STOLLE|SLS)\s*/, '').replace(/\s*Klasse\s*\d+$/, '') + (x.verfahren === 'SLS' ? ` Kl. ${x.stufe}` : '');
    const n = (x) => x.ergebnisse.filter(e => e.ks).length;
    return `<div class="card">
      <div class="card-head"><h2>Leistungsstufen ${esc(t.verfahren)} im Verlauf</h2><span class="muted small">Zug ${esc(zug(t).toUpperCase())}, Einschulung ${jahrgang(t)} · Stufen laut Testvorlage · Risikogruppe: ${esc(B.risikoText)} · ${esc(window.Regeln.label())}</span></div>
      <div class="table-wrap"><table class="spiegel"><thead><tr><th>Leistungsstufe</th>${reihe.map(x => `<th class="r gs ${x.id === t.id ? 'aktuell' : ''}">${esc(zp(x))}<br><span class="muted">${esc(x.klasse)} · ${esc(x.schuljahr)}</span></th>`).join('')}</tr></thead>
      <tbody>${B.baender.map(([, lab, name], i) => `<tr><td><b>${esc(lab)}</b> ${esc(name)}</td>${reihe.map(x => {
        const c = x.ergebnisse.filter(e => e.ks === name).length, N = n(x);
        const risk = B.risiko(x.verfahren === 'SLS' ? { rw: B.baender[i][0] === -Infinity ? 0 : B.baender[i][0] } : { pr: B.baender[i][0] });
        return `<td class="r num gs ${x.id === t.id ? 'aktuell' : ''}">${c ? `<b>${c}</b> <span class="muted">(${pct(c / N)})</span>` : '<span class="muted">–</span>'}${risk && c ? ' <i class="dot du" title="Risikogruppe"></i>' : ''}</td>`;
      }).join('')}</tr>`).join('')}
      <tr class="sum"><td>Getestete Kinder</td>${reihe.map(x => `<td class="r num gs">${n(x)}</td>`).join('')}</tr></tbody></table></div>
      ${reihe.length < 2 ? '<p class="muted small" style="margin:8px 0 0">Weitere Spalten erscheinen, sobald derselbe Zug zu späteren Zeitpunkten getestet wurde.</p>' : ''}
    </div>`;
  }

  /* ================= Stufenvergleich ================= */
  function renderStufe() {
    const el = $('#view-stufe');
    const basis = gefiltert();
    if (!basis.length) { el.innerHTML = leer('Keine Tests im aktuellen Filter.'); return; }
    const sjs = [...new Set(basis.map(t => t.schuljahr))].sort().reverse();
    const sj = state.stufe.sj && sjs.includes(state.stufe.sj) ? state.stufe.sj : sjs[0];
    const imSj = basis.filter(t => t.schuljahr === sj);
    const stufen = [...new Set(imSj.map(t => t.stufe))].sort((a, b) => a - b);
    const stufe = stufen.includes(state.stufe.stufe) ? state.stufe.stufe : stufen[0];
    const inStufe = imSj.filter(t => t.stufe === stufe);
    const versionen = [...new Set(inStufe.map(t => t.testversion || t.verfahren))];
    const version = versionen.includes(state.stufe.version) ? state.stufe.version : versionen[0];
    const klassen = inStufe.filter(t => (t.testversion || t.verfahren) === version).sort(sortTests);
    const sks = [...new Set(klassen.flatMap(skalen))].filter(sk => klassen.some(t => erg(t, sk).some(e => tWert(e) != null)));
    const skala = sks.includes(state.stufe.skala) ? state.stufe.skala : (klassen[0] ? hauptskala(klassen[0]) : sks[0]);
    Object.assign(state.stufe, { sj, stufe, version, skala });
    const name = klassen[0] ? skalaName(klassen[0], skala) : skala;

    el.innerHTML = `
      <div class="filters">
        <div class="field"><label>Schuljahr</label><select id="s-sj">${sjs.map(s => `<option ${s === sj ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
        <div class="field"><label>Klassenstufe</label><select id="s-stufe">${stufen.map(s => `<option value="${s}" ${s === stufe ? 'selected' : ''}>Stufe ${s}</option>`).join('')}</select></div>
        <div class="field" style="min-width:200px"><label>Test</label><select id="s-version">${versionen.map(v => `<option ${v === version ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      </div>
      <div class="chips" id="s-skalen">${sks.map(sk => `<button class="chip" aria-pressed="${sk === skala}" data-sk="${esc(sk)}">${esc(klassen[0] ? skalaName(klassen[0], sk) : sk)}</button>`).join('')}</div>
      ${klassen.length < 2 ? `<div class="msg">In Stufe ${stufe} liegt für diesen Test bisher nur ${klassen.length} Klasse vor. Der Vergleich füllt sich, sobald weitere Parallelklassen importiert sind.</div>` : ''}
      <div class="grid two">
        <div class="card"><div class="card-head"><h2>${esc(name)}: Median je Klasse</h2></div>
          <p class="muted small" style="margin:0 0 6px">Punkt = Median, Linie = mittlere 50 %, grau = Normbereich T 40–60.</p>
          <div id="s-dots"></div>
        </div>
        <div class="card"><div class="card-head"><h2>${esc(name)}: Verteilung je Klasse</h2></div>
          <div id="s-vert"></div><div style="margin-top:8px">${legendeBaender()}</div></div>
      </div>
      <div class="card"><div class="card-head"><h2>Alle Bereiche im Vergleich</h2><span class="muted small">Median T-Wert · in Klammern Anteil mit Förderbedarf</span></div>
        <div id="s-matrix"></div></div>`;

    const sd = $('#s-dots');
    sd.innerHTML = dotChart(klassen.map((t, i) => { const st = statistik(erg(t, skala)); return { label: 'Klasse ' + t.klasse, median: st.median, q1: st.q1, q3: st.q3, color: farbe(i),
      tip: `Klasse ${esc(t.klasse)}<br>Median T ${fmt(st.median)} · mittlere 50 %: ${fmt(st.q1)}–${fmt(st.q3)}<br>Förderbedarf ${pct(st.anteilFoerder)} (n = ${st.n})` }; }), { labelWidth: 90, title: 'Median je Klasse', w: sd.clientWidth });
    tabelle($('#s-vert'), [
      { key: 'klasse', label: 'Klasse', html: r => `<b>${esc(r.klasse)}</b>` },
      { key: 'n', label: 'n', r: true },
      { key: 'f', label: 'Förderbedarf', r: true, html: r => pct(r.f) },
      { key: 'v', label: 'Verteilung', sortable: false, html: r => stackBar(r.st) }
    ], klassen.map(t => { const st = statistik(erg(t, skala)); return { klasse: t.klasse, n: st.n, f: st.anteilFoerder, st }; }));

    const mrows = klassen.map(t => { const r = { klasse: t.klasse, t }; sks.forEach(sk => r[sk] = statistik(erg(t, sk))); return r; });
    const gesamt = { klasse: 'Stufe gesamt' };
    sks.forEach(sk => gesamt[sk] = statistik(klassen.flatMap(t => erg(t, sk))));
    tabelle($('#s-matrix'), [
      { key: 'klasse', label: 'Klasse', sticky: true, html: r => `<b>${esc(r.klasse)}</b>` },
      ...sks.map(sk => ({ key: sk, label: esc(sk), r: true, sort: r => r[sk].median,
        html: r => { const st = r[sk]; if (!st.n) return '–'; const b = band({ tw: st.median });
          return `<span class="cell" data-tip="${esc(skalaName(klassen[0], sk))}<br>Median T ${fmt(st.median)}<br>Förderbedarf ${pct(st.anteilFoerder)} (n = ${st.n})"><i class="dot ${b}"></i>${fmt(st.median)} <span class="muted">(${pct(st.anteilFoerder)})</span></span>`; } }))
    ], mrows.concat(klassen.length > 1 ? [gesamt] : []));

    $('#s-sj').onchange = e => { state.stufe.sj = e.target.value; renderStufe(); };
    $('#s-stufe').onchange = e => { state.stufe.stufe = +e.target.value; renderStufe(); };
    $('#s-version').onchange = e => { state.stufe.version = e.target.value; renderStufe(); };
    $$('#s-skalen .chip').forEach(b => b.onclick = () => { state.stufe.skala = b.dataset.sk; renderStufe(); });
  }

  /* ================= Jahrgang ================= */
  function renderJahrgang() {
    const el = $('#view-jahrgang');
    const basis = state.tests.filter(t => !state.filter.fach || t.fach === state.filter.fach);
    if (!basis.length) { el.innerHTML = leer('Keine Tests vorhanden.'); return; }
    const jgs = [...new Set(basis.map(jahrgang))].sort().reverse();
    const jg = jgs.includes(state.jg.jahrgang) ? state.jg.jahrgang : jgs[0];
    state.jg.jahrgang = jg;
    const tests = basis.filter(t => jahrgang(t) === jg);
    const zuege = [...new Set(tests.map(zug))].sort();
    const BER = { rs: 'Deutsch: Rechtschreibung', lesen: 'Deutsch: Lesen', mathe: 'Mathematik' };
    const bereichName = (t) => { const b = window.Spiegel ? window.Spiegel.bereichVon(t) : null; return BER[b] || t.fach; };
    const faecher = [...new Set(tests.map(bereichName))].sort((a, b) => Object.values(BER).indexOf(a) - Object.values(BER).indexOf(b));
    el.innerHTML = `
      <div class="filters">
        <div class="field"><label>Einschulungsjahrgang</label><select id="j-jg">${jgs.map(j => `<option value="${j}" ${j === jg ? 'selected' : ''}>Einschulung ${j}/${String((j + 1) % 100).padStart(2, '0')}</option>`).join('')}</select></div>
      </div>
      <div class="msg small">Ein Jahrgang umfasst alle Klassen, die im selben Schuljahr eingeschult wurden (z. B. 1d im Schuljahr 2024/25 und 3d im Schuljahr 2026/27). Die Kennungen sind je Test verschieden, der Verlauf vergleicht deshalb Klassenmediane der Hauptskala.</div>
      ${faecher.map((f, i) => `<div class="card" id="j-${i}"></div>`).join('')}`;
    faecher.forEach(f => {
      const tf = tests.filter(t => bereichName(t) === f).sort((a, b) => (a.testdatum || a.schuljahr).localeCompare(b.testdatum || b.schuljahr));
      // Zeitpunkte = Testversion + Schuljahr
      const punkte = []; tf.forEach(t => { const k = t.schuljahr + '|' + (t.testversion || t.verfahren); if (!punkte.includes(k)) punkte.push(k); });
      const series = zuege.map((z, i) => ({ name: 'Zug ' + z.toUpperCase(), color: farbe(i), values: punkte.map(p => {
        const t = tf.find(t => zug(t) === z && t.schuljahr + '|' + (t.testversion || t.verfahren) === p); if (!t) return null;
        const hs = hauptskala(t), st = statistik(erg(t, hs)); if (st.median == null) return null;
        return { median: st.median, tip: `Klasse ${t.klasse} · ${t.testversion || t.verfahren}<br>${skalaName(t, hs)}: Median T ${fmt(st.median)}<br>Förderbedarf ${pct(st.anteilFoerder)}` };
      }) })).filter(s => s.values.some(Boolean));
      const labels = punkte.map(p => { const [sj, v] = p.split('|'); return v + '\n' + sj; });
      const box = $(`#j-${faecher.indexOf(f)}`);
      box.innerHTML = `<div class="card-head"><h2>${esc(f)}</h2><span class="muted small">Median T-Wert der Hauptskala je Testzeitpunkt${/Lesen/.test(f) ? ' · STOLLE/SLS in T-Werte umgerechnet' : ''}</span></div>
        ${series.length > 1 ? `<div class="legend" style="margin-bottom:6px">${series.map(s => `<span><i class="dot" style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}
        <div class="j-chart"></div>${punkte.length < 2 ? '<p class="muted small" style="margin:6px 0 0">Bisher ein Testzeitpunkt. Die Verlaufslinie entsteht, sobald ein weiterer Test dieses Jahrgangs importiert ist.</p>' : ''}`;
      const jc = $('.j-chart', box); jc.innerHTML = lineChart(labels, series, Math.min(jc.clientWidth, 900));
    });
    $('#j-jg').onchange = e => { state.jg.jahrgang = +e.target.value; renderJahrgang(); };
  }

  /* ================= Förderliste ================= */
  /* ---------- Anzahl Kinder je Förderstufe (B-44) ---------- */
  let stufenCache = null;
  /** kennungen: Kinder; bis: optionaler Filter für Tests (Stichtag). Liefert Empfehlung.zaehle(...) oder null ohne Daten. */
  async function stufenZahl(kennungen, bis) {
    if (!window.Empfehlung || !kennungen.length) return null;
    if (stufenCache === null) {
      try { stufenCache = (await S.alleFoerderstufen()) || []; }
      catch (e) { meldung('Förderstufen für die Zählung nicht geladen: ' + e.message, true); stufenCache = []; }
    }
    const proKind = new Map();
    for (const t of state.tests) {
      if (bis && !bis(t)) continue;
      for (const k of new Set(t.ergebnisse.map(e => e.kennung))) { if (!proKind.has(k)) proKind.set(k, []); proKind.get(k).push(t); }
    }
    const h = { tWert, hauptskala, bereichVon: (t) => window.Spiegel.bereichVon(t) };
    return window.Empfehlung.zaehle(kennungen, (k) => proKind.get(k) || [], h, stufenCache);
  }
  /** Tabelle Bereich x Stufe 0–3; in Klammern: davon bestätigt */
  function stufenTabelle(Z) {
    const bk = ['lesen', 'rs', 'mathe'];
    return `<div class="table-wrap"><table class="small"><thead><tr><th>Bereich</th><th class="r">getestet</th>${[0, 1, 2, 3].map(n => `<th class="r">Stufe ${n}</th>`).join('')}</tr></thead>
      <tbody>${bk.map(k => { const z = Z[k]; return `<tr><td>${esc(z.bereich)}</td><td class="r num">${z.getestet}</td>${[0, 1, 2, 3].map(n =>
        `<td class="r num">${z.stufen[n]}${z.bestaetigt[n] ? ` <span class="muted">(${z.bestaetigt[n]})</span>` : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  }

  function renderFoerder() {
    const el = $('#view-foerder'); const tests = gefiltert();
    el.innerHTML = `
      <div class="filters">
        <div class="field" style="flex:1;min-width:200px"><label>Kennung suchen</label><input type="text" id="fl-q" placeholder="z. B. j0w7d" value="${esc(state.flQ || '')}"></div>
        <div class="field"><label>Anzeige</label><select id="fl-mode">
          <option value="foerder" ${state.flMode !== 'alle' ? 'selected' : ''}>Nur mit Förderbedarf</option>
          <option value="alle" ${state.flMode === 'alle' ? 'selected' : ''}>Alle Kinder</option></select></div>
        <button class="btn" id="fl-csv">CSV exportieren</button>
      </div>
      <div id="fl-empf"></div>
      <div class="card" id="fl-stufen"><div class="card-head"><h2>Kinder je Förderstufe</h2></div><p class="muted small">Wird berechnet …</p></div>
      <div class="card"><div class="card-head"><h2>Förderliste</h2><span class="muted small">Kinder mit mindestens einem Bereich unter T 40 (≈ Prozentrang 16) · Zeile antippen: Kinderprofil</span></div><div id="fl-table"></div>
        ${tests.some(t => UMR[hauptskala(t)]) ? `<p class="muted small" style="margin:10px 0 0">† Umgerechnet: Für STOLLE (Prozentrang) und SLS (Lesequotient) wurden die Ergebnisse in T-Werte umgerechnet, damit sie mit HSP und LRP vergleichbar sind. T 40 entspricht etwa PR 16 bzw. LQ 85. Die Einstufung laut Testvorlage (Risikogruppe STOLLE ${esc(window.Regeln.text('STOLLE-PR'))}, SLS ${esc(window.Regeln.text('SLS-LQ'))}) zeigen die Klassenansicht und der Jahrgangsspiegel.</p>` : ''}</div>`;
    const q = (state.flQ || '').trim().toLowerCase();
    const rows = [];
    tests.forEach(t => kennungen(t).forEach(k => {
      if (q && !k.toLowerCase().includes(q)) return;
      const es = t.ergebnisse.filter(e => e.kennung === k);
      const schwach = es.filter(foerder);
      const ts = es.map(tWert).filter(v => v != null);
      if (state.flMode !== 'alle' && !schwach.length) return;
      const hs = es.find(e => e.skala === hauptskala(t));
      rows.push({ kennung: k, t, klasse: t.klasse, test: t.testversion || t.verfahren, sj: t.schuljahr, fach: t.fach,
        haupt: hs ? tWert(hs) : null, hsE: hs, minT: ts.length ? Math.min(...ts) : null, anz: schwach.length, schwach });
    }));
    if (!rows.length) { $('#fl-table').innerHTML = '<p class="muted">Keine Treffer.</p>'; }
    else tabelle($('#fl-table'), [
      { key: 'kennung', label: 'Kennung', sticky: true, html: r => `<b>${esc(r.kennung)}</b>` },
      { key: 'klasse', label: 'Klasse' }, { key: 'sj', label: 'Schuljahr' }, { key: 'test', label: 'Test', html: r => esc(r.test) + (UMR[hauptskala(r.t)] ? ' <span class="muted" title="in T-Werte umgerechnet">†</span>' : '') },
      { key: 'haupt', label: 'Hauptskala T', r: true, html: r => wertZelle(r.hsE) },
      { key: 'minT', label: 'niedrigster T', r: true, html: r => fmt(r.minT) },
      { key: 'anz', label: 'Bereiche < T40', r: true },
      { key: 'b', label: 'Betroffene Bereiche', sortable: false, html: r => r.schwach.map(e => `<span class="cell" style="margin-right:8px">${wertZelle(e)} <span class="muted small">${esc(e.skala)}${UMR[e.skala] ? ' †' : ''}</span></span>`).join('') },
      { key: 'e', label: '', sortable: false, html: r => `<span class="row" style="flex-wrap:nowrap"><button class="btn small" data-empf="${esc(r.kennung)}">Empfehlung</button><button class="btn small" data-profil="${esc(r.kennung)}">Profil</button></span>` }
    ], rows, { sortKey: 'minT', dir: 1, onRow: r => oeffneProfil(r.kennung) });
    $('#fl-table').onclick = (ev) => { const p = ev.target.closest('button[data-profil]'); if (p) { oeffneProfil(p.dataset.profil); return; }
      const b = ev.target.closest('button[data-empf]'); if (!b) return; state.flEmpf = b.dataset.empf; zeigeEmpfehlung().then(() => $('#fl-empf') && $('#fl-empf').scrollIntoView({ behavior: 'smooth' })); };
    zeigeEmpfehlung();
    const alleK = [...new Set(tests.flatMap(t => kennungen(t)))];
    stufenZahl(alleK).then(Z => {
      const box = $('#fl-stufen'); if (!box) return;
      if (!Z) { box.innerHTML = '<div class="card-head"><h2>Kinder je Förderstufe</h2></div><p class="muted small">Keine Kinder im Filter.</p>'; return; }
      box.innerHTML = `<div class="card-head"><h2>Kinder je Förderstufe</h2><span class="muted small">${alleK.length} Kinder im Filter oben · je Bereich der letzte Test des Kindes</span></div>
        ${stufenTabelle(Z)}
        <p class="muted small" style="margin:8px 0 0">Bestätigte Stufe der Lehrkraft, sonst Vorschlag aus Testergebnissen. In Klammern: davon bestätigt. Stufe 3 nur nach Fallbesprechung. Keine Diagnose.</p>`;
    });
    const qi = $('#fl-q');
    qi.oninput = e => { state.flQ = e.target.value; const pos = e.target.selectionStart; renderFoerder(); const n = $('#fl-q'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#fl-mode').onchange = e => { state.flMode = e.target.value; renderFoerder(); };
    $('#fl-csv').onclick = () => {
      const lines = ['Kennung;Klasse;Schuljahr;Test;Hauptskala_T;niedrigster_T;Bereiche_unter_T40;Bereiche'].concat(rows.map(r =>
        [r.kennung, r.klasse, r.sj, r.test, fmt(r.haupt), fmt(r.minT), r.anz, r.schwach.map(e => e.skala).join(' ')].join(';')));
      download('Foerderliste.csv', '﻿' + lines.join('\n'), 'text/csv');
    };
  }

  /* Individuelle Förderempfehlung (B-49): regelbasiert, mit Befundbezug, Entwurf für die Lehrkraft */
  let empfLauf = 0;
  async function zeigeEmpfehlung() {
    const box = $('#fl-empf'); if (!box) return;
    if (!state.flEmpf || !window.Empfehlung) { box.innerHTML = ''; return; }
    const lauf = ++empfLauf, tests = await testsFuerKind(state.flEmpf);
    if (lauf !== empfLauf || !$('#fl-empf')) return;
    const E = window.Empfehlung.erstelle(state.flEmpf, tests, { tWert, hauptskala, bereichVon: (t) => window.Spiegel.bereichVon(t) });
    const punkt = (r) => r ? '<i class="dot du" title="Risikobefund"></i>' : '';
    box.innerHTML = `<div class="card empfehlung">
      <div class="card-head"><h2>Förderempfehlung (Entwurf) · Kennung ${esc(E.kennung)}</h2>
        <span class="muted small">${E.klasse ? 'Klasse ' + esc(E.klasse) + ' · ' + esc(E.schuljahr) + ' · ' : ''}Stand ${datum(E.stand)} · ${esc(E.regelversion)}</span></div>
      <p class="nur-druck small">Name: ______________________________ (nur auf dem Ausdruck eintragen)</p>
      <div class="msg small">${esc(E.hinweis)}</div>
      ${E.bereiche.map(b => !b.getestet ? `<h3 style="margin:14px 0 4px">${esc(b.bereich)}</h3><p class="muted small">Kein Test in diesem Bereich.</p>` : `
        <h3 style="margin:14px 0 4px">${esc(b.bereich)} · Förderstufe ${b.stufe}: ${esc(b.stufeName)}</h3>
        <ul class="small" style="margin:4px 0">${b.gruende.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
        <div class="table-wrap"><table class="small"><thead><tr><th>Datum</th><th>Test</th><th>Klasse</th><th>Ergebnis</th><th></th></tr></thead>
          <tbody>${b.verlauf.map(v => `<tr><td>${datum(v.datum)}</td><td>${esc(v.test)}</td><td>${esc(v.klasse)} · ${esc(v.schuljahr)}</td><td>${esc(v.wert.replace(/^.*?: /, ''))}</td><td>${punkt(v.risiko)}</td></tr>`).join('')}</tbody></table></div>
        ${b.empfehlungen.length ? `<ol class="small" style="margin:8px 0">${b.empfehlungen.map(e => `<li><b>${esc(e.titel)}:</b> ${esc(e.text)}<br><span class="muted">Grundlage: ${esc(e.befund)}</span></li>`).join('')}</ol>` : ''}
        ${b.stufe > 0 ? `<p class="small" style="margin:4px 0"><b>Rahmen:</b> ${esc(b.rahmen.gruppe)} · ${esc(b.rahmen.haeufigkeit)} · Überprüfung: ${esc(b.rahmen.ueberpruefung)}</p>` : ''}`).join('')}
      <p class="muted small" style="margin-top:12px">${esc(E.stufe3Hinweis)}</p>
      <p class="small" style="margin-top:12px">Geprüft und angepasst durch die Lehrkraft am __________ · Kürzel ______</p>
      <div class="row"><button class="btn" id="empf-druck">Drucken</button><button class="btn" id="empf-profil">Kinderprofil</button><button class="btn" id="empf-zu">Schließen</button></div>
    </div>`;
    $('#empf-zu').onclick = () => { state.flEmpf = null; zeigeEmpfehlung(); };
    $('#empf-profil').onclick = () => oeffneProfil(E.kennung);
    $('#empf-druck').onclick = () => {
      document.body.classList.add('druck-empfehlung');
      window.addEventListener('afterprint', () => document.body.classList.remove('druck-empfehlung'), { once: true });
      window.print();
    };
  }

  /* ================= Kinderprofil (B-43) mit Verlauf (B-12) ================= */
  /** Tests eines Kindes: geladene Tests plus frühere Klassen aus befund_v (online, E-03). */
  async function testsFuerKind(k) {
    const eigen = state.tests.filter(t => t.ergebnisse.some(e => e.kennung === k));
    let extra = [];
    try { extra = await S.befundeKind(k); } catch (e) { meldung('Verlauf aus früheren Klassen nicht geladen: ' + e.message, true); }
    const ids = new Set(eigen.map(t => t.id));
    return eigen.concat(extra.filter(t => !ids.has(t.id)));
  }
  /** B-41, nur lokal: Beispieldaten um Kurzaufgaben-Sitzungen und Förderpläne ergänzen (erfunden, fest, wiederholbar).
      Eine Klasse 2 des jüngsten Schuljahrs: zwei beendete Sitzungen; bis zu vier Kinder mit Förderstufe ab 1 erhalten
      einen Plan aus dem Vorschlag, drei davon freigegeben, einer bleibt Entwurf. Ohne Lehrkraft gäbe es keine Freigabe:
      Die Beispiel-Freigaben sind als lokal markiert und nur zum Vorführen. */
  async function demoErweitern() {
    if (S.online) return;
    await laden();
    const akt = window.Schuljahr.aktuelleKlassen(state.tests, []);
    const sj = [...new Set([...akt.values()].map(a => a.schuljahr))].sort().pop();
    const nat = (a, b) => a.localeCompare(b, 'de', { numeric: true });
    const klasse = [...new Set([...akt.values()].filter(a => a.schuljahr === sj && /^2/.test(a.klasse)).map(a => a.klasse))].sort(nat)[0];
    if (!klasse) return;
    const kinder = [...akt.entries()].filter(([, a]) => a.schuljahr === sj && a.klasse === klasse).map(([k]) => k).sort(nat).slice(0, 30);
    S.demoKurzaufgaben({ klasse, schuljahr: sj, kinder });
    const h = { tWert, hauptskala, bereichVon: (t) => window.Spiegel.bereichVon(t) }, FP = window.Foerderplan;
    let n = 0;
    for (const k of kinder) {
      if (n >= 4) break;
      const vorh = await S.foerderplaene(k);
      if (vorh && vorh.length) { n++; continue; }
      const v = FP.vorschlag(window.Empfehlung.erstelle(k, state.tests.filter(t => t.ergebnisse.some(e => e.kennung === k)), h), heuteIso(), window.Regeln.version());
      if (!v.ziele.length) continue;
      const id = await S.speichereFoerderplan(Object.assign({ kind: k }, v));
      if (n < 3) await S.freigebenFoerderplan(id);
      n++;
    }
  }
  function oeffneProfil(k) { state.kind.kennung = k; state.kind.klasse = null; zeige('kind'); }
  const BEREICH_DB = { lesen: 'Lesen', rs: 'Rechtschreibung', mathe: 'Mathematik' };
  const STUFE_NAME = ['Regelunterricht', 'Differenzierung im Klassenunterricht', 'Zusätzliche Förderung in der Kleingruppe', 'Intensive Förderung und Fallbesprechung'];
  let kindLauf = 0;
  async function renderKind() {
    const el = $('#view-kind'); const lauf = ++kindLauf;
    if (!state.tests.length) { el.innerHTML = leer('Noch keine Testergebnisse vorhanden.'); return; }
    // Klassen (Schuljahr · Klasse) mit ihren Kindern, neueste zuerst
    const klassen = new Map();
    for (const t of state.tests) {
      const key = t.schuljahr + '|' + t.klasse;
      if (!klassen.has(key)) klassen.set(key, new Set());
      t.ergebnisse.forEach(e => klassen.get(key).add(e.kennung));
    }
    const kl = [...klassen.keys()].sort((a, b) => b.localeCompare(a, 'de', { numeric: true }));
    const ks = state.kind;
    if (ks.kennung && !ks.klasse) {   // jüngste Klasse des Kindes
      ks.klasse = kl.find(x => klassen.get(x).has(ks.kennung)) || null;
      if (!ks.klasse) ks.kennung = null;
    }
    if (!ks.klasse) ks.klasse = kl[0];
    const kinder = [...klassen.get(ks.klasse)].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    if (!ks.kennung || !kinder.includes(ks.kennung)) ks.kennung = kinder[0];
    const k = ks.kennung, pos = kinder.indexOf(k);
    const h = { tWert, hauptskala, bereichVon: (t) => window.Spiegel.bereichVon(t) };
    if (!el.innerHTML.trim()) el.innerHTML = '<p class="muted">Kinderprofil wird geladen …</p>';
    const eigen = await testsFuerKind(k);
    if (lauf !== kindLauf) return;
    const E = window.Empfehlung.erstelle(k, eigen, h);
    const [sj, kla] = ks.klasse.split('|');

    el.innerHTML = `
      <div class="card kp-kopf">
        <div class="filters" style="margin:0">
          <div class="field"><label for="kp-klasse">Klasse</label><select id="kp-klasse">${kl.map(x => { const [a, b] = x.split('|'); return `<option value="${esc(x)}" ${x === ks.klasse ? 'selected' : ''}>${esc(b)} · ${esc(a)}</option>`; }).join('')}</select></div>
          <div class="field"><label for="kp-kind">Kennung</label><select id="kp-kind">${kinder.map(x => `<option ${x === k ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>&nbsp;</label><div class="row"><button class="btn" id="kp-vor" ${pos <= 0 ? 'disabled' : ''} aria-label="voriges Kind">‹</button><button class="btn" id="kp-nach" ${pos >= kinder.length - 1 ? 'disabled' : ''} aria-label="nächstes Kind">›</button></div></div>
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h2>Kinderprofil · Kennung ${esc(k)}</h2>
          <span class="muted small" title="${esc(E.regelversion)}">jetzt ${esc(E.klasse || kla)} · ${esc(E.schuljahr || sj)} · ${eigen.length} Tests aus allen Schuljahren</span></div>
        <p class="nur-druck small">Name: ______________________________ (nur auf dem Ausdruck eintragen)</p>
        <div class="msg small">Vorschlag aus Testergebnissen, keine Diagnose. Entscheidung durch die Lehrkraft bzw. Schulleitung.</div>
        <div id="kp-stufen-hinweis"></div>
      </div>
      <div id="kp-jetzt"></div>
      <h2 class="kp-stand">Stand in den Fächern</h2>
      ${E.bereiche.map(b => kpBereich(b, k, eigen)).join('')}
      <div class="card" id="kp-plan"><div class="card-head"><h2>Förderplan</h2></div><p class="muted small">Förderplan wird geladen …</p></div>
      <div class="card" id="kp-fall"><div class="card-head"><h2>Fallbesprechung</h2></div><p class="muted small">Fallbesprechungen werden geladen …</p></div>
      <div class="start-links kp-selten"><span class="muted">Seltener gebraucht:</span>
        <button class="linkbtn" id="kp-druck" type="button">Profil drucken</button>
        <label class="small" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="kp-teile" ${ks.teile ? 'checked' : ''}> Teilbereiche im Verlauf zeigen</label></div>`;

    ks.offen = ks.offen || {};
    const verlauf = (key) => { const box = $(`#kp-chart-${key}`); if (box) box.innerHTML = verlaufChart(kpSerien(key, k, eigen), box.clientWidth); };
    for (const b of E.bereiche.filter(x => x.getestet)) if (ks.offen[b.key]) verlauf(b.key);
    $$('[data-kp-mehr]').forEach(d => d.ontoggle = () => { ks.offen[d.dataset.kpMehr] = d.open; if (d.open) verlauf(d.dataset.kpMehr); });
    kpJetzt(k);
    $('#kp-klasse').onchange = e => { ks.klasse = e.target.value; ks.kennung = null; renderKind(); };
    $('#kp-kind').onchange = e => { ks.kennung = e.target.value; renderKind(); };
    $('#kp-vor').onclick = () => { ks.kennung = kinder[pos - 1]; renderKind(); };
    $('#kp-nach').onclick = () => { ks.kennung = kinder[pos + 1]; renderKind(); };
    $('#kp-teile').onchange = e => { ks.teile = e.target.checked; renderKind(); };
    $('#kp-druck').onclick = () => { $$('#view-kind details').forEach(d => d.open = true); E.bereiche.filter(x => x.getestet).forEach(b => verlauf(b.key)); window.print(); };

    // Förderstufen laden (asynchron) und Bestätigung anbieten
    let stufen, faelle;
    try { stufen = await S.foerderstufen(k); } catch (e) { stufen = null; meldung('Förderstufen konnten nicht geladen werden: ' + e.message, true); }
    try { faelle = await S.fallbesprechungen(k); } catch (e) { faelle = null; meldung('Fallbesprechungen konnten nicht geladen werden: ' + e.message, true); }
    if (lauf !== kindLauf) return;
    kpPlan(k, E, eigen, h, lauf);
    kpFall(k, E, faelle);
    const heute = heuteIso();
    if (stufen === null) $('#kp-stufen-hinweis').innerHTML = '<p class="muted small">Die Datenbank meldet keine Tabelle für Förderstufen. Ist Migration 0002 eingespielt, hilft im Supabase SQL Editor: <code>notify pgrst, \'reload schema\';</code></p>';
    for (const b of E.bereiche.filter(x => x.getestet)) {
      const box = $(`#kp-stufe-${b.key}`);
      const eintr = (stufen || []).filter(s => s.bereich === BEREICH_DB[b.key]);
      const akt = eintr[0];
      const darf = stufen !== null && !(S.online && state.session && state.session.rolle === 'fachkonferenz');
      const fall3 = window.Fall.basisStufe3(faelle, BEREICH_DB[b.key], heute);
      box.innerHTML = `
        <p style="margin:0 0 4px"><b>Vorschlag: Stufe ${b.stufe}</b> · ${esc(b.stufeName)}</p>
        <ul class="small" style="margin:0 0 8px">${b.gruende.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
        <p class="small" style="margin:0 0 8px">${akt ? `<b>Bestätigt: Stufe ${akt.bestaetigt}</b> am ${datum((akt.bestaetigt_am || '').slice(0, 10))}${akt.bestaetigt !== akt.vorgeschlagen ? ` (Vorschlag war ${akt.vorgeschlagen})` : ''}${kpGrund(akt) ? ' · ' + esc(kpGrund(akt)) : ''}` : '<span class="muted">Noch keine Stufe bestätigt.</span>'}</p>
        ${darf ? `<div class="row kp-form">
          <select data-sel="${b.key}" style="flex:none;width:auto" aria-label="Förderstufe ${esc(b.bereich)}">${[0, 1, 2].map(n => `<option value="${n}" ${n === (akt ? akt.bestaetigt : b.stufe) ? 'selected' : ''}>Stufe ${n}</option>`).join('')}<option value="3" ${fall3 ? '' : 'disabled'} ${fall3 && akt && akt.bestaetigt === 3 ? 'selected' : ''}>Stufe 3 (Fallbesprechung)</option></select>
          <input type="text" data-grund="${b.key}" maxlength="300" placeholder="Begründung (Pflicht bei Abweichung)" style="flex:1 1 220px;min-width:0">
          <button class="btn primary" data-ok="${b.key}">Bestätigen</button></div>
          <p class="muted small kp-form" style="margin:4px 0 0">${fall3 ? `Stufe 3 möglich: Fallbesprechung vom ${datum(fall3.datum)}.` : 'Stufe 3 erst nach einer Fallbesprechung für diesen Bereich (unten, höchstens ' + window.Fall.TAGE + ' Tage alt).'}</p>` : ''}
        ${eintr.length > 1 ? `<details class="small" style="margin-top:6px"><summary>Frühere Einträge (${eintr.length - 1})</summary><ul>${eintr.slice(1).map(s => `<li>${datum((s.bestaetigt_am || '').slice(0, 10))}: Stufe ${s.bestaetigt} (Vorschlag ${s.vorgeschlagen})${kpGrund(s) ? ' · ' + esc(kpGrund(s)) : ''}</li>`).join('')}</ul></details>` : ''}`;
      const ok = box.querySelector(`[data-ok="${b.key}"]`);
      if (ok) ok.onclick = async () => {
        const st = +box.querySelector(`[data-sel="${b.key}"]`).value;
        let grund = box.querySelector(`[data-grund="${b.key}"]`).value.trim();
        if (st === 3 && !fall3) { meldung('Stufe 3 erst nach dokumentierter Fallbesprechung für diesen Bereich.', true); return; }
        if (st === 3 && !grund) grund = `Beschluss der Fallbesprechung vom ${datum(fall3.datum)}`;
        if (st !== b.stufe && !grund) { meldung('Bitte begründen, warum die Stufe vom Vorschlag abweicht.', true); return; }
        const begruendung = b.gruende.map(g => ({ art: 'regel', text: g })).concat(
          [{ art: 'basis', test_id: b.basis.test_id, text: b.basis.test }],
          b.basis.ergebnisse.map(e => ({ art: 'befund', ergebnis_id: e.id, test_id: b.basis.test_id, skala: e.skala, text: e.befund })),
          st === 3 ? [{ art: 'fallbesprechung', id: fall3.id, datum: fall3.datum }] : [],
          grund ? [{ art: 'lehrkraft', text: grund }] : []);
        ok.disabled = true;
        try {
          await S.speichereFoerderstufe({ kind: k, bereich: BEREICH_DB[b.key], vorgeschlagen: b.stufe, bestaetigt: st, begruendung, regelversion: window.Regeln.version() });
          stufenCache = null; meldung(`${b.bereich}: Stufe ${st} für ${k} gespeichert.`); renderKind();
        } catch (e) { meldung(e.message, true); ok.disabled = false; }
      };
    }
  }
  /* ---------- Fallbesprechung im Kinderprofil (B-45): nur Rollen, keine Namen ---------- */
  function kpFall(k, E, faelle) {
    const box = $('#kp-fall'); if (!box) return;
    const F = window.Fall, heute = heuteIso();
    const kopf = '<div class="card-head"><h2>Fallbesprechung</h2><span class="muted small">Rollen statt Namen · Voraussetzung für Förderstufe 3</span></div>';
    if (faelle === null) { box.innerHTML = kopf + '<p class="muted small">Die Datenbank meldet keine Tabelle für Fallbesprechungen (Migration 0002 fehlt).</p>'; return; }
    const darf = !(S.online && state.session && state.session.rolle === 'fachkonferenz');
    const getestet = E.bereiche.filter(b => b.getestet).map(b => b.bereich);
    const liste = faelle.length ? `<ol class="small fp-liste" style="margin:0 0 8px">${faelle.map(f => `<li style="margin-bottom:6px"><b>${datum(f.datum)}</b> · ${(f.beteiligte || []).map(r => esc(F.rolle(r))).join(', ')}
        ${(f.bereiche || []).length ? `<br><b>Stufe 3 beschlossen:</b> ${(f.bereiche || []).map(esc).join(', ')}` : ''}
        <br>${esc(f.beschluss)}${f.naechster_termin ? `<br><span class="muted">Nächster Termin: ${datum(f.naechster_termin)}</span>` : ''}</li>`).join('')}</ol>`
      : '<p class="muted small">Noch keine Fallbesprechung dokumentiert.</p>';
    const kreuz = (attr, wert, text, aus) => `<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" ${attr}="${esc(wert)}" ${aus ? 'disabled' : ''}> ${esc(text)}</label>`;
    box.innerHTML = kopf + liste + (darf ? `
      <details class="kp-form" id="fb-form"><summary class="small"><b>Neue Fallbesprechung dokumentieren</b></summary>
        <div class="msg small" style="margin:8px 0">Bitte keine Namen eintragen, nur Rollen. Beteiligt sein sollten mindestens Klassenleitung, Fachlehrkraft und Schulleitung (docs/13).</div>
        <div class="filters" style="margin:0 0 8px">
          <div class="field"><label for="fb-datum">Datum</label><input type="date" id="fb-datum" value="${heute}" max="${heute}"></div>
          <div class="field"><label for="fb-termin">Nächster Termin</label><input type="date" id="fb-termin" min="${heute}"></div>
        </div>
        <fieldset class="small" style="border:0;padding:0;margin:0 0 8px"><legend><b>Beteiligte Rollen</b> (mindestens zwei)</legend>
          <div class="row">${F.ROLLEN.map(([v, l]) => kreuz('data-fb-rolle', v, l, false)).join('')}</div></fieldset>
        <fieldset class="small" style="border:0;padding:0;margin:0 0 8px"><legend><b>Stufe 3 beschlossen für</b> (leer lassen, wenn keine Stufe 3)</legend>
          <div class="row">${F.BEREICHE.map(x => kreuz('data-fb-bereich', x, x, !getestet.includes(x))).join('')}</div></fieldset>
        <div class="field" style="margin-bottom:8px"><label for="fb-beschluss">Beschluss</label>
          <textarea id="fb-beschluss" rows="4" maxlength="2000" placeholder="z. B. Einzelförderung Lesen 4 × pro Woche, Elterngespräch, Beratungsstelle anfragen" style="width:100%;font:inherit"></textarea></div>
        <button class="btn primary" id="fb-save">Fallbesprechung speichern</button>
      </details>` : '');
    const sv = $('#fb-save'); if (!sv) return;
    sv.onclick = async () => {
      const f = { kind: k, datum: $('#fb-datum').value, naechster_termin: $('#fb-termin').value || null, beschluss: $('#fb-beschluss').value,
        beteiligte: [...box.querySelectorAll('[data-fb-rolle]')].filter(c => c.checked).map(c => c.dataset.fbRolle),
        bereiche: [...box.querySelectorAll('[data-fb-bereich]')].filter(c => c.checked).map(c => c.dataset.fbBereich) };
      const fe = F.pruefe(f, heuteIso());
      if (fe.length) { meldung(fe.join(' '), true); return; }
      sv.disabled = true;
      try {
        await S.speichereFallbesprechung(f);
        meldung(`Fallbesprechung für ${k} gespeichert.` + (f.bereiche.length ? ' Stufe 3 kann jetzt oben im Bereich bestätigt werden.' : ''));
        renderKind();
      } catch (e) { meldung(e.message, true); sv.disabled = false; }
    };
  }

  /* ---------- Förderplan im Kinderprofil (B-25 Vorschlag, B-26 Bearbeiten und Freigeben) ---------- */
  const heuteIso = () => new Date().toLocaleDateString('sv-SE');
  function kpBefundText(b, eigen, h) {
    if (b.text) return b.text;
    for (const t of eigen) {
      const e = t.ergebnisse.find(x => (b.ergebnis_id != null && x.id === b.ergebnis_id) || (b.ergebnis_id == null && t.id === b.test_id && x.skala === b.skala));
      if (e) return window.Empfehlung.befundText(t, e, h);
    }
    return 'Befund nicht sichtbar (Test gelöscht oder keine Berechtigung)';
  }
  /** „freigegeben am …“ bzw. „überprüft, freigegeben am …“: das Datum gehört immer zur Freigabe */
  function fpStatus(p) {
    const st = window.Foerderplan.STATUS[p.status] || p.status, am = p.freigegeben_am ? datum(p.freigegeben_am.slice(0, 10)) : '';
    if (!am) return st;
    return p.status === 'freigegeben' ? 'freigegeben am ' + am : st + ', freigegeben am ' + am;
  }
  async function kpPlan(k, E, eigen, h, lauf) {
    const box = $('#kp-plan'); if (!box) return;
    const FP = window.Foerderplan, kopf = '<div class="card-head"><h2>Förderplan</h2>';
    let plaene;
    try { plaene = await S.foerderplaene(k); } catch (e) { box.innerHTML = kopf + `</div><p class="small">Förderpläne konnten nicht geladen werden: ${esc(e.message)}</p>`; return; }
    if (lauf !== kindLauf || !$('#kp-plan')) return;
    if (plaene === null) { box.innerHTML = kopf + '</div><p class="muted small">Die Datenbank meldet keine Tabelle für Förderpläne. Ist Migration 0002 eingespielt, hilft im Supabase SQL Editor: <code>notify pgrst, \'reload schema\';</code></p>'; return; }
    const fk = S.online && state.session && state.session.rolle === 'fachkonferenz';
    const akt = plaene[0], frueher = plaene.slice(1);
    const bText = (b) => kpBefundText(b, eigen, h);
    const fehlerZeigen = (f) => { if (f.length) { meldung(f.join(' '), true); return true; } return false; };
    const nachher = () => renderKind();
    const aeltere = frueher.length ? `<details class="small" style="margin-top:12px"><summary>Frühere Versionen (${frueher.length})</summary><ul>${frueher.map(p =>
      `<li>Version ${p.version}: ${esc(fpStatus(p))} · ${datum(p.beginn)}–${datum(p.ueberpruefung)} · ${p.ziele.map(z => esc(z.ziel)).join(' | ')}</li>`).join('')}</ul></details>` : '';

    if (!akt) {
      const v = FP.vorschlag(E, heuteIso(), window.Regeln.version());
      box.innerHTML = kopf + '<span class="muted small">noch kein Plan</span></div>' + (v.ziele.length
        ? `<p class="small">Vorschlag aus den Befunden: ${v.ziele.length} ${v.ziele.length === 1 ? 'Ziel' : 'Ziele'} (${[...new Set(v.ziele.map(z => z.bereich))].join(', ')}), Zeitraum ${FP.WOCHEN} Wochen. Der Vorschlag wird als Entwurf gespeichert; Sie können ihn danach ändern und freigeben.</p>
           ${fk ? '' : '<div class="row fp-aktion"><button class="btn primary" id="fp-neu">Förderplan-Vorschlag erstellen</button></div>'}`
        : '<p class="muted small">Kein Bereich mit Förderstufe 1 oder höher. Das System schlägt keinen Förderplan vor.</p>');
      const b = $('#fp-neu');
      if (b) b.onclick = async () => { b.disabled = true; try { await S.speichereFoerderplan(Object.assign({ kind: k }, v)); meldung('Förderplan-Entwurf angelegt.'); nachher(); } catch (e) { meldung(e.message, true); b.disabled = false; } };
      return;
    }

    const ERG = { erreicht: 'erreicht', teilweise: 'teilweise erreicht', nicht: 'nicht erreicht' };
    const druck = `<div class="fp-druck">
        <h2>Förderplan · Kennung ${esc(k)}</h2>
        <p class="small">${E.klasse ? 'Klasse ' + esc(E.klasse) + ' · ' + esc(E.schuljahr) + ' · ' : ''}Version ${akt.version} · ${esc(fpStatus(akt))} · ${esc(akt.regelversion)}</p>
        <p class="small">Name: ______________________________ (nur auf dem Ausdruck eintragen)</p>
        ${['entwurf', 'in_bearbeitung'].includes(akt.status) ? '<p><b>Entwurf, nicht freigegeben und nicht verbindlich.</b></p>' : ''}
        <p class="small">Zeitraum ${datum(akt.beginn)} bis ${datum(akt.ueberpruefung)} · Überprüfung am ${datum(akt.ueberpruefung)}</p>
        <ol>${akt.ziele.map(z => `<li><b>${esc(z.ziel)}</b>${z.bereich ? ` (${esc(z.bereich)})` : ''}
          <ul>${(z.massnahmen || []).map(m => `<li>${esc(m)}</li>`).join('')}</ul>${z.material ? `<p class="small">Material: ${esc(z.material)}</p>` : ''}
          <p class="small">Grundlage: ${(z.befunde || []).map(b => esc(bText(b))).join(' · ') || '–'}</p>
          ${z.ergebnis ? `<p class="small">Ergebnis der Überprüfung: ${esc(ERG[z.ergebnis] || z.ergebnis)}</p>` : ''}</li>`).join('')}</ol>
        <p class="small" style="margin-top:18px">${['entwurf', 'in_bearbeitung'].includes(akt.status) ? 'Geprüft durch die Lehrkraft am __________ · Kürzel ______' : 'Mit den Eltern besprochen am __________ · Kürzel ______'}</p>
        <p class="small muted">Vorschlag aus Testergebnissen, keine Diagnose. Ohne Freigabe durch die Lehrkraft gilt kein Plan.</p>
      </div>`;
    const druckKnopf = '<button class="btn" id="fp-druck" type="button">Förderplan drucken</button>';
    const druckAn = () => { const d = $('#fp-druck'); if (d) d.onclick = () => {
      document.body.classList.add('druck-plan');
      window.addEventListener('afterprint', () => document.body.classList.remove('druck-plan'), { once: true });
      window.print();
    }; };
    const kopfzeile = `${kopf}<span class="muted small">Version ${akt.version} · ${esc(fpStatus(akt))} · ${esc(akt.regelversion)}</span></div>`;
    const grundlage = (z) => `<p class="small muted" style="margin:4px 0 0">Grundlage: ${(z.befunde || []).map(b => esc(bText(b))).join(' · ') || '–'}${z.begruendung ? '<br>' + esc(z.begruendung) : ''}</p>`;

    if (!['entwurf', 'in_bearbeitung'].includes(akt.status) || fk) {   // freigegeben: nur lesen, Überprüfung (B-27)
      const pruefen = !fk && akt.status === 'freigegeben' && akt.ziele.length > 0;
      const faellig = pruefen && akt.ueberpruefung <= FP.plusTage(heuteIso(), 7);
      box.innerHTML = kopfzeile + `<p class="small">Zeitraum ${datum(akt.beginn)} bis ${datum(akt.ueberpruefung)} · Überprüfung am ${datum(akt.ueberpruefung)}</p>
        <ol class="fp-liste">${akt.ziele.map((z, i) => `<li><b>${esc(z.ziel)}</b>${z.bereich ? ` <span class="muted small">(${esc(z.bereich)})</span>` : ''}
          <ul class="small">${(z.massnahmen || []).map(m => `<li>${esc(m)}</li>`).join('')}</ul>${z.material ? `<p class="small" style="margin:2px 0">Material: ${esc(z.material)}</p>` : ''}${grundlage(z)}
          ${z.ergebnis ? `<p class="small" style="margin:4px 0 0"><b>Ergebnis der Überprüfung:</b> ${esc(ERG[z.ergebnis] || z.ergebnis)}</p>` : ''}
          ${pruefen ? `<label class="small fp-aktion" style="display:block;margin-top:6px">Ergebnis <select data-fp-erg="${esc(z.id || String(i))}"><option value="">bitte wählen</option>${Object.entries(ERG).map(([w, t]) => `<option value="${w}">${t}</option>`).join('')}</select></label>` : ''}</li>`).join('')}</ol>
        <p class="small" style="margin-top:10px">${akt.status === 'freigegeben' ? 'Freigegeben durch die Lehrkraft. Änderungen nur als neue Version.' : akt.status === 'ueberprueft' ? 'Überprüft. Für den nächsten Zeitraum eine neue Version erstellen.' : ''}</p>
        ${faellig ? `<div class="msg small">Überprüfung ${akt.ueberpruefung < heuteIso() ? 'fällig seit' : 'fällig am'} ${datum(akt.ueberpruefung)}: je Ziel das Ergebnis wählen und „Überprüfung speichern“.</div>` : ''}
        <div class="row fp-aktion">${pruefen ? '<button class="btn primary" id="fp-pruefen">Überprüfung speichern</button>' : ''}${fk ? '' : '<button class="btn" id="fp-version">Neue Version erstellen</button>'}${druckKnopf}</div>${aeltere}${druck}`;
      druckAn();
      const pb = $('#fp-pruefen');
      if (pb) pb.onclick = async () => {
        const erg = {}; let offen = 0;
        $$('[data-fp-erg]', box).forEach(x => { if (x.value) erg[x.dataset.fpErg] = x.value; else offen++; });
        if (offen) { meldung(`Für ${offen === 1 ? 'ein Ziel' : offen + ' Ziele'} fehlt das Ergebnis.`, true); return; }
        if (!confirm(`Überprüfung für ${k} speichern? Die Ergebnisse lassen sich danach nicht mehr ändern.`)) return;
        pb.disabled = true;
        try { await S.ueberpruefeFoerderplan(akt.id, erg); meldung('Überprüfung gespeichert.'); nachher(); } catch (e) { meldung(e.message, true); pb.disabled = false; }
      };
      const nv = $('#fp-version');
      if (nv) nv.onclick = async () => { nv.disabled = true; try { await S.speichereFoerderplan(FP.neueVersion(akt, heuteIso())); meldung(`Version ${akt.version + 1} als Entwurf angelegt.`); nachher(); } catch (e) { meldung(e.message, true); nv.disabled = false; } };
      return;
    }

    // Entwurf bearbeiten
    const plan = JSON.parse(JSON.stringify(akt));
    const lesen = () => {
      plan.beginn = $('#fp-beginn').value; plan.ueberpruefung = $('#fp-ueb').value;
      plan.ziele.forEach((z, i) => {
        z.ziel = box.querySelector(`[data-fp-ziel="${i}"]`).value.trim();
        z.massnahmen = box.querySelector(`[data-fp-mass="${i}"]`).value.split('\n').map(s => s.trim()).filter(Boolean);
        z.material = box.querySelector(`[data-fp-mat="${i}"]`).value.trim();
      });
    };
    const zeichne = () => {
      const weitere = FP.weitere(E, plan);
      box.innerHTML = kopfzeile + `
        <div class="msg small">Entwurf: Ziele, Maßnahmen und Material können Sie ändern, streichen oder ergänzen. Erst die Freigabe macht den Plan verbindlich.</div>
        <div class="filters" style="margin:12px 0">
          <div class="field"><label for="fp-beginn">Beginn</label><input type="date" id="fp-beginn" value="${esc(plan.beginn)}"></div>
          <div class="field"><label for="fp-ueb">Überprüfung</label><input type="date" id="fp-ueb" value="${esc(plan.ueberpruefung)}"></div>
        </div>
        ${plan.ziele.map((z, i) => `<div class="fp-ziel">
          <div class="row" style="justify-content:space-between"><b>Ziel ${i + 1}${z.bereich ? ' · ' + esc(z.bereich) : ''}</b><button class="btn small fp-aktion" data-fp-weg="${i}">Ziel streichen</button></div>
          <label class="small">Förderziel<textarea data-fp-ziel="${i}" rows="2">${esc(z.ziel)}</textarea></label>
          <label class="small">Maßnahmen (eine je Zeile)<textarea data-fp-mass="${i}" rows="3">${esc((z.massnahmen || []).join('\n'))}</textarea></label>
          <label class="small">Material<input type="text" data-fp-mat="${i}" value="${esc(z.material || '')}" placeholder="z. B. schuleigene Lernwörterkartei"></label>
          ${grundlage(z)}
        </div>`).join('') || '<p class="muted small">Keine Ziele.</p>'}
        <div class="row fp-aktion" style="margin-top:10px">${weitere.length && plan.ziele.length < FP.MAX_ZIELE_LEHRKRAFT ? `<select id="fp-weitere" aria-label="weiteres Ziel">${weitere.map((x, i) =>
          `<option value="${i}">${esc(x.b.bereich)}: ${esc(x.k.titel)} (${esc(x.k.befund)})</option>`).join('')}</select><button class="btn" id="fp-add">Ziel hinzufügen</button>` : ''}</div>
        <div class="row fp-aktion" style="margin-top:14px">
          <button class="btn" id="fp-save">Entwurf speichern</button>
          <button class="btn primary" id="fp-frei">Freigeben</button>
          <button class="btn" id="fp-weg">Entwurf verwerfen</button>
          ${druckKnopf}
        </div>${aeltere}${druck}`;
      druckAn();
      $$('[data-fp-weg]', box).forEach(b => b.onclick = () => { lesen(); plan.ziele.splice(+b.dataset.fpWeg, 1); zeichne(); });
      const add = $('#fp-add');
      if (add) add.onclick = () => { lesen(); const x = weitere[+$('#fp-weitere').value]; plan.ziele.push(FP.zielAus(x.k, x.b)); zeichne(); };
      $('#fp-save').onclick = async () => {
        lesen(); if (fehlerZeigen(FP.pruefe(plan, false))) return;
        try { await S.speichereFoerderplan(plan); meldung('Entwurf gespeichert.'); nachher(); } catch (e) { meldung(e.message, true); }
      };
      $('#fp-frei').onclick = async () => {
        lesen(); if (fehlerZeigen(FP.pruefe(plan, true))) return;
        if (!confirm(`Förderplan für ${k} freigeben? Danach ist er unveränderlich; Änderungen nur als neue Version.`)) return;
        try { await S.speichereFoerderplan(plan); await S.freigebenFoerderplan(plan.id); meldung('Förderplan freigegeben.'); nachher(); } catch (e) { meldung(e.message, true); }
      };
      $('#fp-weg').onclick = async () => {
        if (!confirm('Entwurf verwerfen?')) return;
        try { await S.loescheFoerderplan(plan.id); meldung('Entwurf verworfen.'); nachher(); } catch (e) { meldung(e.message, true); }
      };
    };
    zeichne();
  }
  function kpGrund(s) { const l = (s.begruendung || []).find(x => x.art === 'lehrkraft'); return l ? l.text : ''; }
  function kpSerien(bk, k, eigen) {
    const m = new Map();
    for (const t of eigen.filter(t => window.Spiegel.bereichVon(t) === bk)) {
      const hs = hauptskala(t);
      for (const e of t.ergebnisse.filter(e => e.kennung === k)) {
        const tw = tWert(e); if (tw == null || !t.testdatum) continue;
        const haupt = e.skala === hs;
        if (!haupt && !state.kind.teile) continue;
        const key = t.verfahren + ' ' + (e.skala_name || e.skala);
        if (!m.has(key)) m.set(key, { name: key, haupt, punkte: [] });
        const teile = [e.rw != null && t.verfahren === 'SLS' ? 'LQ ' + fmt(e.rw) : null, e.pr != null ? 'PR ' + fmt(e.pr) : null, 'T ' + fmt(tw)].filter(Boolean).join(' · ');
        m.get(key).punkte.push({ datum: t.testdatum, t: tw, umgerechnet: e.tw == null,
          tip: `${esc(t.testversion || t.verfahren)}<br>${datum(t.testdatum)} · ${esc(t.klasse)}<br>${teile}${e.tw == null ? '<br>T aus PR umgerechnet' : ''}${e.hinweis ? '<br>' + esc(e.hinweis) : ''}` });
      }
    }
    const arr = [...m.values()].sort((a, b) => (b.haupt - a.haupt) || a.name.localeCompare(b.name, 'de'));
    arr.forEach((s, i) => s.color = farbe(i));
    return arr;
  }
  function kpBereich(b, k, eigen) {
    if (!b.getestet) return `<div class="card kp-bereich"><div class="kp-zeile"><span class="ampel leer">kein Test</span><div class="kp-kern"><h2>${esc(b.bereich)}</h2></div></div></div>`;
    const serien = kpSerien(b.key, k, eigen);
    const tests = eigen.filter(t => window.Spiegel.bereichVon(t) === b.key).sort((x, y) => String(y.testdatum).localeCompare(String(x.testdatum)));
    const zeilen = tests.flatMap(t => t.ergebnisse.filter(e => e.kennung === k).map(e => `<tr${e.skala === hauptskala(t) ? ' class="kp-haupt"' : ''}>
      <td>${datum(t.testdatum)}</td><td>${esc(t.testversion || t.verfahren)}</td><td>${esc(t.klasse)}</td><td>${esc(e.skala_name || e.skala)}</td>
      <td class="r num">${fmt(e.rw)}</td><td class="r num">${fmt(e.pr)}</td><td class="r num">${wertZelle(e)}</td><td class="small muted">${esc(e.hinweis || '')}</td></tr>`)).join('');
    const a = kpAmpel(b), e0 = b.empfehlungen[0];
    const schritt = e0 ? `${esc(e0.titel)}: ${esc(e0.text)}` : b.stufe >= 1 ? esc(b.stufeName) : '';
    return `<div class="card kp-bereich" data-kp-ampel="${a}">
      <div class="kp-zeile">${ampelChip(a)}
        <div class="kp-kern"><h2>${esc(b.bereich)}</h2>
          <p class="kp-satz">${esc(b.gruende[0] || '')}</p>
          ${schritt ? `<p class="kp-satz"><b>Nächster Schritt:</b> ${schritt}</p>` : ''}
          <p class="muted small" style="margin:0">Grundlage: ${esc(b.basis.test)} vom ${datum(b.basis.datum)} · Vorschlag Förderstufe ${b.stufe}</p></div></div>
      <details class="kp-mehr" data-kp-mehr="${b.key}" ${(state.kind.offen || {})[b.key] ? 'open' : ''}><summary class="btn">Verlauf, Förderstufe und alle Befunde</summary>
      <div class="grid two" style="margin-top:12px">
        <div><div id="kp-chart-${b.key}"></div>
          <div class="legend small">${serien.map(s => `<span><i class="dot" style="background:${s.color}"></i>${esc(s.name)}${s.haupt ? '' : ' (Teilbereich)'}</span>`).join('')}
          <span><i class="dot" style="background:var(--surface-2)"></i>Normbereich T 40–60</span><span>○ T aus PR umgerechnet</span></div>
          <p class="muted small" style="margin:4px 0 0">Normierte Werte verschiedener Tests liegen auf derselben T-Skala, beruhen aber auf unterschiedlichen Normen.</p></div>
        <div id="kp-stufe-${b.key}"><p class="muted small">Förderstufe wird geladen …</p></div>
      </div>
      ${b.empfehlungen.length ? `<h3 style="margin:14px 0 4px;font-size:1rem">Förderrichtungen</h3><ol class="small" style="margin:0">${b.empfehlungen.map(e => `<li><b>${esc(e.titel)}:</b> ${esc(e.text)}<br><span class="muted">Grundlage: ${esc(e.befund)}</span></li>`).join('')}</ol>` : ''}
      <details class="kp-befunde" style="margin-top:12px"><summary>Alle Befunde (${tests.length} Tests)</summary>
        <div class="table-wrap"><table class="small"><thead><tr><th>Datum</th><th>Test</th><th>Klasse</th><th>Skala</th><th class="r">RW/LQ</th><th class="r">PR</th><th class="r">T</th><th>Hinweis</th></tr></thead><tbody>${zeilen}</tbody></table></div>
      </details></details>
    </div>`;
  }

  /** Ampel je Fach im Kinderprofil (B-61): Förderstufe ab 1 = Fördern; Stufe 0 mit schwachem Teilbereich = Beobachten */
  const kpAmpel = (b) => b.stufe >= 1 ? 'rot' : b.empfehlungen.length ? 'gelb' : 'gruen';
  /** „Jetzt zu tun“ im Kinderprofil: fällige Überprüfung des Förderplans */
  async function kpJetzt(k) {
    const box = $('#kp-jetzt'); if (!box || rolle() === 'fachkonferenz' || !window.Foerderplan) return;
    let l = []; try { l = await S.faelligeUeberpruefungen(window.Foerderplan.plusTage(heuteIso(), 7)); } catch (e) { return; }
    const p = l.find(x => x.kind === k);
    if (!p || !box.isConnected || state.kind.kennung !== k) return;
    box.innerHTML = `<div class="card kp-jetzt"><div class="kp-zeile"><div class="kp-kern"><span class="kp-jetzt-titel">Jetzt zu tun</span>
      <h2>Förderplan überprüfen, fällig ${datum(p.ueberpruefung)}</h2><p class="kp-satz">Je Ziel „erreicht“, „teilweise“ oder „nicht erreicht“ wählen.</p></div>
      <button class="btn primary" id="kp-jetzt-los" type="button">Jetzt überprüfen</button></div></div>`;
    $('#kp-jetzt-los').onclick = () => { const z = $('#kp-plan'); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  }

  /* ================= Import ================= */
  const importQueue = [];
  const LT = () => (window.LeseTabellen && window.LeseTabellen.STUFEN) || {};
  function leseStufenInfo(t) {
    const B = LT()[t.meta.verfahren]; if (!B) return '';
    const n = t.ergebnisse.filter(e => e.ks).length;
    return `<div class="small" style="margin-top:6px">${B.baender.map(([, lab, name]) => {
      const c = t.ergebnisse.filter(e => e.ks === name).length;
      return `<span style="margin-right:12px;white-space:nowrap">${esc(name)}: <b>${c}</b></span>`; }).join('')}<span class="muted">(${n} Kinder mit Wert)</span></div>`;
  }
  /* B-09: Lehrkräfte importieren nur für zugeordnete Klassen (Datenbank prüft in test_importieren, 0005); die App sagt es vorher */
  let eigeneKlassen = null;   // null = keine Einschränkung (Schulleitung, lokal); sonst Set „klasse|schuljahr“
  const rolle = () => (state.session && state.session.rolle) || '';
  async function ladeEigeneKlassen() {
    eigeneKlassen = null;
    if (!S.online || rolle() === 'leitung') return;
    if (rolle() === 'fachkonferenz') { eigeneKlassen = new Set(); return; }
    try {
      const zu = await S.zuordnungen(), uid = state.session.user.id;
      eigeneKlassen = new Set(zu.filter(z => z.user_id === uid).map(z => String(z.klasse).toLowerCase() + '|' + z.schuljahr));
    } catch (e) { eigeneKlassen = null; }   // ohne Liste entscheidet die Datenbank
  }
  const eigeneText = () => [...eigeneKlassen].sort().map(x => { const [k, sj] = x.split('|'); return `${k} (${sj})`; }).join(', ');
  async function renderImport() {
    const el = $('#view-import');
    await ladeEigeneKlassen();
    if (rolle() === 'fachkonferenz' && S.online) { el.innerHTML = '<div class="card"><p>Testergebnisse importieren Lehrkräfte für ihre Klassen und die Schulleitung.</p></div>'; return; }
    el.innerHTML = `
      <div class="card">
        <div class="card-head"><h2>Auswertungen importieren</h2>${eigeneKlassen ? `<span class="muted small">Ihre Klassen: ${eigeneKlassen.size ? esc(eigeneText()) : 'noch keine zugeordnet, bitte an die Schulleitung wenden'}</span>` : ''}</div>
        <label class="drop" id="drop">
          <input type="file" id="imp-file" accept=".pdf,.csv,.xlsx" multiple hidden>
          <div><b>Auswertungen hier ablegen</b> oder antippen zum Auswählen</div>
          <div class="muted small" style="margin-top:6px">PDF: Klett-Klassenauswertungen (HSP, LRP). Excel: Ergebnistabellen der Klassenleitungen für STOLLE und SLS. CSV: andere Verfahren.</div>
        </label>
        <div class="row" style="margin-top:12px">
          <a class="btn" href="vorlagen/Ergebnistabelle_STOLLE.xlsx" download>Ergebnistabelle STOLLE</a>
          <a class="btn" href="vorlagen/Ergebnistabelle_SLS.xlsx" download>Ergebnistabelle SLS</a>
          <button class="btn" id="imp-vorlage">CSV-Vorlage (andere Tests)</button>
          ${!S.online ? '<button class="btn" id="imp-demo">Beispieldaten laden</button>' : ''}
        </div>
        <p class="muted small" style="margin-bottom:0">Die PDFs werden nur im Browser ausgelesen. Gespeichert werden ausschließlich Klasse, Testangaben und die pseudonymisierten Kennungen mit ihren Werten.</p>
      </div>
      <div id="imp-list"></div>`;
    const inp = $('#imp-file'), drop = $('#drop');
    inp.onchange = () => verarbeiteDateien([...inp.files]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); verarbeiteDateien([...e.dataTransfer.files]); };
    $('#imp-vorlage').onclick = () => download('Vorlage_Diagnostik.csv', '﻿' +
      'verfahren;fach;testversion;klasse;stufe;schuljahr;testdatum;kennung;skala;skala_name;rw;pr;tw;ks;hinweis\n' +
      'ELFE;Deutsch;ELFE II;2a;2;2026/27;15.10.2026;ab12c;LV;Leseverständnis;14;35;46;;\n', 'text/csv');
    const demo = $('#imp-demo');
    if (demo) demo.onclick = async () => {
      demo.disabled = true; demo.textContent = 'Beispieldaten werden geladen …';
      try { await demoDatenLaden(); } catch (e) { meldung(e.message, true); demo.disabled = false; demo.textContent = 'Beispieldaten laden'; return; }
      for (const t of (window.DEMO_DATA || [])) {
        try { await S.speichereTest(Object.assign({}, t.meta, { demo: !!t.demo }), t.ergebnisse, true); } catch (e) { console.error(e); }
      }
      try { await demoErweitern(); } catch (e) { console.error(e); }
      await laden(); meldung('Beispieldaten geladen, mit zwei Kurzaufgaben-Sitzungen und Beispiel-Förderplänen.'); zeige('overview');
    };
    zeichneQueue();
  }
  async function verarbeiteDateien(files) {
    for (const f of files) {
      const item = { datei: f.name, status: 'lesen', tests: [] };
      importQueue.unshift(item); zeichneQueue();
      try {
        if (/\.xlsx$/i.test(f.name)) item.tests = await window.LeseTabellen.parseXlsx(await f.arrayBuffer(), f.name);
        else if (/\.csv$/i.test(f.name)) {
          const txt = await f.text();
          item.tests = /schüler.?id/i.test(txt.split('\n').slice(0, 30).join(' ')) ? window.LeseTabellen.parseCsvTabelle(txt, f.name) : P.parseCsv(txt, f.name);
        } else if (/\.xls$/i.test(f.name)) {
          throw new Error('Altes Excel-Format (.xls). Bitte in Excel „Speichern unter“ → Excel-Arbeitsmappe (.xlsx) wählen.');
        } else {
          if (!window.pdfjsLib) throw new Error('PDF-Bibliothek nicht geladen (Internetverbindung prüfen).');
          item.tests = [await P.parsePdf(await f.arrayBuffer(), f.name)];
        }
        item.tests.forEach(t => { if (!t.ergebnisse.length) throw new Error('Keine Schülerergebnisse gefunden.'); });
        item.status = 'bereit';
      } catch (e) { item.status = 'fehler'; item.fehler = e.message; }
      zeichneQueue();
    }
  }
  function zeichneQueue() {
    const box = $('#imp-list'); if (!box) return;
    const offen = importQueue.flatMap(it => it.status === 'bereit' ? it.tests.filter(t => !t.gespeichert) : []);
    const sammel = offen.length >= 2 ? `<div class="card" id="imp-sammel"><div class="card-head"><h2>${offen.length} Tests bereit</h2>
        <span class="muted small">Klasse, Stufe und Schuljahr werden aus den Dateien übernommen</span></div>
        <div class="row"><button class="btn primary" id="imp-alle">Alle speichern</button>
        <button class="btn danger" id="imp-alle-ers">Alle speichern und vorhandene ersetzen</button>
        <span class="small" id="imp-fortschritt"></span></div></div>` : '';
    box.innerHTML = sammel + importQueue.map((it, qi) => it.status === 'fehler'
      ? `<div class="card"><b>${esc(it.datei)}</b><div class="msg err" style="margin-top:8px">${esc(it.fehler)}</div></div>`
      : it.status === 'lesen' ? `<div class="card"><b>${esc(it.datei)}</b> <span class="muted">wird gelesen …</span></div>`
      : it.tests.map((t, ti) => {
        const m = t.meta, sk = [...new Set(t.ergebnisse.map(e => e.skala))];
        const n = new Set(t.ergebnisse.map(e => e.kennung)).size;
        const pr = t.gespeichert ? null : (t.pruefung = window.ImportPruefung.pruefe(t, state.tests));
        if (pr && eigeneKlassen && m.klasse && m.schuljahr && !eigeneKlassen.has(String(m.klasse).toLowerCase() + '|' + m.schuljahr))
          pr.fehler.push(`Klasse ${m.klasse} im Schuljahr ${m.schuljahr} ist Ihnen nicht zugeordnet. Diesen Test speichert die Schulleitung oder die Klassenleitung.`);
        return `<div class="card import-item" data-q="${qi}" data-t="${ti}">
          <div class="card-head"><h2>${esc(m.testversion || m.verfahren)}</h2><span class="muted small">${esc(it.datei)}</span></div>
          <div class="muted small">${n} Kinder · Bereiche: ${sk.map(esc).join(', ')}</div>
          ${leseStufenInfo(t)}
          ${pr ? `<div class="small" style="margin-top:8px"><b>Messzeitpunkt:</b> ${pr.messzeitpunkt ? esc(pr.messzeitpunkt.text) : '<span class="muted">keiner (Testdatum fehlt)</span>'}</div>
          ${pr.fehler.length ? `<div class="msg err small" style="margin-top:6px"><b>Speichern nicht möglich:</b><br>${pr.fehler.map(esc).join('<br>')}</div>` : ''}
          ${pr.warnungen.length ? `<div class="msg small" style="margin-top:6px"><b>Bitte prüfen:</b><br>${pr.warnungen.map(esc).join('<br>')}</div>` : ''}
          ${pr.hinweise.length ? `<div class="muted small" style="margin-top:6px">${pr.hinweise.map(esc).join(' · ')}</div>` : ''}
          ${t.dup && !t.gespeichert ? '<div class="msg small" style="margin-top:6px"><b>Dieser Test ist bereits gespeichert</b> (gleiches Verfahren, Klasse, Schuljahr und Datum): ersetzen oder überspringen.</div>' : ''}` : ''}
          ${(t.warnungen || []).length ? `<div class="msg err small" style="margin-top:8px">Nicht übernommen:<br>${t.warnungen.map(esc).join('<br>')}</div>` : ''}
          <div class="meta-grid">
            <div class="field"><label>Klasse</label><input type="text" data-f="klasse" value="${esc(m.klasse)}"></div>
            <div class="field"><label>Stufe</label><input type="number" min="1" max="13" data-f="stufe" value="${esc(m.stufe)}"></div>
            <div class="field"><label>Schuljahr (JJJJ/JJ)</label><input type="text" data-f="schuljahr" value="${esc(m.schuljahr)}" placeholder="2026/27"></div>
            <div class="field"><label>Testdatum</label><input type="date" data-f="testdatum" value="${esc(m.testdatum || '')}"></div>
            ${LT()[m.verfahren] ? `<div class="field"><label>Zeitpunkt</label><select data-f="zeitpunkt">${LT()[m.verfahren].zeitpunkte.map(z => `<option ${z === t.zeitpunkt ? 'selected' : ''}>${esc(z)}</option>`).join('')}${t.zeitpunkt && !LT()[m.verfahren].zeitpunkte.includes(t.zeitpunkt) ? `<option selected>${esc(t.zeitpunkt)}</option>` : ''}</select></div>`
              : `<div class="field"><label>Fach</label><input type="text" data-f="fach" value="${esc(m.fach)}"></div>`}
          </div>
          <div class="row">${t.gespeichert ? '<span class="msg ok">✓ gespeichert</span>' : `<button class="btn primary" data-act="save" ${pr && pr.fehler.length ? 'disabled' : ''}>Speichern</button>`}
            ${t.dup && !t.gespeichert ? '<button class="btn danger" data-act="replace">Vorhandenen Test ersetzen</button>' : ''}
            <span class="small ${t.err ? 'msg err' : ''}">${esc(t.err || '')}</span></div>
        </div>`;
      }).join('')).join('');
    const alle = async (ersetzen) => {
      $('#imp-alle').disabled = $('#imp-alle-ers').disabled = true;
      let ok = 0, dup = 0, fehl = 0;
      for (const [i, t] of offen.entries()) {
        $('#imp-fortschritt').textContent = `Speichere ${i + 1} von ${offen.length} …`;
        const m = t.meta;
        if (!m.klasse || !m.stufe || !/^\d{4}\/\d{2}$/.test(m.schuljahr || '')) { t.err = 'Klasse, Stufe oder Schuljahr fehlt.'; fehl++; continue; }
        if (t.pruefung && t.pruefung.fehler.length) { t.err = 'Nicht gespeichert: ' + t.pruefung.fehler[0]; fehl++; continue; }
        try { await S.speichereTest(m, t.ergebnisse, ersetzen); t.gespeichert = true; t.err = ''; ok++; }
        catch (e) { if (e.code === 'DUP') { t.dup = true; t.err = 'Bereits gespeichert.'; dup++; } else { t.err = e.message || String(e); fehl++; } }
      }
      await laden();
      meldung(`${ok} Tests gespeichert${dup ? `, ${dup} bereits vorhanden (übersprungen)` : ''}${fehl ? `, ${fehl} mit Fehler` : ''}.`, fehl > 0);
      zeichneQueue();
    };
    const ungeprueft = offen.filter(t => !t.dupGeprueft && t.meta.klasse && /^\d{4}\/\d{2}$/.test(t.meta.schuljahr || ''));
    if (ungeprueft.length) Promise.all(ungeprueft.map(async t => { t.dupGeprueft = true; try { t.dup = !!(await S.findeDuplikat(t.meta)); } catch (e) { /* Prüfung beim Speichern */ } }))
      .then(() => { if (ungeprueft.some(t => t.dup)) zeichneQueue(); });
    if ($('#imp-alle')) { $('#imp-alle').onclick = () => alle(false); $('#imp-alle-ers').onclick = () => { if (confirm('Vorhandene gleiche Tests werden überschrieben. Fortfahren?')) alle(true); }; }
    $$('.import-item', box).forEach(card => {
      const t = importQueue[+card.dataset.q].tests[+card.dataset.t];
      $$('input[data-f], select[data-f]', card).forEach(i => i.onchange = () => {
        const f = i.dataset.f;
        t.dupGeprueft = false; t.dup = false;
        if (f === 'zeitpunkt') t.zeitpunkt = i.value;
        else t.meta[f] = f === 'stufe' ? parseInt(i.value, 10) : i.value;
        if (f === 'klasse' && !t.meta.stufe) t.meta.stufe = parseInt((i.value.match(/\d+/) || [])[0], 10) || null;
        if (LT()[t.meta.verfahren]) {
          if (!t.zeitpunkt && t.meta.verfahren === 'STOLLE' && t.meta.stufe) t.zeitpunkt = 'Ende Klasse ' + t.meta.stufe;
          t.meta.testversion = t.meta.verfahren === 'STOLLE' ? `STOLLE ${t.zeitpunkt}` : `SLS ${t.zeitpunkt} Klasse ${t.meta.stufe || '?'}`;
          zeichneQueue();
        }
      });
      $$('button[data-act]', card).forEach(b => b.onclick = async () => {
        const m = t.meta;
        if (!m.klasse || !m.stufe || !/^\d{4}\/\d{2}$/.test(m.schuljahr || '')) { t.err = 'Bitte Klasse, Stufe und Schuljahr (z. B. 2026/27) angeben.'; zeichneQueue(); return; }
        b.disabled = true; b.textContent = 'Speichere …';
        try { await S.speichereTest(m, t.ergebnisse, b.dataset.act === 'replace'); t.gespeichert = true; t.err = ''; await laden(); }
        catch (e) { t.err = e.code === 'DUP' ? 'Dieser Test ist bereits gespeichert.' : (e.message || String(e)); t.dup = e.code === 'DUP'; }
        zeichneQueue();
      });
    });
  }

  /* ================= Verwaltung ================= */
  /* Risikoregeln anzeigen, herunterladen, neue Version hochladen (B-11) */
  function regelnKarte() {
    const R = window.Regeln, rw = R.aktiv();
    return `<div class="card"><div class="card-head"><h2>Risikoregeln</h2><span class="muted small">${esc(R.label())} · gilt für Jahrgangsspiegel, Analysen, Leistungsstufen und IServ-Export</span></div>
      <div class="table-wrap"><table><thead><tr><th>Regel</th><th>Verfahren</th><th>Bereich</th><th>Risikogruppe</th><th>Hinweis</th></tr></thead><tbody>
      ${rw.regeln.map(r => `<tr><td>${esc(r.id)}</td><td>${esc(r.verfahren === '*' ? 'alle' : r.verfahren)}</td><td>${esc(r.bereich === '*' ? 'alle' : r.bereich)}</td><td><b>${esc(R.text(r.id))}</b></td><td class="muted small">${esc(r.hinweis || '')}</td></tr>`).join('')}
      <tr><td>Ampel</td><td colspan="2">Anteil Risikogruppe</td><td colspan="2">Grün ${esc(R.ampelText().gruen)} · Gelb ${esc(R.ampelText().gelb)} · Rot ${esc(R.ampelText().rot)}</td></tr></tbody></table></div>
      <div class="row" style="margin-top:10px"><button class="btn" id="rg-exp">Regeln als JSON herunterladen</button>
      <label class="btn">Neue Version hochladen<input type="file" id="rg-imp" accept=".json,application/json" hidden></label></div>
      <p class="muted small" style="margin:8px 0 0">Neue Version: heruntergeladene Datei bearbeiten, „version“ erhöhen (z. B. 2027-02-01.1), hochladen. Frühere Versionen bleiben gespeichert. Änderungen nur nach Beschluss der Fachkonferenz.</p></div>`;
  }
  function regelnKarteAktivieren() {
    $('#rg-exp').onclick = () => { const rw = window.Regeln.aktiv(); delete rw.quelle; download(`risikoregeln_${rw.version}.json`, JSON.stringify(rw, null, 2), 'application/json'); };
    $('#rg-imp').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const rw = JSON.parse(await f.text());
        const fehler = window.Regeln.pruefe(rw);
        if (fehler.length) throw new Error(fehler.join(' '));
        if (rw.version === window.Regeln.version()) throw new Error('Diese Version ist bereits aktiv. Bitte „version“ erhöhen.');
        if (!confirm(`Regelversion ${rw.version} speichern und ab sofort für alle Auswertungen verwenden?`)) return;
        await S.speichereRegelversion(rw);
        window.Regeln.setze(rw, S.online ? 'datenbank' : 'lokal');
        meldung(`Regelversion ${rw.version} aktiv.`); renderAdmin();
      } catch (er) { meldung('Regeldatei nicht übernommen: ' + er.message, true); }
      e.target.value = '';
    };
  }

  /* ---------- Verschlüsselte Sicherung (B-32) ---------- */
  const SICH_KEY = 'dfg-letzte-sicherung';
  const letzteSicherung = () => { try { return localStorage.getItem(SICH_KEY); } catch (e) { return null; } };
  const tageSeit = (iso) => iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : null;
  function sicherungKarte(el) {
    const Z = window.Sicherung, l = letzteSicherung(), t = tageSeit(l);
    el.insertAdjacentHTML('afterbegin', `<div class="card" id="a-sich"><div class="card-head"><h2>Verschlüsselte Sicherung</h2>
        <span class="muted small">${l ? `Letzte Sicherung von diesem Gerät: ${datum(l.slice(0, 10))} (vor ${t} Tagen)` : 'Von diesem Gerät noch keine Sicherung'}</span></div>
      ${t == null || t > 7 ? '<div class="msg err small" style="margin-bottom:8px">Bitte wöchentlich sichern (R-11).</div>' : ''}
      <p class="small" style="margin:0 0 8px">Enthält alle Tests, Ergebnisse, Förderstufen, Förderpläne und Fallbesprechungen, die Sie sehen, aber keine E-Mail-Adressen. Die Datei ist mit Ihrem Passwort verschlüsselt.
        Ablage: IServ › Dateien › Wolke › Diagnostik › Sicherungen, die letzten 8 Wochen aufbewahren. <b>Nie</b> auf GitHub oder per E-Mail. Passwort getrennt von der Datei aufbewahren: Ohne Passwort ist die Sicherung verloren.</p>
      <div class="filters" style="margin:0 0 8px">
        <div class="field"><label for="s-pw1">Passwort (mind. ${Z.MIN_PW} Zeichen)</label><input type="password" id="s-pw1" autocomplete="new-password"></div>
        <div class="field"><label for="s-pw2">Wiederholen</label><input type="password" id="s-pw2" autocomplete="new-password"></div>
        <button class="btn primary" id="s-los">Sicherung herunterladen</button><span class="small" id="s-info"></span>
      </div>
      <details class="small"><summary><b>Sicherung prüfen</b> (Wiederherstellungstest, ändert nichts)</summary>
        <div class="filters" style="margin:8px 0 0">
          <div class="field"><label for="s-datei">Sicherungsdatei</label><input type="file" id="s-datei" accept=".dfgbak,.json"></div>
          <div class="field"><label for="s-pw3">Passwort</label><input type="password" id="s-pw3" autocomplete="current-password"></div>
          <button class="btn" id="s-pruef">Prüfen</button>
        </div><div id="s-ergebnis" style="margin-top:8px"></div></details></div>`);
    $('#s-los').onclick = async () => {
      const a = $('#s-pw1').value, f = Z.pruefePasswort(a, $('#s-pw2').value), info = $('#s-info');
      if (f) { meldung(f, true); return; }
      $('#s-los').disabled = true; info.textContent = 'Daten werden gelesen …';
      try {
        const d = await S.sicherungsDaten();
        info.textContent = 'Wird verschlüsselt …';
        const text = await Z.verschluesseln(d, a);
        download(`dfg-sicherung-${d.erstellt.slice(0, 10)}.dfgbak`, text, 'application/octet-stream');
        try { localStorage.setItem(SICH_KEY, d.erstellt); } catch (e) { /* privat */ }
        const u = Z.uebersicht(d);
        info.textContent = '';
        meldung((d.quelle === 'lokal' ? `Sicherung erstellt: ${(d.tabellen.lokal[0].tests || []).length} Tests aus diesem Browser.` : `Sicherung erstellt: ${u.tabellen.map(x => x.zeilen).reduce((a, b) => a + b, 0).toLocaleString('de-DE')} Zeilen aus ${u.tabellen.length} Tabellen.`) + ((d.fehlen || []).length ? ` Nicht vorhanden: ${d.fehlen.join(', ')}.` : ''));
        $('#s-pw1').value = $('#s-pw2').value = '';
        renderAdmin();
      } catch (e) { info.textContent = ''; meldung('Sicherung fehlgeschlagen: ' + e.message, true); $('#s-los').disabled = false; }
    };
    $('#s-pruef').onclick = async () => {
      const file = $('#s-datei').files[0], box = $('#s-ergebnis');
      if (!file) { meldung('Bitte eine Sicherungsdatei wählen.', true); return; }
      try {
        const d = await Z.entschluesseln(await file.text(), $('#s-pw3').value), u = Z.uebersicht(d);
        const zeilen = d.quelle === 'lokal' && d.tabellen.lokal ? [{ name: 'Tests (lokal)', zeilen: (d.tabellen.lokal[0].tests || []).length }] : u.tabellen;
        box.innerHTML = `<div class="msg ok small">Sicherung lesbar: erstellt ${esc(new Date(u.erstellt).toLocaleString('de-DE'))}, Quelle ${esc(u.quelle)}.</div>
          <div class="table-wrap"><table class="small"><thead><tr><th>Tabelle</th><th class="r">Zeilen</th></tr></thead><tbody>${zeilen.map(x => `<tr><td>${esc(x.name)}</td><td class="r num">${x.zeilen.toLocaleString('de-DE')}</td></tr>`).join('')}</tbody></table></div>`;
        $('#s-pw3').value = '';
        if (d.quelle === 'online' && window.Rueckspielen) rueckspielenBox(box, d);
      } catch (e) { box.innerHTML = `<div class="msg err small">${esc(e.message)}</div>`; }
    };
  }

  /* ---------- Rückspielen in ein neues Projekt (B-54): erzeugt SQL für den SQL Editor, schreibt selbst nichts ---------- */
  function rueckspielenBox(box, d) {
    const R = window.Rueckspielen, t = d.tabellen || {};
    const hinweise = Object.keys(R.AUSGELASSEN).filter(n => (t[n] || []).length).map(n => `${esc(n)} (${t[n].length} Zeilen) bleibt aus: ${esc(R.AUSGELASSEN[n])}.`)
      .concat(Object.keys(t).filter(n => !R.REIHENFOLGE.includes(n) && !R.AUSGELASSEN[n]).map(n => `Unbekannte Tabelle ${esc(n)} wird nicht zurückgespielt.`));
    box.insertAdjacentHTML('beforeend', `<div id="rs-box" style="margin-top:12px"><h3 style="margin:0 0 4px">In ein neues Supabase-Projekt zurückspielen</h3>
      <p class="muted">Nur nach Datenverlust oder Umzug. Die App erzeugt SQL-Teile; Sie führen sie der Reihe nach im SQL Editor des <b>neuen</b> Projekts aus (Anleitung projekt/docs/23, ab Schritt 4). Die Teile enthalten die Daten unverschlüsselt: nur kopieren, nicht als Datei speichern, nicht weitergeben.</p>
      ${hinweise.length ? `<div class="msg small">${hinweise.join('<br>')}</div>` : ''}
      <button class="btn" id="rs-los">SQL-Teile erzeugen</button><div id="rs-teile"></div></div>`);
    $('#rs-los').onclick = () => {
      const ziel = $('#rs-teile');
      let teile;
      try { teile = R.erzeugeTeile(d, 400 * 1024); } catch (e) { ziel.innerHTML = `<div class="msg err small">${esc(e.message)}</div>`; return; }
      const liste = teile.map((sql, i) => [`Teil ${i + 1} von ${teile.length}`, sql]).concat([['Prüfabfrage (zum Schluss)', R.pruefabfrage(d)]]);
      ziel.innerHTML = liste.map(([titel, sql], i) => `<div class="rs-teil" style="margin-top:8px"><b>${esc(titel)}</b> <span class="muted">(${Math.ceil(sql.length / 1024)} KB)</span>
        <button class="btn" data-rs-kopie="${i}">Kopieren</button> <span class="muted" data-rs-ok="${i}"></span>
        <textarea readonly rows="3" style="width:100%;font-family:monospace;font-size:11px" data-rs-sql="${i}"></textarea></div>`).join('');
      liste.forEach(([, sql], i) => { ziel.querySelector(`[data-rs-sql="${i}"]`).value = sql; });
      ziel.querySelectorAll('[data-rs-kopie]').forEach(b => b.onclick = async () => {
        const i = b.dataset.rsKopie, ta = ziel.querySelector(`[data-rs-sql="${i}"]`);
        try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand('copy'); }
        ziel.querySelector(`[data-rs-ok="${i}"]`).textContent = 'kopiert ' + new Date().toLocaleTimeString('de-DE');
      });
      $('#rs-los').disabled = true;
    };
  }

  /* ---------- Schuljahreswechsel und Löschung (B-30, B-31) ---------- */
  async function schuljahrKarte(platz) {
    const Y = window.Schuljahr;
    if (!platz) return;
    platz.innerHTML = '<div class="card" id="a-sjw"><div class="card-head"><h2>Schuljahreswechsel und Löschung</h2></div><p class="muted">Lädt …</p></div>';
    const box = $('#a-sjw');
    let kz, vor, prot;
    try { [kz, vor, prot] = await Promise.all([S.klassenzuordnungen(), S.loeschenVorschau(), S.protokoll()]); }
    catch (e) { box.innerHTML = `<div class="card-head"><h2>Schuljahreswechsel und Löschung</h2></div><p class="msg err">${esc(e.message)}</p>`; return; }
    if (!box.isConnected) return;   // Verwaltung wurde inzwischen neu gezeichnet
    if (kz === null || vor === null) {
      box.innerHTML = '<div class="card-head"><h2>Schuljahreswechsel und Löschung</h2></div><p class="msg">In der Datenbank fehlt Migration 0006. Die Schulleitung spielt sie nach der Anleitung im Projektordner ein.</p>'; return;
    }
    const akt = Y.aktuelleKlassen(state.tests, kz);
    // Ausgangsjahr fest (wie in der Datenbank): bis 31.10. das gerade beendete Schuljahr, danach das laufende
    const von = Y.ausgangsjahr(heuteIso()), nach = Y.naechstes(von);
    const schonGewechselt = (sj) => kz.some(z => z.schuljahr === Y.naechstes(sj) && z.quelle === 'wechsel');
    const n = (x, ein, mehr) => `${x} ${x === 1 ? ein : mehr}`;
    box.innerHTML = `<div class="card-head"><h2>Schuljahreswechsel und Löschung</h2><span class="muted small">nur Schulleitung · jeder Lauf steht im Protokoll</span></div>
      <h3>Schuljahreswechsel</h3>
      <p class="small">Alle Kinder rücken einen Jahrgang auf (3a → 4a), damit die neue Klassenleitung ihre Kinder sieht, bevor es neue Tests gibt. Kinder der Klasse 4 erhalten den Abgang zum ${esc(datum(Y.ende(von)))}. Möglich ist der Wechsel aus dem Schuljahr ${esc(von)} bis zum 31.10.${esc(String(+von.slice(0, 4) + 1))}.
        Kinder, die nicht aufrücken, als Ausnahme eintragen und danach unten eine Klasse festlegen. Die App trifft keine Entscheidung über den Bildungsgang.</p>
      <div class="filters" style="margin:0 0 8px">
        <div class="field"><label for="w-von">Von</label><input type="text" id="w-von" value="${esc(von)}" disabled size="8"></div>
        <div class="field"><label for="w-nach">Nach</label><input type="text" id="w-nach" value="${esc(nach)}" disabled size="8"></div>
        <div class="field" style="flex:1 1 260px"><label for="w-aus">Ausnahmen (Kennungen)</label><textarea id="w-aus" rows="2" placeholder="z. B. ab12c, xy34z"></textarea></div>
      </div>
      <p class="msg small" id="w-schon" ${schonGewechselt(von) ? '' : 'hidden'}>Der Wechsel nach ${esc(nach)} ist schon ausgeführt. Ein weiterer Lauf erfasst nur Kinder, die noch keine Klasse in ${esc(nach)} haben.</p>
      <div class="row"><button class="btn" id="w-probe">Probelauf</button><button class="btn danger" id="w-los" disabled>Wechsel ausführen</button></div>
      <div id="w-erg" class="small" style="margin-top:8px"></div>
      <h3 style="margin-top:18px">Klasse oder Abgang von Hand</h3>
      <div class="filters" style="margin:0 0 6px">
        <div class="field"><label for="h-kennung">Kennung</label><input type="text" id="h-kennung" size="10"></div>
        <div class="field"><label for="h-sj">Schuljahr</label><input type="text" id="h-sj" size="8" value="${esc(nach)}"></div>
        <div class="field"><label for="h-klasse">Klasse</label><input type="text" id="h-klasse" size="5" placeholder="3a"></div>
        <button class="btn" id="h-klasse-los">Klasse festlegen</button>
        <div class="field"><label for="h-abgang">Abgang am</label><input type="date" id="h-abgang"></div>
        <button class="btn" id="h-abgang-los">Abgang speichern</button>
      </div>
      <p class="muted small" style="margin:0">Abgang leer lassen und speichern, um einen Abgang zurückzunehmen. ${n(kz.length, 'Klasse ist', 'Klassen sind')} festgelegt.</p>
      <h3 style="margin-top:18px">Löschung nach Frist</h3>
      <p class="small">Die Daten eines Kindes werden gelöscht, wenn das Schuljahr nach seinem Abgang zu Ende ist (A-14): Ergebnisse, Förderstufen, Förderpläne, Fallbesprechungen und Antworten.
        Jetzt fällig ist ein Abgang bis zum ${esc(datum(vor.grenze))}. Ab ${esc(datum(vor.naechster_stichtag))} rückt die Grenze ein Jahr weiter. Testsitzungen ohne Antworten werden nach 30 Tagen gelöscht.</p>
      <p class="small"><b>${n(vor.faellig, 'Kind', 'Kinder')}</b> fällig · ${n(vor.mit_abgang, 'Kind', 'Kinder')} mit Abgang · ${n(vor.leere_sitzungen, 'leere Sitzung', 'leere Sitzungen')} · letzter Löschlauf: ${vor.letzter_lauf ? esc(new Date(vor.letzter_lauf).toLocaleDateString('de-DE')) : 'noch keiner'}</p>
      <button class="btn danger" id="l-los" ${vor.faellig || vor.leere_sitzungen ? '' : 'disabled'}>Fällige Daten jetzt löschen</button>
      <details class="small" style="margin-top:14px"><summary><b>Protokoll</b> (${prot.length === 1 ? 'letzter Eintrag' : `letzte ${prot.length} Einträge`})</summary>
        ${prot.length ? `<div class="table-wrap"><table><thead><tr><th>Zeit</th><th>Ereignis</th><th>Inhalt</th></tr></thead><tbody>${prot.map(p => `<tr><td>${esc(new Date(p.zeit).toLocaleString('de-DE'))}</td><td>${esc(p.ereignis)}</td><td>${esc(p.objekt || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Noch keine Einträge.</p>'}
      </details>`;
    let geprueft = null, probe = null;
    const ausnahmen = () => Y.kennungenAus($('#w-aus').value);
    const zeigeErg = (r) => {
      $('#w-erg').innerHTML = `<div class="msg ${r.ausgefuehrt ? 'ok' : ''}">${r.ausgefuehrt ? 'Ausgeführt' : 'Probelauf, nichts geändert'}: ${esc(r.von)} → ${esc(r.nach)}.
        ${n(r.aufruecken, 'Kind rückt', 'Kinder rücken')} auf, ${n(r.abgang, 'Kind erhält', 'Kinder erhalten')} den Abgang zum ${esc(datum(r.abgang_datum))}, ${n(r.ausnahmen, 'Ausnahme', 'Ausnahmen')}${r.unklar ? `, ${n(r.unklar, 'Kind', 'Kinder')} mit unklarer Klasse (bitte von Hand festlegen)` : ''}.
        ${r.klassen && r.klassen.length ? `<br>Klassen: ${r.klassen.slice().sort((a, b) => a.localeCompare(b, 'de', { numeric: true })).map(esc).join(' · ')}` : ''}</div>`;
    };
    $('#w-aus').oninput = () => { geprueft = null; $('#w-los').disabled = true; };
    $('#w-probe').onclick = async () => {
      try { const r = await S.schuljahreswechsel(von, nach, ausnahmen(), false); zeigeErg(r); geprueft = ausnahmen().join(' '); probe = r; $('#w-los').disabled = !(r.aufruecken || r.abgang); }
      catch (e) { meldung(e.message, true); }
    };
    $('#w-los').onclick = async () => {
      if (geprueft !== ausnahmen().join(' ')) { meldung('Bitte zuerst den Probelauf ansehen.', true); return; }
      // Vor dem 1. Juli des Schuljahresendes: Bestätigung durch Eintippen (Test 14.12.2026: Rückfrage zu leicht weggeklickt)
      const folgen = `${n(probe.aufruecken, 'Kind rückt', 'Kinder rücken')} sofort auf, die Lehrkräfte sehen ab dann die Klassen von ${nach}. ${n(probe.abgang, 'Kind erhält', 'Kinder erhalten')} den Abgang zum ${datum(probe.abgang_datum)}.`;
      if (heuteIso() < Y.ende(von).slice(0, 4) + '-07-01') {
        const w = prompt(`Achtung: Das Schuljahr ${von} läuft noch bis ${datum(Y.ende(von))}. ${folgen}\n\nDer Wechsel gehört an das Schuljahresende. Nur wenn er wirklich jetzt gewollt ist, WECHSEL eingeben.`);
        if (w === null) return;
        if (w.trim().toUpperCase() !== 'WECHSEL') { meldung('Wechsel nicht ausgeführt.', true); return; }
      } else if (!confirm(`Schuljahreswechsel ${von} → ${nach} jetzt ausführen? ${folgen}`)) return;
      try { const r = await S.schuljahreswechsel(von, nach, ausnahmen(), true); meldung(`Schuljahreswechsel ausgeführt: ${n(r.aufruecken, 'Kind', 'Kinder')} aufgerückt, ${n(r.abgang, 'Abgang', 'Abgänge')}.`); renderAdmin(); }
      catch (e) { meldung(e.message, true); }
    };
    $('#h-klasse-los').onclick = async () => {
      const k = $('#h-kennung').value.trim(), sj = $('#h-sj').value.trim(), kl = $('#h-klasse').value;
      if (!k) { meldung('Bitte eine Kennung angeben.', true); return; }
      try { await S.setzeKlasse(k, sj, kl); meldung(`Kennung ${k}: Klasse ${kl.trim().toLowerCase()} im Schuljahr ${sj}.`); renderAdmin(); }
      catch (e) { meldung(e.message, true); }
    };
    $('#h-abgang-los').onclick = async () => {
      const k = $('#h-kennung').value.trim(), d = $('#h-abgang').value;
      if (!k) { meldung('Bitte eine Kennung angeben.', true); return; }
      try { await S.setzeAbgang(k, d || null); meldung(d ? `Kennung ${k}: Abgang am ${datum(d)}.` : `Kennung ${k}: Abgang entfernt.`); renderAdmin(); }
      catch (e) { meldung(e.message, true); }
    };
    $('#l-los').onclick = async () => {
      if (!confirm(`Daten von ${n(vor.faellig, 'Kind', 'Kindern')} und ${n(vor.leere_sitzungen, 'leerer Sitzung', 'leeren Sitzungen')} endgültig löschen? Vorher eine verschlüsselte Sicherung herunterladen.`)) return;
      try { const z = await S.loeschenJetzt(); await laden(); meldung(`Gelöscht: Daten von ${n(z, 'Kind', 'Kindern')}.`); renderAdmin(); }
      catch (e) { meldung('Löschen fehlgeschlagen: ' + e.message, true); }
    };
  }

  async function renderAdmin() {
    const el = $('#view-admin');
    const sjListe = [...new Set(state.tests.map(t => t.schuljahr))].sort();
    const anzTestdaten = state.tests.filter(t => String(t.datei || '').startsWith('TESTDATEN')).length;
    const testsHtml = `<div id="a-sjw-platz"></div><div class="card"><div class="card-head"><h2>Daten zurücksetzen</h2><span class="muted small">Löschen ist endgültig. Vorher ggf. Excel-Export sichern.</span></div>
        <div class="filters">
          <div class="field"><label for="a-sj">Schuljahr</label><select id="a-sj">${sjListe.map(s => `<option value="${esc(s)}">${esc(s)} (${state.tests.filter(t => t.schuljahr === s).length} Tests)</option>`).join('')}</select></div>
          <button class="btn danger" id="a-sj-del" ${sjListe.length ? '' : 'disabled'}>Alle Tests dieses Schuljahres löschen</button>
          <button class="btn danger" id="a-td-del" ${anzTestdaten ? '' : 'disabled'}>Alle Testdaten löschen (${anzTestdaten} Tests aus Dateien „TESTDATEN…“)</button>
        </div></div>
      <div class="card"><div class="card-head"><h2>Gespeicherte Tests</h2></div><div id="a-tests"></div></div>`;
    if (!S.online) {
      el.innerHTML = `<div class="card"><div class="card-head"><h2>Lokaler Modus</h2></div>
        <p class="small">Die Daten liegen nur in diesem Browser. Für den gemeinsamen Zugriff von Schulleitung und Lehrkräften tragen Sie die Supabase-Zugangsdaten in <code>js/config.js</code> ein (siehe README).</p>
        <div class="row"><button class="btn" id="a-exp">Sicherung herunterladen</button>
        <label class="btn">Sicherung einspielen<input type="file" id="a-imp" accept=".json" hidden></label>
        <button class="btn danger" id="a-del">Alle Daten löschen</button></div></div>${regelnKarte()}${testsHtml}`;
      regelnKarteAktivieren();
      $('#a-exp').onclick = () => download('diagnostik-sicherung.json', S.exportJson(), 'application/json');
      $('#a-imp').onchange = async e => { try { S.importJson(await e.target.files[0].text()); await laden(); meldung('Sicherung eingespielt.'); } catch (er) { meldung(er.message, true); } };
      $('#a-del').onclick = async () => { if (confirm('Wirklich alle lokal gespeicherten Daten löschen?')) { S.alleLokalLoeschen(); await laden(); } };
    } else {
      el.innerHTML = `
        <div class="card"><div class="card-head"><h2>Konten und Rollen</h2><span class="muted small">Neue Lehrkräfte: in Supabase unter Authentication › Users einladen</span></div><div id="a-prof">Lädt …</div></div>
        <div class="card"><div class="card-head"><h2>Klassen-Zuordnungen</h2><span class="muted small">Lehrkräfte sehen nur zugeordnete Klassen</span></div>
          <div class="filters" style="margin-bottom:12px">
            <div class="field" style="min-width:200px"><label>Lehrkraft</label><select id="z-user"></select></div>
            <div class="field"><label>Klasse</label><input type="text" id="z-klasse" placeholder="3d"></div>
            <div class="field"><label>Schuljahr</label><input type="text" id="z-sj" placeholder="2026/27"></div>
            <button class="btn primary" id="z-add">Zuordnen</button>
          </div><div id="a-zu"></div></div>${regelnKarte()}${testsHtml}`;
      regelnKarteAktivieren();
      try {
        const [prof, zu] = await Promise.all([S.profile(), S.zuordnungen()]);
        const byId = new Map(prof.map(p => [p.id, p]));
        tabelle($('#a-prof'), [
          { key: 'email', label: 'E-Mail' },
          { key: 'rolle', label: 'Rolle', sortable: false, html: p => `<select data-uid="${p.id}" ${p.id === state.session.user.id ? 'disabled' : ''}>
            ${Object.entries(ROLLEN).map(([k, n]) => `<option value="${k}" ${p.rolle === k ? 'selected' : ''}>${n}</option>`).join('')}</select>` }
        ], prof);
        $$('#a-prof select').forEach(s => s.onchange = async () => { try { await S.setzeRolle(s.dataset.uid, s.value); meldung('Rolle geändert.'); } catch (e) { meldung(/profile_rolle_check/.test(e.message) ? 'Die Rolle Fachkonferenz gibt es in der Datenbank erst nach Migration 0002.' : e.message, true); renderAdmin(); } });
        $('#z-user').innerHTML = prof.filter(p => p.rolle === 'lehrkraft').map(p => `<option value="${p.id}">${esc(p.email)}</option>`).join('');
        $('#z-sj').value = [...new Set(state.tests.map(t => t.schuljahr))].sort().pop() || '';
        tabelle($('#a-zu'), [
          { key: 'u', label: 'Lehrkraft', html: z => esc((byId.get(z.user_id) || {}).email || z.user_id) },
          { key: 'klasse', label: 'Klasse' }, { key: 'schuljahr', label: 'Schuljahr' },
          { key: 'x', label: '', sortable: false, html: z => `<button class="btn small danger" data-zid="${z.id}">Entfernen</button>` }
        ], zu);
        $$('#a-zu button[data-zid]').forEach(b => b.onclick = async () => { await S.loescheZuordnung(+b.dataset.zid); renderAdmin(); });
        $('#z-add').onclick = async () => {
          const u = $('#z-user').value, k = $('#z-klasse').value.trim(), sj = $('#z-sj').value.trim();
          if (!u || !k || !/^\d{4}\/\d{2}$/.test(sj)) { meldung('Lehrkraft, Klasse und Schuljahr (JJJJ/JJ) angeben.', true); return; }
          try { await S.neueZuordnung(u, k, sj); renderAdmin(); } catch (e) { meldung(e.message, true); }
        };
      } catch (e) { $('#a-prof').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
    }
    sicherungKarte(el);
    schuljahrKarte($('#a-sjw-platz'));
    el.insertAdjacentHTML('afterbegin', `<div class="card"><div class="card-head"><h2>Für IServ exportieren</h2>
        <span class="muted small">Erzeugt die Arbeitsmappe für die IServ-Wolke mit allen ${state.tests.length} Tests, Jahrgangsspiegel, Übersicht, Analysen, Verlauf je Kennung und freigegebenen Förderplänen</span></div>
      <p class="small">Die Datei in IServ unter Dateien › Wolke › Diagnostik hochladen und die alte Fassung ersetzen. Sie enthält nur Kennungen, keine Namen. Was in IServ von Hand nachgetragen wurde, steht nicht in der neuen Datei.</p>
      <div class="row"><button class="btn primary" id="a-iserv" ${state.tests.length ? '' : 'disabled'}>IServ-Datei herunterladen</button><span class="small" id="a-iserv-info"></span></div></div>`);
    $('#a-iserv').onclick = async () => {
      const info = $('#a-iserv-info'); info.textContent = 'Wird erstellt …';
      try {
        let notizen = []; try { notizen = await S.notizen(); } catch (e) { /* ohne Notizen */ }
        let plaene = []; try { plaene = await S.freigegebenePlaene(); } catch (e) { meldung('Förderpläne nicht geladen, Export ohne Förderpläne: ' + e.message, true); }
        const r = await window.IServExport.erstelle(state.tests, notizen, plaene);
        const heute = new Date().toISOString().slice(0, 10);
        download(`Diagnostik_Sonnenschule_${heute}.xlsx`, r.blob, r.blob.type);
        info.innerHTML = `${r.anzahl.toLocaleString('de-DE')} Zeilen exportiert (Schuljahre ${esc(r.schuljahre.join(', '))}), Blatt „Verlauf“, ${r.plaene === 1 ? '1 freigegebener Förderplan' : r.plaene + ' freigegebene Förderpläne'}.` +
          (r.ohneHalbjahr.length ? `<div class="msg err small" style="margin-top:6px">Halbjahr unbekannt, bitte in IServ in Spalte B nachtragen: ${r.ohneHalbjahr.map(esc).join('; ')}</div>` : '');
      } catch (e) { info.textContent = ''; meldung('Export fehlgeschlagen: ' + e.message, true); }
    };
    const loeschen = async (opt, frage) => {
      if (!confirm(frage)) return;
      try { const n = await S.loescheMehrere(opt); await laden(); meldung(`${n ?? 'Alle'} Tests gelöscht.`); renderAdmin(); }
      catch (e) { meldung('Löschen fehlgeschlagen: ' + e.message, true); }
    };
    $('#a-sj-del').onclick = () => { const sj = $('#a-sj').value; loeschen({ schuljahr: sj }, `Alle Tests, Ergebnisse und Notizen des Schuljahres ${sj} endgültig löschen?`); };
    $('#a-td-del').onclick = () => loeschen({ dateiPrefix: 'TESTDATEN' }, `Alle ${anzTestdaten} Tests aus Testdaten-Dateien endgültig löschen?`);
    const tests = state.tests.slice().sort(sortTests);
    tabelle($('#a-tests'), [
      { key: 'klasse', label: 'Klasse' }, { key: 'schuljahr', label: 'Schuljahr' },
      { key: 'v', label: 'Test', html: t => esc(t.testversion || t.verfahren) },
      { key: 'testdatum', label: 'Datum', html: t => datum(t.testdatum) },
      { key: 'datei', label: 'Datei', html: t => `<span class="muted small">${esc(t.datei || '')}</span>` },
      { key: 'x', label: '', sortable: false, html: t => `<button class="btn small danger" data-tid="${t.id}">Löschen</button>` }
    ], tests);
    $$('#a-tests button[data-tid]').forEach(b => b.onclick = async () => {
      if (!confirm('Diesen Test mit allen Ergebnissen löschen?')) return;
      try { await S.loescheTest(isNaN(+b.dataset.tid) ? b.dataset.tid : +b.dataset.tid); await laden(); } catch (e) { meldung(e.message, true); }
    });
  }

  /* ================= Rahmen ================= */
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  let toastTimer;
  function meldung(text, fehler) {
    const t = $('#toast'); t.textContent = text; t.className = 'msg ' + (fehler ? 'err' : 'ok'); t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = 'none', 4000);
  }
  const CTX = { state, S, esc, fmt, tWert, hauptskala, skalen, skalaName, erg, download, meldung: (t, f) => meldung(t, f), stufenZahl, stufenTabelle };
  const renderSpiegel = () => window.Spiegel ? window.Spiegel.render(CTX) : null;
  /* ---------- Hilfe je Ansicht (B-63): kurz, in Alltagssprache ---------- */
  const HILFE_AUSWERTEN = { titel: 'Auswertungen', punkte: ['Diese Seiten fassen Klassen, Jahrgänge und die Schule zusammen.', 'Die Zahlen sind T-Werte: 50 ist der Durchschnitt, 40 bis 60 gilt als durchschnittlich.', 'Für die eigene Klasse reicht meist Start › „Meine Klasse“.'] };
  const HILFE = {
    start: { titel: 'Startseite', punkte: ['„Meine Klasse“ zeigt, welche Kinder Förderung brauchen.', '„Ein Kind“: Kennung eintippen und „Öffnen“.', '„Das steht an“ nennt, was fällig ist, zum Beispiel die Überprüfung eines Förderplans.', 'Alles Weitere steht unten unter „Weitere Bereiche“.'] },
    klasse: { titel: 'Meine Klasse', punkte: ['Oben steht, wie viele Kinder „Fördern“, „Beobachten“ oder „Im Plan“ sind. Ein Kind zählt nach seinem schwächsten Bereich.', '„Öffnen“ führt zum Kind.', '„Zahlen zeigen“ öffnet T-Werte, Klassenprofil, Export und Druck.'] },
    kind: { titel: 'Ein Kind', punkte: ['Je Fach: Ampel, ein Satz zum Stand und der nächste Schritt. Das ist ein Vorschlag aus Testergebnissen, keine Diagnose.', 'Förderstufe festlegen: im Fach „Verlauf, Förderstufe und alle Befunde“ öffnen.', 'Förderplan unten: Vorschlag erstellen, anpassen, „Entwurf speichern“, erst dann „Freigeben“.', 'Namen nie in die App schreiben, nur auf den Ausdruck.'] },
    foerder: { titel: 'Wer braucht Förderung?', punkte: ['Alle Kinder mit Förderbedarf über alle Tests.', 'Eine Kennung antippen: Förderempfehlung mit Begründung.', 'Drucken über den Knopf oben.'] },
    sitzung: { titel: 'Kurzaufgabe', punkte: ['Klasse, Aufgabenset und Dauer wählen, „Sitzung starten“. Es erscheint ein Code mit 6 Zeichen.', 'Die Kinder öffnen am iPad die Kinderseite, geben den Code ein und tippen auf ihre Karte.', '„Ergebnis“ zeigt, was gelöst ist. Freitext-Antworten dort als „richtig“ oder „nicht richtig“ bewerten. Zum Schluss „Beenden“.'] },
    aufgaben: { titel: 'Aufgaben pflegen', punkte: ['Nur eigene Aufgaben der Schule, nie aus geschützten Tests (HSP, SLS, STOLLE, LRP …).', 'Je Kompetenz mindestens 4 Aufgaben, sonst zeigt die Auswertung keine Stufe.', '„Beispielsets übernehmen“ legt vier Sets zum Erproben an.'] },
    import: { titel: 'Ergebnisse importieren', punkte: ['Datei ablegen oder auswählen, prüfen, „Alle speichern“.', 'Gespeichert werden nur Tests Ihrer Klassen.', 'Während der Erprobung nur Dateien, deren Name mit TESTDATEN beginnt.'] },
    admin: { titel: 'Verwaltung', punkte: ['Konten und Rollen, Klassen-Zuordnungen, verschlüsselte Sicherung, Schuljahreswechsel.', 'Nur für die Schulleitung.'] },
    overview: HILFE_AUSWERTEN, stufe: HILFE_AUSWERTEN, jahrgang: HILFE_AUSWERTEN, spiegel: HILFE_AUSWERTEN, analysen: HILFE_AUSWERTEN
  };
  function zeigeHilfe() {
    const d = $('#hilfe'); if (!d) return;
    const h = HILFE[state.view] || HILFE.start;
    d.innerHTML = `<h2 id="hilfe-titel">Hilfe: ${esc(h.titel)}</h2><ul>${h.punkte.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      <p class="hilfe-ampel">${ampelChip('rot')} ${ampelChip('gelb')} ${ampelChip('gruen')}</p>
      <p class="muted small">Fördern: deutlich unter dem Durchschnitt · Beobachten: knapp darunter · Im Plan: im oder über dem Durchschnitt. Weitere Fragen: Schulleitung.</p>
      <div class="row"><button class="btn primary" id="hilfe-zu" type="button">Schließen</button></div>`;
    $('#hilfe-zu').onclick = () => d.close();
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  if ($('#hilfe-open')) $('#hilfe-open').onclick = zeigeHilfe;
  if ($('#hilfe')) $('#hilfe').addEventListener('click', (e) => { if (e.target.id === 'hilfe') e.target.close(); });
  const RENDER = { start: renderStart, analysen: () => window.Analysen && window.Analysen.render(CTX), spiegel: renderSpiegel, overview: renderOverview, klasse: renderKlasse, stufe: renderStufe, jahrgang: renderJahrgang, foerder: renderFoerder, kind: renderKind, import: renderImport, admin: renderAdmin, sitzung: renderSitzung, aufgaben: renderAufgaben };
  /* ================= Startseite und Arbeitsbereiche (B-52) ================= */
  const BEREICH_NAME = { auswerten: 'Auswerten', einzelfall: 'Einzelfall', daten: 'Daten', sitzung: 'Kurzaufgaben' };
  const BEREICH_START = { auswerten: 'overview', einzelfall: 'kind', daten: 'import', sitzung: 'sitzung' };
  const bereicheVon = (view) => { const t = $(`.tab[data-view="${view}"]`); return t ? t.dataset.bereich.split(' ') : []; };
  function darfDaten() { return !S.online || (state.session && state.session.rolle === 'leitung'); }
  function setzeBereich(view) {
    if (view !== 'start') {
      const b = bereicheVon(view);
      if (!b.includes(state.bereich)) state.bereich = b[0];
      try { localStorage.setItem('dfg-bereich', state.bereich); } catch (e) { /* privat */ }
    }
    const inStart = view === 'start';
    $$('.tab').forEach(t => {
      const b = t.dataset.bereich.split(' ');
      let sichtbar = b.includes('alle') ? !inStart : !inStart && b.includes(state.bereich);
      if (t.dataset.view === 'admin' && !darfDaten()) sichtbar = false;
      if (t.dataset.view === 'sitzung' && !darfSitzung()) sichtbar = false;
      if (t.dataset.view === 'aufgaben' && !darfAufgaben()) sichtbar = false;
      t.classList.toggle('aus', !sichtbar);
    });
    $('#tab-bereich').textContent = inStart ? '' : BEREICH_NAME[state.bereich] || '';
    $('#app-tabs').classList.toggle('hidden', inStart);
    $('#filterleiste').classList.toggle('hidden', inStart || (state.bereich !== 'auswerten' && view !== 'foerder'));
  }
  /** B-27: Erinnerung an Überprüfungstermine (freigegebene Pläne, Termin in den nächsten 7 Tagen oder überschritten) */
  /** „Das steht an“ auf der Startseite (B-59): fällige Überprüfungen, Sicherung; sonst ein ruhiger Hinweis */
  async function startFaellig() {
    const box = $('#st-faellig'); if (!box) return;
    const zeilen = [];
    if (rolle() !== 'fachkonferenz' && window.Foerderplan) {
      let l = []; try { l = await S.faelligeUeberpruefungen(window.Foerderplan.plusTage(heuteIso(), 7)); } catch (e) { l = []; }
      const max = 8;
      l.slice(0, max).forEach(p => zeilen.push(`<div class="an-zeile">${ampelChip(p.ueberpruefung <= heuteIso() ? 'rot' : 'gelb')}
        <span class="an-text">Förderplan überprüfen: <b>${esc(p.kind)}</b> ${p.ueberpruefung < heuteIso() ? 'seit' : 'bis'} ${datum(p.ueberpruefung)}</span>
        <button class="btn primary" data-fp-kind="${esc(p.kind)}" type="button">Öffnen</button></div>`));
      if (l.length > max) zeilen.push(`<p class="muted small">und ${l.length - max} weitere Förderpläne</p>`);
    }
    if (S.online && darfDaten() && (tageSeit(letzteSicherung()) == null || tageSeit(letzteSicherung()) > 7))
      zeilen.push(`<div class="an-zeile">${ampelChip('gelb')}<span class="an-text">Verschlüsselte Sicherung: ${letzteSicherung() ? 'letzte vor ' + tageSeit(letzteSicherung()) + ' Tagen' : 'von diesem Gerät noch keine'}. Bitte wöchentlich sichern.</span>
        <button class="btn" id="st-sichern" type="button">Zur Sicherung</button></div>`);
    if (!box.isConnected) return;
    box.innerHTML = zeilen.length ? zeilen.join('') : `<div class="an-zeile">${ampelChip('gruen')}<span class="an-text muted">Nichts Dringendes. Fällige Förderpläne erscheinen hier 7 Tage vor dem Termin.</span></div>`;
    $$('[data-fp-kind]', box).forEach(b => b.onclick = () => { state.bereich = 'einzelfall'; oeffneProfil(b.dataset.fpKind); });
    const si = $('#st-sichern'); if (si) si.onclick = () => zeige('admin');
  }
  function renderStart() {
    const el = $('#view-start');
    const alle = [...new Set(state.tests.flatMap(t => t.ergebnisse.map(e => e.kennung)))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    const klassen = [...new Set(state.tests.map(t => t.klasse))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
    const fk = rolle() === 'fachkonferenz';
    const dritte = darfSitzung()
      ? `<button class="start-kachel" id="st-sitzung" type="button"><span class="icon" aria-hidden="true">▢</span><h3>Kurzaufgabe starten</h3><span>Die Kinder lösen am iPad, die App wertet aus.</span></button>`
      : darfAufgaben() ? `<button class="start-kachel" id="st-aufgaben" type="button"><span class="icon" aria-hidden="true">▢</span><h3>Aufgaben pflegen</h3><span>Aufgabensets und Kompetenzen der Schule.</span></button>` : '';
    const links = [
      `<button class="linkbtn" id="st-auswerten" type="button">${darfDaten() ? 'Auswertungen der Schule' : 'Weitere Auswertungen'}</button>`,
      !fk ? '<button class="linkbtn" id="st-import" type="button">Ergebnisse importieren</button>' : '',
      darfSitzung() && darfAufgaben() ? '<button class="linkbtn" id="st-aufgaben" type="button">Aufgaben pflegen</button>' : '',
      darfDaten() ? '<button class="linkbtn" id="st-admin" type="button">Verwaltung</button>' : ''].filter(Boolean);
    el.innerHTML = `
      <div class="start-kopf"><h2>Was möchten Sie tun?</h2>
        <p class="muted small">${klassen.length === 1 ? 'Klasse ' + esc(klassen[0]) : klassen.length + ' Klassen'} · ${alle.length} Kinder · ${state.tests.length} Tests</p></div>
      <div class="start-wahl">
        <button class="start-kachel" id="st-klasse" type="button">
          <span class="icon" aria-hidden="true">▦</span>
          <h3>${klassen.length === 1 ? 'Meine Klasse' : 'Eine Klasse'}</h3>
          <span>Wer braucht Förderung? Alle Kinder auf einen Blick, nach Ampel sortiert.</span>
        </button>
        <div class="start-kachel" id="st-einzelfall" role="group" aria-label="Ein Kind">
          <span class="icon" aria-hidden="true">●</span>
          <h3>Ein Kind</h3>
          <span>Befunde, Förderplan und nächster Schritt für ein Kind.</span>
          <div class="start-suche">
            <div class="field" style="flex:1 1 140px"><label for="st-kennung">Kennung</label><input type="text" id="st-kennung" list="st-kennungen" placeholder="z. B. ${esc(alle[0] || 'ab12c')}" autocomplete="off"></div>
            <datalist id="st-kennungen">${alle.map(k => `<option value="${esc(k)}">`).join('')}</datalist>
            <button class="btn primary" id="st-profil" type="button">Öffnen</button>
          </div>
          <button class="btn" id="st-liste" type="button">Wer braucht Förderung?</button>
        </div>
        ${dritte}
      </div>
      <div class="card start-an"><div class="card-head"><h2>Das steht an</h2></div><div id="st-faellig"><p class="muted small">Wird geladen …</p></div></div>
      <div class="start-links"><span class="muted">Weitere Bereiche:</span>${links.join('')}</div>`;
    $('#st-klasse').onclick = () => { state.bereich = 'auswerten'; zeige('klasse'); };
    $('#st-auswerten').onclick = () => zeige('overview');
    const oeffne = () => {
      const k = $('#st-kennung').value.trim();
      if (!k) { state.bereich = 'einzelfall'; zeige('kind'); return; }
      const treffer = alle.find(x => x.toLowerCase() === k.toLowerCase());
      if (!treffer) { meldung(`Kennung „${k}“ nicht gefunden.`, true); return; }
      state.bereich = 'einzelfall'; oeffneProfil(treffer);
    };
    $('#st-profil').onclick = oeffne;
    $('#st-kennung').onkeydown = (e) => { if (e.key === 'Enter') oeffne(); };
    $('#st-liste').onclick = () => { state.bereich = 'einzelfall'; zeige('foerder'); };
    if ($('#st-import')) $('#st-import').onclick = () => zeige('import');
    const ad = $('#st-admin'); if (ad) ad.onclick = () => zeige('admin');
    const si = $('#st-sitzung'); if (si) si.onclick = () => zeige('sitzung');
    $$('#st-aufgaben').forEach(au => au.onclick = () => zeige('aufgaben'));
    startFaellig();
  }
  /* ================= Aufgabenpflege (B-19): Schulleitung und Fachkonferenz ================= */
  function darfAufgaben() { return !S.online || (state.session && ['leitung', 'fachkonferenz'].includes(state.session.rolle)); }
  const KOMP_BEREICH = { 'D-LES': 'Lesen', 'D-RS': 'Rechtschreibung', 'D-SPR': 'Sprachgebrauch', 'M-ZO': 'Mathematik', 'M-RF': 'Mathematik', 'M-GM': 'Mathematik', 'M-DW': 'Mathematik' };
  const KURZ_BEREICHE = ['Lesen', 'Rechtschreibung', 'Sprachgebrauch', 'Mathematik'];
  let aufSet = null;   // gewähltes Set
  async function renderAufgaben() {
    const el = $('#view-aufgaben');
    if (!darfAufgaben()) { el.innerHTML = '<div class="card"><p>Aufgaben pflegen Schulleitung und Fachkonferenz.</p></div>'; return; }
    el.innerHTML = '<div class="card"><p class="muted">Lade …</p></div>';
    let sets, komp, set = null;
    try {
      [sets, komp] = await Promise.all([S.aufgabensets(), S.kompetenzen()]);
      if (sets && aufSet && sets.some(x => x.id === aufSet)) set = await S.aufgabenset(aufSet);
    } catch (e) { el.innerHTML = `<div class="card"><p class="msg err">Aufgaben konnten nicht geladen werden: ${esc(e.message)}</p></div>`; return; }
    if (sets === null) { el.innerHTML = '<div class="card"><h2>Aufgaben</h2><p class="msg">In der Datenbank fehlt Migration 0005 (Kurzaufgaben).</p></div>'; return; }
    const kompName = new Map(komp.map(k => [k.id, k.beschreibung]));
    const eigen = (x) => !x.demo;
    el.innerHTML = `
      <div class="card"><h2>Aufgabensets</h2>
        <p class="muted small">Nur eigene Aufgaben der Schule, kriteriumsorientiert. Keine Aufgaben, Wortlisten oder Bilder aus geschützten Tests (HSP, SLS, STOLLE, LRP …). Je Kompetenz mindestens ${Kurz.KRITERIEN.mindestanzahl} Aufgaben, sonst zeigt die Auswertung keine Stufe.</p>
        ${sets.length ? `<div class="table-wrap"><table><thead><tr><th>Titel</th><th>Klasse</th><th>Bereich</th><th class="num">Aufgaben</th><th></th></tr></thead><tbody>
          ${sets.map(x => `<tr${x.id === aufSet ? ' class="gewaehlt"' : ''}><td>${esc(x.titel)}${x.demo ? ' <span class="badge">Demo</span>' : ''}</td><td>${x.jahrgang}</td><td>${esc(x.bereich)}</td><td class="num">${x.anzahl}</td>
            <td class="si-aktion"><button class="btn small" data-set="${esc(x.id)}" type="button">${eigen(x) ? 'Bearbeiten' : 'Ansehen'}</button></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Noch keine Sets.</p>'}
        ${S.online ? `<p class="small" style="margin:8px 0"><button class="btn" id="as-beispiele" type="button">Beispielsets übernehmen</button>
          <span class="muted">Vier Sets zum Erproben (Mathematik, Lesen, Rechtschreibung Kl. 2, Sprachgebrauch Kl. 3), Kompetenzen mit den Nummern 91 und 92. Bereits vorhandene werden übersprungen.</span></p>` : ''}
        <h3>Neues Set</h3>
        <div class="si-zeile">
          <div class="field" style="flex:1 1 240px"><label for="as-titel">Titel</label><input type="text" id="as-titel" maxlength="80" placeholder="z. B. Mathematik Klasse 2, Herbst"></div>
          <div class="field"><label for="as-jg">Klasse</label><select id="as-jg">${[1, 2, 3, 4].map(j => `<option>${j}</option>`).join('')}</select></div>
          <div class="field"><label for="as-ber">Bereich</label><select id="as-ber">${KURZ_BEREICHE.map(b => `<option>${b}</option>`).join('')}</select></div>
          <button class="btn primary" id="as-neu" type="button">Set anlegen</button>
        </div>
      </div>
      ${set ? setKarte(set, komp, kompName) : ''}
      <div class="card"><h2>Kompetenzen <span class="muted small">${komp.length}</span></h2>
        ${komp.length ? `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Bereich</th><th>Beschreibung</th></tr></thead><tbody>
          ${komp.map(k => `<tr><td><code>${esc(k.id)}</code></td><td>${esc(k.bereich)}</td><td>${esc(k.beschreibung)}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="msg">Noch keine Kompetenzen. Das Kompetenzmodell beschließt die Fachkonferenz (B-15, Vorlage kompetenzmodell.yaml). Ohne Kompetenz lässt sich keine Aufgabe speichern.</p>'}
        <details${komp.length ? '' : ' open'}><summary>Kompetenz anlegen</summary>
          <div class="si-zeile">
            <div class="field"><label for="kp-ber">Bereich</label><select id="kp-ber">${Object.entries(KOMP_BEREICH).map(([p, b]) => `<option value="${p}">${p} · ${b}</option>`).join('')}</select></div>
            <div class="field"><label for="kp-bis">Erwartung bis Ende</label><select id="kp-bis"><option value="2">Klasse 2</option><option value="4">Klasse 4</option></select></div>
            <div class="field" style="flex:1 1 260px"><label for="kp-text">Beschreibung</label><input type="text" id="kp-text" maxlength="200" placeholder="z. B. Zahlen bis 100 darstellen und vergleichen"></div>
          </div>
          <div class="si-zeile">
            <div class="field" style="flex:1 1 260px"><label for="kp-ziel">Förderziel-Vorlage</label><input type="text" id="kp-ziel" maxlength="200" placeholder="Das Kind kann …"></div>
            <div class="field" style="flex:1 1 260px"><label for="kp-quelle">Quelle</label><input type="text" id="kp-quelle" maxlength="120" placeholder="Lehrplan Mathematik NRW 2021, S. … oder Beschluss Fachkonferenz"></div>
            <button class="btn" id="kp-neu" type="button">Kompetenz speichern</button>
          </div>
        </details>
      </div>`;
    $$('[data-set]').forEach(b => { b.onclick = () => { aufSet = b.dataset.set; renderAufgaben(); }; });
    const bsp = $('#as-beispiele');
    if (bsp) bsp.onclick = async () => {
      if (!confirm('Beispielsets übernehmen? Die Aufgaben sind eigene Beispiele der Projektleitung, nicht aus geschützten Tests. Mit Ihrem Konto bestätigen Sie sie als Eigenentwicklung. Die Fachkonferenz kann sie später ändern oder löschen.')) return;
      bsp.disabled = true;
      try { const r = await S.beispielsetsUebernehmen(); meldung(r.sets ? `${r.sets} Beispielsets mit ${r.aufgaben} Aufgaben übernommen, ${r.kompetenzen} Kompetenzen neu.` : 'Alle Beispielsets sind schon vorhanden.'); renderAufgaben(); }
      catch (e) { meldung('Übernehmen fehlgeschlagen: ' + e.message + ' Erneut tippen setzt fort; Vorhandenes bleibt.', true); bsp.disabled = false; }
    };
    $('#as-neu').onclick = async () => {
      const titel = $('#as-titel').value.trim();
      if (titel.length < 3) { meldung('Titel mit mindestens 3 Zeichen.', true); return; }
      try { aufSet = await S.speichereAufgabenset({ titel, jahrgang: +$('#as-jg').value, bereich: $('#as-ber').value }); meldung('Set angelegt.'); renderAufgaben(); }
      catch (e) { meldung('Set nicht angelegt: ' + e.message, true); }
    };
    $('#kp-neu').onclick = async () => {
      const pre = $('#kp-ber').value, text = $('#kp-text').value.trim(), ziel = $('#kp-ziel').value.trim(), quelle = $('#kp-quelle').value.trim();
      if (text.length < 5 || ziel.length < 5 || quelle.length < 3) { meldung('Beschreibung, Förderziel-Vorlage und Quelle ausfüllen.', true); return; }
      const nr = Math.max(0, ...komp.filter(k => k.id.startsWith(pre + '-')).map(k => +k.id.slice(-2))) + 1;
      if (nr > 99) { meldung('Keine freie Nummer mehr.', true); return; }
      const id = pre + '-' + String(nr).padStart(2, '0');
      try { await S.speichereKompetenz({ id, bereich: KOMP_BEREICH[pre], jahrgang_bis_ende: +$('#kp-bis').value, beschreibung: text, foerderziel_vorlage: ziel, quelle }); meldung(`Kompetenz ${id} gespeichert.`); renderAufgaben(); }
      catch (e) { meldung('Kompetenz nicht gespeichert: ' + e.message, true); }
    };
    if (set) setAktionen(set, komp);
  }

  function aufgabeKurz(a) {
    const i = a.inhalt || {}, l = a.loesung && a.loesung.wert;
    const loes = a.typ === 'freitext' ? '<span class="muted">Lehrkraft bewertet</span>'
      : a.typ === 'zuordnen' ? Object.entries(l || {}).map(([x, y]) => esc(x) + ' → ' + esc(y)).join(', ')
      : a.typ === 'legen' ? (i.bausteine || []).map(esc).join(' | ') + ' → ' + esc(l)
      : a.typ === 'auswahl' ? (i.optionen || []).map(o => o === l ? `<b>${esc(o)}</b>` : esc(o)).join(' / ')
      : esc(l);
    return `${esc(i.frage)}<div class="muted small">${esc(Kurz.TYPEN[a.typ] || a.typ)} · ${loes}</div>`;
  }
  function setKarte(set, komp, kompName) {
    const fest = !!set.demo || String(set.id).startsWith('demo-');
    const passend = komp.filter(k => k.bereich === set.bereich);
    const jeKomp = {}; set.aufgaben.filter(a => a.typ !== 'freitext').forEach(a => { jeKomp[a.kompetenz] = (jeKomp[a.kompetenz] || 0) + 1; });
    const zuWenig = Object.entries(jeKomp).filter(([, n]) => n < Kurz.KRITERIEN.mindestanzahl);
    return `<div class="card" id="as-karte"><h2>${esc(set.titel)} <span class="muted small">Klasse ${set.jahrgang} · ${esc(set.bereich)}${set.genutzt ? ` · in ${set.genutzt} Sitzungen genutzt` : ''}</span></h2>
      ${fest ? '<p class="msg">Demo-Set: nur zum Ansehen.</p>' : ''}
      ${zuWenig.length ? `<p class="msg small">Weniger als ${Kurz.KRITERIEN.mindestanzahl} automatisch bewertete Aufgaben: ${zuWenig.map(([k, n]) => esc(k) + ' (' + n + ')').join(', ')}. Die Auswertung zeigt dafür keine Stufe.</p>` : ''}
      ${set.aufgaben.length ? `<div class="table-wrap"><table><thead><tr><th class="num">Nr.</th><th>Aufgabe</th><th>Kompetenz</th><th class="num">Niveau</th>${fest ? '' : '<th></th>'}</tr></thead><tbody>
        ${set.aufgaben.map((a, j) => `<tr><td class="num">${j + 1}</td><td>${aufgabeKurz(a)}</td><td title="${esc(kompName.get(a.kompetenz) || '')}"><code>${esc(a.kompetenz)}</code></td><td class="num">${a.niveau || ''}</td>
          ${fest ? '' : `<td class="si-aktion"><button class="btn small" data-hoch="${j}" type="button" ${j ? '' : 'disabled'} aria-label="nach oben">↑</button> <button class="btn small" data-runter="${j}" type="button" ${j < set.aufgaben.length - 1 ? '' : 'disabled'} aria-label="nach unten">↓</button> <button class="btn small" data-raus="${j}" type="button">Entfernen</button></td>`}</tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Noch keine Aufgaben.</p>'}
      ${fest ? '' : `
      <h3>Aufgabe hinzufügen</h3>
      ${passend.length ? '' : `<p class="msg">Für ${esc(set.bereich)} gibt es noch keine Kompetenz. Bitte unten zuerst eine anlegen.</p>`}
      <div class="si-zeile">
        <div class="field" style="flex:1 1 220px"><label for="af-komp">Kompetenz</label><select id="af-komp">${passend.map(k => `<option value="${esc(k.id)}">${esc(k.id)} · ${esc(k.beschreibung)}</option>`).join('')}</select></div>
        <div class="field"><label for="af-typ">Typ</label><select id="af-typ">${Object.entries(Kurz.TYPEN).map(([t, n]) => `<option value="${t}">${esc(n)}</option>`).join('')}</select></div>
        <div class="field"><label for="af-niv">Niveau</label><select id="af-niv"><option>1</option><option>2</option><option>3</option></select></div>
      </div>
      <div class="field"><label for="af-frage">Frage (wird vorgelesen)</label><input type="text" id="af-frage" maxlength="300"></div>
      <div id="af-extra" style="margin-top:10px"></div>
      <label class="small af-eigen"><input type="checkbox" id="af-eigen"> Eigenentwicklung: Die Aufgabe stammt nicht aus einem geschützten Testverfahren oder Testheft.</label>
      <div class="si-zeile"><button class="btn primary" id="af-speichern" type="button" ${passend.length ? '' : 'disabled'}>Aufgabe speichern</button>
        ${set.genutzt ? '' : '<button class="btn" id="as-loeschen" type="button">Set löschen</button>'}</div>
      <div id="af-fehler" class="msg err small hidden"></div>`}
    </div>`;
  }
  function setAktionen(set, komp) {
    const ids = set.aufgaben.map(a => a.id);
    const ordne = async (neu) => { try { await S.ordneAufgaben(set.id, neu); renderAufgaben(); } catch (e) { meldung('Fehler: ' + e.message, true); } };
    $$('[data-hoch]').forEach(b => { b.onclick = () => { const j = +b.dataset.hoch, n = ids.slice(); [n[j - 1], n[j]] = [n[j], n[j - 1]]; ordne(n); }; });
    $$('[data-runter]').forEach(b => { b.onclick = () => { const j = +b.dataset.runter, n = ids.slice(); [n[j + 1], n[j]] = [n[j], n[j + 1]]; ordne(n); }; });
    $$('[data-raus]').forEach(b => { b.onclick = () => { if (confirm('Aufgabe aus dem Set entfernen? Ergebnisse früherer Sitzungen bleiben erhalten.')) ordne(ids.filter((_, j) => j !== +b.dataset.raus)); }; });
    const typ = $('#af-typ'); if (!typ) return;
    const extra = () => {
      const t = typ.value, ta = (id, ph, hilfe) => `<div class="field"><label for="${id}">${hilfe}</label><textarea id="${id}" rows="4" placeholder="${ph}"></textarea></div>`;
      $('#af-extra').innerHTML = t === 'auswahl' ? ta('af-opt', '47\n74', 'Antworten, eine je Zeile') + '<div class="field" style="max-width:260px"><label for="af-richtig">Richtige Antwort</label><select id="af-richtig"></select></div>'
        : t === 'zahl' ? '<div class="field" style="max-width:200px"><label for="af-zahl">Lösung (Zahl)</label><input type="text" id="af-zahl" inputmode="decimal"></div>'
        : t === 'zuordnen' ? ta('af-paare', '3 + 4 = 7\n2 + 6 = 8', 'Paare, je Zeile „links = rechts“ (rechts wird beim Kind gemischt)')
        : t === 'legen' ? '<div class="field"><label for="af-baus">Bausteine in richtiger Reihenfolge, getrennt durch |</label><input type="text" id="af-baus" placeholder="Son | ne"></div>'
        : '<p class="muted small">Freitext bewertet die Lehrkraft. Er zählt erst danach in der Lösungsquote.</p>';
      const opt = $('#af-opt');
      if (opt) opt.oninput = () => { const o = opt.value.split('\n').map(x => x.trim()).filter(Boolean); $('#af-richtig').innerHTML = o.map((x, j) => `<option value="${j}">${esc(x)}</option>`).join(''); };
    };
    typ.onchange = extra; extra();
    $('#af-speichern').onclick = async () => {
      const v = (id) => { const e = $('#' + id); return e ? e.value : ''; };
      const a = Kurz.ausMaske({ kompetenz: v('af-komp'), jahrgang: set.jahrgang, niveau: v('af-niv'), typ: typ.value, frage: v('af-frage'),
        optionen: v('af-opt'), richtig: v('af-richtig'), zahl: v('af-zahl'), paare: v('af-paare'), bausteine: v('af-baus'), eigenentwicklung: $('#af-eigen').checked });
      const f = Kurz.pruefeAufgabe(a), box = $('#af-fehler');
      if (f.length) { box.innerHTML = f.map(esc).join('<br>'); box.classList.remove('hidden'); return; }
      box.classList.add('hidden');
      try { await S.speichereAufgabe(set.id, a); meldung('Aufgabe gespeichert.'); await renderAufgaben(); const k = $('#as-karte'); if (k) k.scrollIntoView(); }
      catch (e) { meldung('Aufgabe nicht gespeichert: ' + e.message, true); }
    };
    const del = $('#as-loeschen');
    if (del) del.onclick = async () => {
      if (!confirm(`Set „${set.titel}“ löschen? Die Aufgaben bleiben in der Datenbank.`)) return;
      try { await S.loescheAufgabenset(set.id); aufSet = null; meldung('Set gelöscht.'); renderAufgaben(); } catch (e) { meldung(e.message, true); }
    };
  }

  /* ================= Testsitzung mit Kurzaufgaben (B-16, B-18, B-20) ================= */
  const STUFE_KLASSE = { erreicht: 'gruen', teilweise: 'gelb', 'noch nicht': 'rot' };
  const lqText = (w) => !w || !w.bewertet ? '–' : Math.round(w.lq * 100) + ' %';
  const stufeText = (w) => !w || !w.bewertet ? '' : w.stufe ? `<span class="ampel ${STUFE_KLASSE[w.stufe]}">${w.stufe}</span>` : '<span class="muted small" title="weniger als ' + Kurz.KRITERIEN.mindestanzahl + ' bewertete Aufgaben">zu wenige</span>';
  /** B-20: Lösungsquote und Stufe je Kompetenz, für die Sitzung und je Kennung */
  function kompetenzTabelle(x, r, namen) {
    if (!r.kompetenzen.length) return '<p class="muted small">Noch keine Antworten.</p>';
    const n = (k) => namen.get(k) ? `${esc(k)} <span class="muted small">${esc(namen.get(k))}</span>` : esc(k);
    const anzahl = (k, st) => [...r.kinder.values()].filter(m => m.get(k) && m.get(k).stufe === st).length;
    return `<h3>Lösungsquote je Kompetenz</h3>
      <div class="table-wrap"><table><thead><tr><th>Kompetenz</th><th class="num">Antworten bewertet</th><th class="num">Lösungsquote</th><th class="num">erreicht</th><th class="num">teilweise</th><th class="num">noch nicht</th><th class="num">offen (Freitext)</th></tr></thead><tbody>
      ${r.kompetenzen.map(k => { const g = r.gesamt.get(k);
        return `<tr><td>${n(k)}</td><td class="num">${g.bewertet}</td><td class="num">${lqText(g)}</td><td class="num">${anzahl(k, 'erreicht')}</td><td class="num">${anzahl(k, 'teilweise')}</td><td class="num">${anzahl(k, 'noch nicht')}</td><td class="num">${g.offen}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="table-wrap"><table><thead><tr><th>Kennung</th>${r.kompetenzen.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>
      ${x.kinder.map(kind => { const m = r.kinder.get(kind) || new Map();
        return `<tr><td>${esc(kind)}</td>${r.kompetenzen.map(k => { const w = m.get(k);
          return `<td>${w ? `${lqText(w)} ${stufeText(w)} <span class="muted small">(${w ? w.richtig + '/' + w.bewertet : ''})</span>` : '<span class="muted">nicht bearbeitet</span>'}</td>`; }).join('')}</tr>`; }).join('')}
      </tbody></table></div>
      <p class="muted small">Stufe ab ${Kurz.KRITERIEN.mindestanzahl} bewerteten Aufgaben je Kompetenz: ab 80 % erreicht, ab 50 % teilweise, darunter noch nicht (A-10, Vorschlag, Bestätigung durch die Fachkonferenzen offen). Freitext zählt erst nach Bewertung durch die Lehrkraft.</p>`;
  }
  function darfSitzung() { return !S.online || (state.session && state.session.rolle !== 'fachkonferenz'); }
  let sitzungTimer = null;
  async function renderSitzung() {
    const el = $('#view-sitzung');
    clearInterval(sitzungTimer);
    if (!darfSitzung()) { el.innerHTML = '<div class="card"><p>Testsitzungen starten Lehrkräfte und Schulleitung.</p></div>'; return; }
    el.innerHTML = '<div class="card"><p class="muted">Lade …</p></div>';
    let sets, liste;
    try { [sets, liste] = await Promise.all([S.aufgabensets(), S.sitzungen()]); }
    catch (e) { el.innerHTML = `<div class="card"><p class="msg err">Testsitzungen konnten nicht geladen werden: ${esc(e.message)}</p></div>`; return; }
    if (sets === null || liste === null) {
      el.innerHTML = '<div class="card"><h2>Testsitzung</h2><p class="msg">In der Datenbank fehlt Migration 0005 (Kurzaufgaben). Die Schulleitung spielt sie nach der Anleitung im Projektordner ein.</p></div>'; return;
    }
    // Aktuelle Klasse je Kind aus Tests und Schuljahreswechsel (Migration 0006); Klassen des jüngsten Schuljahrs
    let kz = []; try { kz = (await S.klassenzuordnungen()) || []; } catch (e) { /* ohne festgelegte Klassen */ }
    const akt = window.Schuljahr.aktuelleKlassen(state.tests, kz);
    const sj = [...new Set([...akt.values()].map(a => a.schuljahr))].sort().reverse()[0] || '';
    const nat = (a, b) => a.localeCompare(b, 'de', { numeric: true });
    const klassen = [...new Set([...akt.values()].filter(a => a.schuljahr === sj).map(a => a.klasse))].sort(nat);
    const kinderVon = (k) => [...akt.entries()].filter(([, a]) => a.schuljahr === sj && a.klasse === k).map(([x]) => x).sort(nat);
    const setName = new Map(sets.map(x => [x.id, x.titel]));
    const uhr = (d) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const tag = (d) => new Date(d).toLocaleDateString('de-DE');
    const status = (x) => x.beendet_am ? 'beendet' : (Date.parse(x.gueltig_bis) > Date.now() ? 'läuft bis ' + uhr(x.gueltig_bis) : 'abgelaufen');
    const kindUrl = new URL('kind.html', location.href).href.replace(/[?#].*$/, '');
    el.innerHTML = `
      <div class="card"><h2>Testsitzung starten</h2>
        <p class="muted small">Die Kinder öffnen am iPad <b>${esc(kindUrl)}</b> und geben den Code ein. Sie sehen nur Kennungen, keine Namen. Freitext-Antworten bewerten Sie unter „Ergebnis“.</p>
        ${!sets.length ? '<p class="msg">Noch keine Aufgabensets angelegt. Die Fachkonferenz legt sie an (B-19).</p>' : ''}
        ${!klassen.length ? '<p class="msg">Noch keine Klassen: Die Kinderliste stammt aus den importierten Tests und dem Schuljahreswechsel.</p>' : ''}
        <div class="si-zeile">
          <div class="field"><label for="si-klasse">Klasse (${esc(sj)})</label><select id="si-klasse">${klassen.map(k => `<option>${esc(k)}</option>`).join('')}</select></div>
          <div class="field" style="flex:1 1 220px"><label for="si-set">Aufgabenset</label><select id="si-set">${sets.map(x => `<option value="${esc(x.id)}">${esc(x.titel)} · ${x.anzahl} Aufgaben${x.demo ? ' (Demo)' : ''}</option>`).join('')}</select></div>
          <div class="field"><label for="si-min">Dauer</label><select id="si-min">${[20, 30, 45, 60, 90].map(m => `<option value="${m}" ${m === 45 ? 'selected' : ''}>${m} Minuten</option>`).join('')}</select></div>
        </div>
        <fieldset class="si-kinder"><legend class="small">Kinder <button class="btn small" id="si-alle" type="button">alle</button> <button class="btn small" id="si-keine" type="button">keine</button></legend><div id="si-kinder" class="si-raster"></div></fieldset>
        <button class="btn primary" id="si-start" type="button" ${!sets.length || !klassen.length ? 'disabled' : ''}>Sitzung starten</button>
        <button class="btn" id="si-kaertchen" type="button" ${!klassen.length ? 'disabled' : ''}>Kennungskärtchen drucken</button>
        <div id="si-code"></div>
      </div>
      <div class="card"><h2>Letzte Sitzungen <button class="btn small" id="si-neu" type="button">Aktualisieren</button></h2>
        ${liste.length ? `<div class="table-wrap"><table><thead><tr><th>Beginn</th><th>Klasse</th><th>Set</th><th>Code</th><th>Status</th><th class="num">Kinder</th><th class="num">Antworten</th><th></th></tr></thead><tbody>
          ${liste.map(x => `<tr><td>${tag(x.gestartet_am)} ${uhr(x.gestartet_am)}</td><td>${esc(x.klasse)}</td><td>${esc(setName.get(x.aufgabenset) || '–')}</td>
            <td><code>${esc(x.code)}</code></td><td>${status(x)}</td><td class="num">${x.kinder.length}</td><td class="num">${x.antworten.length}</td>
            <td class="si-aktion"><button class="btn small" data-zeig="${esc(x.id)}" type="button">Ergebnis</button>${!x.beendet_am && Date.parse(x.gueltig_bis) > Date.now() ? ` <button class="btn small" data-ende="${esc(x.id)}" type="button">Beenden</button>` : ''}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Noch keine Sitzung.</p>'}
        <div id="si-detail"></div>
      </div>`;
    const kinderZeigen = () => {
      const k = $('#si-klasse').value;
      $('#si-kinder').innerHTML = (k ? kinderVon(k) : []).map(x => `<label class="si-kind"><input type="checkbox" value="${esc(x)}" checked> ${esc(x)}</label>`).join('') || '<span class="muted small">keine Kinder</span>';
    };
    if (klassen.length) { $('#si-klasse').onchange = kinderZeigen; kinderZeigen(); }
    $('#si-kaertchen').onclick = () => {
      const kinder = $$('#si-kinder input:checked').map(c => c.value);
      if (!kinder.length) { meldung('Bitte mindestens ein Kind auswählen.', true); return; }
      const w = window.open('', '_blank');
      if (!w) { meldung('Das Druckfenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.', true); return; }
      w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Kennungskärtchen</title><style>
        body { font-family: system-ui, sans-serif; margin: 10mm; } .g { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
        .k { border: 1px dashed #999; border-radius: 4mm; height: 38mm; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2mm; break-inside: avoid; }
        .s { font-size: 44px; line-height: 1; } .t { font-size: 22px; font-weight: 600; letter-spacing: .05em; }
        p { font-size: 11px; color: #555; } @media print { p { display: none; } }</style></head><body>
        <p>Ausschneiden und vor der Sitzung austeilen. Die Zuordnung Kennung – Kind bleibt bei der Lehrkraft. Kärtchen nach der Sitzung einsammeln.</p>
        <div class="g">${kinder.map(k => { const s = Kurz.symbol(k); return `<div class="k"><span class="s" style="color:${s.farbe}">${s.form}</span><span class="t">${esc(k)}</span></div>`; }).join('')}</div>
        <script>setTimeout(() => print(), 300);<\/script></body></html>`);
      w.document.close();
    };
    $('#si-alle').onclick = () => $$('#si-kinder input').forEach(c => { c.checked = true; });
    $('#si-keine').onclick = () => $$('#si-kinder input').forEach(c => { c.checked = false; });
    $('#si-start').onclick = async () => {
      const kinder = $$('#si-kinder input:checked').map(c => c.value);
      if (!kinder.length) { meldung('Bitte mindestens ein Kind auswählen.', true); return; }
      if (kinder.length > 40) { meldung('Höchstens 40 Kinder je Sitzung.', true); return; }
      $('#si-start').disabled = true;
      try {
        const r = await S.sitzungStarten({ klasse: $('#si-klasse').value, schuljahr: sj, set: $('#si-set').value, kinder, minuten: +$('#si-min').value });
        await renderSitzung();
        $('#si-code').innerHTML = `<div class="si-codebox" role="status"><span class="muted small">Code für die Kinder</span><div class="si-code">${esc(r.code)}</div>
          <span class="small">gültig bis ${uhr(r.gueltig_bis)} Uhr · ${kinder.length} Kinder · ${esc(kindUrl)}</span></div>`;
      } catch (e) { $('#si-start').disabled = false; meldung('Sitzung nicht gestartet: ' + e.message, true); }
    };
    $('#si-neu').onclick = () => renderSitzung();
    $$('[data-ende]').forEach(b => { b.onclick = async () => {
      try { await S.sitzungBeenden(b.dataset.ende); meldung('Sitzung beendet. Antworten aus dem Offline-Puffer werden noch 24 Stunden angenommen.'); renderSitzung(); }
      catch (e) { meldung('Fehler: ' + e.message, true); }
    }; });
    const zeigeDetail = async (id) => {
      const x = liste.find(y => y.id === id), m = Kurz.auswertung(x.antworten);
      let kom = null, frei = [];
      try { kom = await S.kurzKompetenzen(); } catch (e) { meldung('Kompetenzen nicht geladen: ' + e.message, true); }
      try { frei = await S.freitextAntworten(x); } catch (e) { meldung('Freitext-Antworten nicht geladen: ' + e.message, true); }
      const anz = (sets.find(y => y.id === x.aufgabenset) || {}).anzahl;
      const offen = frei.filter(f => f.korrekt === null).length;
      const bew = (f) => f.korrekt === null ? '<span class="muted">offen</span>' : (f.korrekt ? '<b>richtig</b>' : '<b>nicht richtig</b>');
      $('#si-detail').innerHTML = `<h3>Sitzung ${esc(x.code)} · ${esc(x.klasse)} · ${tag(x.gestartet_am)}</h3>
        <div class="table-wrap"><table><thead><tr><th>Kennung</th><th class="num">beantwortet${anz ? ' (von ' + anz + ')' : ''}</th><th class="num">richtig</th><th class="num">bewertet</th><th class="num">offen (Freitext)</th></tr></thead><tbody>
        ${x.kinder.map(k => { const z = m.get(k) || { richtig: 0, bewertet: 0, offen: 0, gesamt: 0 };
          return `<tr><td>${esc(k)}</td><td class="num">${z.gesamt}</td><td class="num">${z.richtig}</td><td class="num">${z.bewertet}</td><td class="num">${z.offen}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p class="muted small">Rohwerte aus eigenen Kurzaufgaben, kriteriumsorientiert, ohne Prozentrang oder Norm. Keine Diagnose.</p>
        ${frei.length ? `<h3 id="si-frei">Freitext-Antworten <span class="muted small">${offen ? (offen === 1 ? '1 offen' : offen + ' offen') : 'alle bewertet'}</span></h3>
        <p class="muted small">Bewerten Sie, ob die Antwort die Aufgabe erfüllt. Erst bewertete Antworten zählen in der Lösungsquote.</p>
        <div class="table-wrap"><table><thead><tr><th>Kennung</th><th>Aufgabe</th><th>Antwort</th><th>Bewertung</th><th></th></tr></thead><tbody>
        ${frei.map(f => `<tr><td>${esc(f.kind)}</td><td class="small">${esc(f.frage)}</td><td>${esc(f.text) || '<span class="muted">(leer)</span>'}</td><td>${bew(f)}</td>
          <td class="si-aktion"><button class="btn small" type="button" data-bew="${esc(f.id)}" data-wert="1" ${f.korrekt === true ? 'disabled' : ''}>richtig</button>
          <button class="btn small" type="button" data-bew="${esc(f.id)}" data-wert="0" ${f.korrekt === false ? 'disabled' : ''}>nicht richtig</button></td></tr>`).join('')}
        </tbody></table></div>` : ''}
        ${kom ? kompetenzTabelle(x, Kurz.kompetenzAuswertung(x.antworten, kom.kompetenzVon), kom.namen) : ''}`;
      $$('#si-detail [data-bew]').forEach(b => { b.onclick = async () => {
        const korrekt = b.dataset.wert === '1';
        $$('#si-detail [data-bew]').forEach(c => { c.disabled = true; });
        try {
          await S.bewerteAntwort(b.dataset.bew, korrekt);
          const a = x.antworten.find(y => y.id === b.dataset.bew); if (a) a.korrekt = korrekt;
          await zeigeDetail(id);
          const h = $('#si-frei'); if (h) h.scrollIntoView({ block: 'nearest' });
        } catch (e) { meldung('Bewertung nicht gespeichert: ' + e.message, true); zeigeDetail(id); }
      }; });
    };
    $$('[data-zeig]').forEach(b => { b.onclick = () => zeigeDetail(b.dataset.zeig); });
    // Antwortzahlen nachladen, solange die Ansicht offen ist und keine Einzelauswertung angezeigt wird
    sitzungTimer = setInterval(() => { if (state.view === 'sitzung' && !document.hidden && !$('#si-detail').innerHTML && !$('#si-code').innerHTML) renderSitzung(); }, 20000);
  }
  function zeige(view) {
    if (view !== 'sitzung') clearInterval(sitzungTimer);
    state.view = view;
    setzeBereich(view);
    const toast = $('#toast'); if (toast.classList.contains('err')) toast.style.display = 'none';   // alte Fehlermeldung nicht in die neue Ansicht mitnehmen
    $$('.tab').forEach(b => b.setAttribute('aria-selected', b.dataset.view === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    try { history.replaceState(null, '', '#' + view); } catch (e) { /* ignore */ }
    RENDER[view]();
    window.scrollTo(0, 0);
  }
  function renderAll() { renderFilter(); RENDER[state.view](); }
  $$('.tab').forEach(b => b.onclick = () => zeige(b.dataset.view));
  let rzT, rzW = window.innerWidth;
  window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => {
    if (Math.abs(window.innerWidth - rzW) > 40 && ['klasse', 'stufe', 'jahrgang', 'analysen', 'kind'].includes(state.view)) { rzW = window.innerWidth; RENDER[state.view](); }
  }, 250); });

  async function laden() {
    try { state.tests = await S.ladeAlles(); }
    catch (e) { meldung('Daten konnten nicht geladen werden: ' + e.message, true); state.tests = []; }
    renderAll();
  }

  async function start() {
    $('#mode').textContent = S.online ? 'Online' : 'Lokal';
    $('#mode').classList.toggle('online', S.online);
    state.session = await S.session();
    if (!state.session) {
      $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
      $('#app-tabs').classList.add('hidden');
      $('#login-form').onsubmit = async (e) => {
        e.preventDefault();
        const mail = $('#login-mail').value.trim(), pw = $('#login-pw').value;
        if (!pw) { $('#login-msg').textContent = 'Bitte Passwort eingeben oder einen Anmeldelink anfordern.'; return; }
        try { await S.loginPasswort(mail, pw); location.reload(); }
        catch (er) { $('#login-msg').textContent = /invalid/i.test(er.message) ? 'E-Mail oder Passwort stimmt nicht.' : 'Fehler: ' + er.message; }
      };
      $('#login-link').onclick = async () => {
        const mail = $('#login-mail').value.trim();
        if (!mail) { $('#login-msg').textContent = 'Bitte zuerst die E-Mail-Adresse eingeben.'; return; }
        try { await S.login(mail); $('#login-msg').textContent = 'Anmeldelink wurde an ' + mail + ' geschickt. Bitte E-Mail öffnen und Link antippen.'; }
        catch (er) { $('#login-msg').textContent = 'Fehler: ' + er.message; }
      };
      return;
    }
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    $('#user').textContent = S.online ? `${state.session.user.email} · ${ROLLEN[state.session.rolle] || 'Lehrkraft'}` : '';
    $('#logout').classList.toggle('hidden', !S.online);
    $('#app-tabs').classList.remove('hidden');
    $('#pw-open').classList.toggle('hidden', !S.online);
    const dlg = $('#pw-dialog');
    $('#pw-open').onclick = () => { $('#pw-msg').textContent = ''; $('#pw-neu').value = $('#pw-neu2').value = ''; dlg.showModal(); };
    $('#pw-cancel').onclick = () => dlg.close();
    $('#pw-save').onclick = async () => {
      const a = $('#pw-neu').value, b = $('#pw-neu2').value;
      if (a.length < 8) { $('#pw-msg').textContent = 'Mindestens 8 Zeichen.'; return; }
      if (a !== b) { $('#pw-msg').textContent = 'Die beiden Eingaben stimmen nicht überein.'; return; }
      try { await S.passwortAendern(a); $('#pw-msg').textContent = 'Passwort gespeichert.'; setTimeout(() => dlg.close(), 1200); }
      catch (e) { $('#pw-msg').textContent = 'Fehler: ' + e.message; }
    };
    $('#logout').onclick = async () => { await S.logout(); location.reload(); };
    try { state.bereich = localStorage.getItem('dfg-bereich') || null; } catch (e) { state.bereich = null; }
    try { const rv = await S.regelversion(); if (rv) window.Regeln.setze(rv.regeln, rv.quelle); }
    catch (e) { console.warn('Regelversion nicht geladen, Standard gilt:', e.message); }
    await laden();
    if (S.vorfuehrung && !document.getElementById('vorf-band')) {
      const band = document.createElement('div');
      band.id = 'vorf-band'; band.className = 'vorf-band'; band.setAttribute('role', 'status');
      band.innerHTML = '<b>Vorführung</b> · alle Kinder und Ergebnisse sind erfunden · nichts wird in der Schuldatenbank gespeichert · <a href="./">Vorführung beenden</a>';
      document.querySelector('.topbar').insertAdjacentElement('afterend', band);
    }
    if (!S.online && !state.tests.length && ((window.APP_CONFIG || {}).AUTO_DEMO || S.vorfuehrung)) {
      try { await demoDatenLaden(); } catch (e) { /* ohne Beispieldaten weiter */ }
      for (const t of (window.DEMO_DATA || [])) { try { await S.speichereTest(Object.assign({}, t.meta, { demo: !!t.demo }), t.ergebnisse, true); } catch (e) { /* weiter */ } }
      try { await demoErweitern(); } catch (e) { console.error(e); }
      await laden();
    }
    const h = location.hash.slice(1);
    zeige(RENDER[h] && !(h === 'admin' && !darfDaten()) && !(h === 'aufgaben' && !darfAufgaben()) ? h : 'start');
  }
  if (S.online) S.sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' && !state.session) start(); });
  start();
})();
