/* Kinderseite (B-16, B-18; Oberfläche wird in B-17 ausgebaut).
   Ablauf: Code eingeben → eigene Kennungskarte antippen → Aufgaben → zurück zur Kartenliste.
   Keine Konten, keine Namen. Online ruft die Seite nur zwei Datenbankfunktionen mit dem öffentlichen Schlüssel auf.
   Antworten gehen zuerst in den Offline-Puffer und werden gesendet, sobald Netz da ist. */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  const ONLINE = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const K = window.Kurz, P = window.Puffer;
  const SITZ_KEY = 'dfg-kind-sitzung', LOKAL_ANTW = 'dfg-lokal-antworten', LS_APP = 'diagnostik-dashboard-v1';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = crypto.getRandomValues(new Uint8Array(1))[0] % 16; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

  /* ---------- Datenzugang ---------- */
  async function rpc(name, body) {
    const r = await fetch(cfg.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
      method: 'POST', headers: { apikey: cfg.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + cfg.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((j && j.message) || 'Fehler ' + r.status); e.code = j && j.code; e.status = r.status; throw e; }
    return j;
  }
  const lokalApp = () => { try { return JSON.parse(localStorage.getItem(LS_APP)) || {}; } catch (e) { return {}; } };
  const lokalSitzung = (code) => (lokalApp().sitzungen || []).filter(s => s.code === code).sort((a, b) => String(b.gestartet_am).localeCompare(String(a.gestartet_am)))[0];
  const lokalSet = (id) => K.DEMO_SETS.find(s => s.id === id) || (lokalApp().aufgabensets || []).find(s => s.id === id);

  async function oeffnen(code) {
    if (ONLINE) return rpc('sitzung_oeffnen', { p_code: code });
    const s = lokalSitzung(code);
    if (!s || s.beendet_am || Date.parse(s.gueltig_bis) <= Date.now()) { const e = new Error('Code ungültig oder abgelaufen.'); e.code = 'P0002'; throw e; }
    const set = lokalSet(s.aufgabenset) || { aufgaben: [] };
    return { sitzung: s.id, code: s.code, gueltig_bis: s.gueltig_bis, kinder: s.kinder, set: { titel: set.titel, jahrgang: set.jahrgang, bereich: set.bereich },
      aufgaben: set.aufgaben.map(a => ({ id: a.id, typ: a.typ, inhalt: a.inhalt })) };
  }
  /** Rückgabe für den Puffer: { ok } angenommen, { endgueltig } nie zustellbar, Fehler = Netz */
  async function senden(code, liste) {
    const antw = liste.map(r => ({ id: r.id, kind: r.kind, aufgabe: r.aufgabe, antwort: r.antwort, zeit: r.zeit }));
    if (ONLINE) {
      try { await rpc('antworten_senden', { p_code: code, p_antworten: antw }); return { ok: true }; }
      catch (e) {
        if (e.code === 'P0002') return { ok: false, endgueltig: true };            // Sitzung unbekannt oder Frist vorbei
        if (e.status >= 400 && e.status < 500 && ![401, 403, 408, 429].includes(e.status)) return { ok: false, endgueltig: true };   // Daten fehlerhaft
        return { ok: false };                                                         // Server pausiert/überlastet: im Puffer lassen
      }
    }
    const s = lokalSitzung(code); if (!s) return { ok: false, endgueltig: true };
    const set = lokalSet(s.aufgabenset) || { aufgaben: [] };
    let alle; try { alle = JSON.parse(localStorage.getItem(LOKAL_ANTW)) || []; } catch (e) { alle = []; }
    for (const a of antw) {
      const auf = set.aufgaben.find(x => x.id === a.aufgabe);
      if (!auf || !s.kinder.includes(a.kind) || alle.some(x => x.sitzung === s.id && x.kind === a.kind && x.aufgabe === a.aufgabe)) continue;
      alle.push(Object.assign({ sitzung: s.id, korrekt: K.bewerte(auf, a.antwort), eingegangen: new Date().toISOString() }, a));
    }
    localStorage.setItem(LOKAL_ANTW, JSON.stringify(alle));
    return { ok: true };
  }

  /* ---------- Zustand ---------- */
  let S = null;            // { sitzung, code, gueltig_bis, kinder, set, aufgaben, fertig: [kennungen] }
  let kind = null, nr = 0;
  const merken = () => { try { localStorage.setItem(SITZ_KEY, JSON.stringify(S)); } catch (e) { /* voll */ } };
  function gemerkt() {
    try { const s = JSON.parse(localStorage.getItem(SITZ_KEY)); return s && Date.parse(s.gueltig_bis) > Date.now() ? s : null; } catch (e) { return null; }
  }

  async function status() {
    const n = await P.anzahl(), el = $('#k-status');
    const netz = navigator.onLine ? '' : 'ohne Netz · ';
    el.textContent = netz + (n ? `${n} Antwort${n === 1 ? '' : 'en'} warten auf Übertragung` : (S ? 'alles übertragen' : ''));
    el.className = 'k-status' + (n || !navigator.onLine ? ' warn' : '');
  }
  async function uebertragen() {
    const r = await P.leeren(senden);
    if (r.verworfen) $('#k-status').textContent = r.verworfen === 1 ? '1 Antwort konnte nicht mehr zugestellt werden (Sitzung abgelaufen).'
      : `${r.verworfen} Antworten konnten nicht mehr zugestellt werden (Sitzung abgelaufen).`;
    else status();
  }

  /* ---------- Ansichten ---------- */
  function zeigeCode(fehler) {
    const alt = gemerkt();
    $('#k-main').innerHTML = `<p class="k-gross">Gib den Code ein, den deine Lehrerin oder dein Lehrer zeigt.</p>
      <input class="k-code" id="k-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Sitzungscode" inputmode="text">
      <div class="k-zeile"><button class="k-btn primary" id="k-los">Los</button>${alt ? `<button class="k-btn" id="k-weiter">Weiter mit ${esc(alt.code)}</button>` : ''}</div>
      <div class="k-fehler" id="k-fehler">${esc(fehler || '')}</div>`;
    const inp = $('#k-code'); inp.focus();
    const los = async () => {
      const c = inp.value.trim().toUpperCase();
      if (!K.CODE_RE.test(c)) { $('#k-fehler').textContent = 'Der Code hat 6 Zeichen.'; return; }
      $('#k-los').disabled = true; $('#k-fehler').textContent = '';
      try { const j = await oeffnen(c); S = Object.assign({ fertig: [] }, j); merken(); zeigeKinder(); }
      catch (e) { $('#k-los').disabled = false; $('#k-fehler').textContent = e.code === 'P0002' ? 'Der Code stimmt nicht oder ist abgelaufen.' : 'Keine Verbindung. Bitte später noch einmal versuchen.'; }
    };
    $('#k-los').onclick = los;
    inp.onkeydown = (e) => { if (e.key === 'Enter') los(); };
    if (alt) $('#k-weiter').onclick = () => { S = alt; zeigeKinder(); };
  }

  const kleine = () => S && S.set && S.set.jahrgang <= 2;          // Klasse 1–2: automatisch vorlesen (NF-2)
  function karte(k, gross) {
    const s = K.symbol(k);
    return `<span class="sym${gross ? ' gross' : ''}" style="color:${s.farbe}" aria-hidden="true">${s.form}</span><span class="kenn">${esc(k)}</span>`;
  }

  function zeigeKinder() {
    if (!S || Date.parse(S.gueltig_bis) <= Date.now()) { S = null; localStorage.removeItem(SITZ_KEY); zeigeCode('Die Sitzung ist beendet.'); return; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    $('#k-main').innerHTML = `<p class="k-gross">Tippe auf deine Karte.</p>
      <div class="k-raster">${S.kinder.map(k => { const f = S.fertig.includes(k);
        return `<button class="k-btn k-kind ${f ? 'fertig' : ''}" data-k="${esc(k)}" ${f ? 'disabled' : ''} aria-label="Karte ${esc(k)}${f ? ', fertig' : ''}">
          ${karte(k)}${f ? '<span class="k-klein">fertig ✓</span>' : ''}</button>`; }).join('')}</div>
      <div class="k-zeile"><span class="k-fort">${esc(S.set ? S.set.titel : '')} · ${S.aufgaben.length} Aufgaben · bis ${new Date(S.gueltig_bis).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr</span></div>`;
    document.querySelectorAll('.k-kind[data-k]').forEach(b => { b.onclick = () => bestaetigen(b.dataset.k); });
    status();
  }

  /** R-27: Rückfrage, damit kein Kind versehentlich unter fremder Kennung arbeitet */
  function bestaetigen(k) {
    $('#k-main').innerHTML = `<p class="k-gross">Bist du das?</p>
      <div class="k-ich">${karte(k, true)}</div>
      <div class="k-zeile"><button class="k-btn primary" id="k-ja">Ja, das bin ich</button><button class="k-btn" id="k-nein">Nein, zurück</button></div>`;
    if (kleine()) vorlesen('Bist du das?');
    $('#k-ja').onclick = () => { kind = k; nr = 0; zeigeAufgabe(); };
    $('#k-nein').onclick = zeigeKinder;
  }

  function vorlesen(text) {
    if (!('speechSynthesis' in window) || !text) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.85; speechSynthesis.speak(u);
  }

  function zeigeAufgabe() {
    const a = S.aufgaben[nr];
    if (!a) { S.fertig.push(kind); merken(); fertig(); return; }
    const i = a.inhalt || {};
    let feld = '', wert = null;
    if (a.typ === 'auswahl') feld = `<div class="k-optionen">${(i.optionen || []).map((o, j) => `<button class="k-btn k-opt" data-o="${j}">${esc(o)}</button>`).join('')}</div>`;
    else if (a.typ === 'zahl') feld = `<input class="k-eingabe" id="k-wert" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Antwort">`;
    else if (a.typ === 'freitext') feld = `<textarea class="k-eingabe" id="k-wert" rows="3" aria-label="Antwort"></textarea>`;
    else if (a.typ === 'zuordnen') {
      const rechts = K.mische(i.rechts || [], a.id);
      feld = `<div class="k-zuordnen">${(i.links || []).map((l, j) => `<div class="k-paar" data-l="${j}"><span class="k-links">${esc(l)}</span><span class="k-pfeil" aria-hidden="true">→</span>
        <span class="k-rechts" role="group" aria-label="${esc(l)}">${rechts.map(r => `<button class="k-btn k-opt" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</span></div>`).join('')}</div>`;
    } else if (a.typ === 'legen') {
      const teile = K.mische(i.bausteine || [], a.id);
      feld = `<div class="k-wort" id="k-wort" aria-live="polite"><span class="k-klein">Tippe die Teile in der richtigen Reihenfolge an.</span></div>
        <div class="k-optionen" id="k-teile">${teile.map((t, j) => `<button class="k-btn k-teil" data-t="${j}">${esc(t)}</button>`).join('')}</div>
        <div class="k-zeile"><button class="k-btn" id="k-neu">↺ Neu legen</button></div>`;
    } else feld = '<p class="k-fort">Diese Aufgabe kann hier nicht angezeigt werden. Tippe auf „Weiter“.</p>';
    const punkte = S.aufgaben.map((_, j) => `<span class="${j < nr ? 'ok' : j === nr ? 'jetzt' : ''}"></span>`).join('');
    $('#k-main').innerHTML = `<div class="k-kopfzeile"><span class="k-mini">${karte(kind)}</span><span class="k-punkte" role="img" aria-label="Aufgabe ${nr + 1} von ${S.aufgaben.length}">${punkte}</span></div>
      <p class="k-gross">${esc(i.frage)}</p>
      ${feld}
      <div class="k-zeile">${'speechSynthesis' in window ? '<button class="k-btn" id="k-vor" aria-label="Vorlesen">🔊 Vorlesen</button>' : ''}
        <button class="k-btn primary" id="k-ok" ${['auswahl', 'zuordnen', 'legen'].includes(a.typ) ? 'disabled' : ''}>Weiter</button></div>`;
    const ok = $('#k-ok');
    const text = [i.frage].concat(a.typ === 'auswahl' ? i.optionen || [] : a.typ === 'zuordnen' ? i.links || [] : [])
      .map(t => String(t || '').trim()).filter(Boolean).map(t => /[.!?…“"]$/.test(t) ? t : t + '.').join(' ');
    const vb = $('#k-vor'); if (vb) vb.onclick = () => vorlesen(text);
    if (kleine()) vorlesen(text);

    if (a.typ === 'auswahl') document.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => {
      document.querySelectorAll('[data-o]').forEach(x => x.classList.remove('gewaehlt')); b.classList.add('gewaehlt');
      wert = i.optionen[+b.dataset.o]; ok.disabled = false; }; });
    if (a.typ === 'zuordnen') {
      const wahl = {};
      document.querySelectorAll('.k-paar').forEach(p => p.querySelectorAll('[data-r]').forEach(b => { b.onclick = () => {
        p.querySelectorAll('[data-r]').forEach(x => x.classList.remove('gewaehlt')); b.classList.add('gewaehlt');
        wahl[i.links[+p.dataset.l]] = b.dataset.r;
        if (Object.keys(wahl).length === i.links.length) { wert = Object.assign({}, wahl); ok.disabled = false; }
      }; }));
    }
    if (a.typ === 'legen') {
      const gelegt = [], teile = K.mische(i.bausteine || [], a.id);
      const zeichne = () => {
        $('#k-wort').innerHTML = gelegt.length ? gelegt.map(j => `<span class="k-gelegt">${esc(teile[j])}</span>`).join('')
          : '<span class="k-klein">Tippe die Teile in der richtigen Reihenfolge an.</span>';
        document.querySelectorAll('[data-t]').forEach(b => { b.disabled = gelegt.includes(+b.dataset.t); });
        wert = gelegt.length ? gelegt.map(j => teile[j]).join('') : null;
        ok.disabled = gelegt.length !== teile.length;
      };
      document.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { gelegt.push(+b.dataset.t); zeichne(); }; });
      $('#k-neu').onclick = () => { gelegt.length = 0; zeichne(); };
    }
    const feldEl = $('#k-wert'); if (feldEl && !kleine()) feldEl.focus();
    ok.onclick = async () => {
      if (a.typ === 'zahl') { const v = feldEl.value.trim(); if (v === '') return; wert = /^-?\d+([.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : v; }
      else if (a.typ === 'freitext') { wert = feldEl.value.trim(); if (!wert) return; }
      ok.disabled = true;
      if (wert !== null) await P.ablegen({ id: uuid(), code: S.code, kind, aufgabe: a.id, antwort: { wert }, zeit: new Date().toISOString() });
      nr++; status(); uebertragen(); zeigeAufgabe();
    };
  }

  function fertig() {
    if (kleine()) vorlesen('Geschafft! Danke. Gib das iPad jetzt weiter.');
    $('#k-main').innerHTML = `<p class="k-gross">Geschafft! Danke.</p><p class="k-fort">Gib das iPad jetzt weiter.</p>
      <div class="k-zeile"><button class="k-btn primary" id="k-zur">Zu den Karten</button></div>`;
    $('#k-zur').onclick = zeigeKinder;
    uebertragen();
  }

  window.addEventListener('online', uebertragen);
  window.addEventListener('offline', status);
  setInterval(uebertragen, 30000);
  const alt = gemerkt();
  if (alt) { S = alt; zeigeKinder(); } else zeigeCode();
  uebertragen();
  window.KindSeite = { senden, oeffnen };   // für Tests
})();
