#!/usr/bin/env node
/* Browser-Regressionstests (B-56). Prüft die App im lokalen Modus mit den erfundenen Beispieldaten.
   Aufruf: node projekt/tests/browser/run.cjs [Pfad zur App]   (Standard: Umgebungsvariable DFG_APP, sonst Repo-Wurzel)
   Die App muss dem Stand von main entsprechen, z. B.:  git worktree add ../dfg-main origin/main
   js/config.js wird nie gelesen: Der Test liefert eine eigene Fassung ohne Datenbank (lokaler Modus).
   Ausgabe wie tests/sql/run.sh: je Prüfung eine Zeile OK oder FEHLER; Rückgabewert 1 bei einem Fehler. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');

const APP = path.resolve(process.argv[2] || process.env.DFG_APP || path.join(__dirname, '..', '..', '..'));
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv' };
const STUB = "window.APP_CONFIG = { SUPABASE_URL: '', SUPABASE_ANON_KEY: '', AUTO_DEMO: true };";

let fehlerZahl = 0;
const ok = (txt) => console.log('OK ' + txt);
const fehler = (txt) => { fehlerZahl++; console.log('FEHLER ' + txt); };
const pruefe = (bed, txt, info) => bed ? ok(txt) : fehler(txt + (info !== undefined ? ' – ' + JSON.stringify(info) : ''));

function server() {
  return new Promise(res => {
    const s = http.createServer((q, a) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      if (u.endsWith('/js/config.js')) { a.writeHead(200, { 'Content-Type': 'text/javascript' }); return a.end(STUB); }
      const f = path.join(APP, path.normalize(u === '/' ? '/index.html' : u));
      if (!f.startsWith(APP)) { a.writeHead(403); return a.end(); }
      fs.readFile(f, (e, d) => {
        if (e) { a.writeHead(404); return a.end(); }
        a.writeHead(200, { 'Content-Type': TYP[path.extname(f)] || 'application/octet-stream' }); a.end(d);
      });
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  if (!fs.existsSync(path.join(APP, 'index.html')) || !fs.existsSync(path.join(APP, 'js', 'app.js'))) {
    console.log('FEHLER keine App unter ' + APP); process.exit(1);
  }
  const srv = await server(), B = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());          // keine CDN- oder Supabase-Aufrufe
  const p = await ctx.newPage();
  const skriptfehler = [];
  p.on('pageerror', e => skriptfehler.push(e.message));
  p.on('dialog', d => d.accept());
  const warte = (ms) => p.waitForTimeout(ms);
  const oeffne = async (hash) => { await p.goto(B + 'index.html#' + hash); await p.reload(); await p.waitForSelector('#view-' + hash + '.active', { timeout: 15000 }).catch(() => {}); await warte(800); };
  const mem = () => p.evaluate(() => JSON.parse(localStorage.getItem('diagnostik-dashboard-v1') || '{}'));

  try {
    // 1 Start mit Beispieldaten
    await p.goto(B + 'index.html'); await p.evaluate(() => localStorage.clear()); await p.reload();
    await p.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('diagnostik-dashboard-v1')).tests.length >= 100; } catch (e) { return false; } }, null, { timeout: 60000 });
    await warte(1500);
    const m = await mem();
    pruefe(m.tests.length === 104, 'B1 Beispieldaten geladen (104 Tests)', m.tests.length);
    pruefe(await p.$('#st-auswerten') && await p.$('#st-profil'), 'B2 Startseite mit Bereichen Auswerten und Einzelfall');

    // 2 Überblick, Jahrgangsspiegel, Analysen
    await oeffne('overview');
    pruefe((await p.$$('#ov-table tbody tr')).length === 104, 'B3 Überblick listet alle Tests');
    await oeffne('spiegel');
    const sp = await p.$eval('#view-spiegel', e => e.innerText);
    pruefe(/Jahrgangsspiegel/.test(sp) && /Risikogruppe/.test(sp) && sp.length > 2000, 'B4 Jahrgangsspiegel berechnet', sp.length);
    await oeffne('analysen');
    pruefe(/Entwicklung über die Schuljahre/.test(await p.$eval('#view-analysen', e => e.innerText)), 'B5 Analysen mit Entwicklung über die Schuljahre');

    // 3 Klassenansicht und Entwicklung der Risikogruppe (B-13)
    await oeffne('klasse');
    await p.selectOption('#k-test', '1'); await warte(1200);
    const entw = await p.$$eval('.card h2', h => (h.find(x => /Entwicklung der Risikogruppe/.test(x.textContent)) || { closest: () => null }).closest('.card')?.innerText || '');
    pruefe(/Zu beiden Zeitpunkten getestet: 21 Kinder/.test(entw) && /Nicht mehr in der Risikogruppe \(3\)/.test(entw) && /Neu in der Risikogruppe \(2\)/.test(entw),
      'B6 Entwicklung der Risikogruppe: 21 Kinder, 3 nicht mehr, 2 neu', entw.slice(0, 200));
    const kn = await p.$('[data-entw-kind]');
    if (kn) { const k = await kn.textContent(); await kn.click(); await warte(1500); pruefe(await p.$eval('#kp-kind', e => e.value).catch(() => '') === k, 'B7 Kennung öffnet das Kinderprofil'); }
    else fehler('B7 keine Kennung in der Entwicklung');

    // 4 Förderplan: Vorschlag, Druck, Freigabe, Überprüfung (B-25, B-26, B-27, B-28)
    await oeffne('kind');
    let kind = null;
    for (const kl of (await p.$$eval('#kp-klasse option', o => o.map(x => x.value))).reverse()) {
      await p.selectOption('#kp-klasse', kl); await warte(700);
      for (const k of await p.$$eval('#kp-kind option', o => o.map(x => x.value))) {
        await p.selectOption('#kp-kind', k); await warte(600);
        if (await p.$('#fp-neu')) { kind = k; break; }
      }
      if (kind) break;
    }
    pruefe(!!kind, 'B8 Kind mit Förderplan-Vorschlag gefunden', kind);
    if (kind) {
      await p.click('#fp-neu'); await warte(1200);
      pruefe(!!(await p.$('#fp-frei')) && !!(await p.$('#fp-druck')), 'B9 Entwurf mit Freigeben und Drucken');
      await p.evaluate(() => document.body.classList.add('druck-plan')); await p.emulateMedia({ media: 'print' });
      const sichtbar = await p.$$eval('#view-kind > *', x => x.filter(y => getComputedStyle(y).display !== 'none').map(y => y.id));
      const druck = await p.$eval('#kp-plan .fp-druck', e => getComputedStyle(e).display !== 'none' ? e.innerText : '');
      pruefe(sichtbar.join() === 'kp-plan' && /Entwurf, nicht freigegeben/.test(druck) && /Name: _+/.test(druck), 'B10 Druck: nur der Plan, Entwurf gekennzeichnet, leere Namenszeile', sichtbar);
      await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('druck-plan'));
      await p.click('#fp-frei'); await warte(1500);
      pruefe(/freigegeben am/.test(await p.$eval('#kp-plan', e => e.innerText)), 'B11 Plan freigegeben');
      await p.click('#fp-pruefen'); await warte(500);
      pruefe(/fehlt das Ergebnis/.test(await p.$eval('#toast', e => e.innerText)), 'B12 Überprüfung ohne Ergebnis abgelehnt');
      for (const s of await p.$$('[data-fp-erg]')) await s.selectOption('teilweise');
      await p.click('#fp-pruefen'); await warte(1500);
      const nach = await p.$eval('#kp-plan', e => e.innerText);
      pruefe(/überprüft, freigegeben am/.test(nach) && /Ergebnis der Überprüfung: teilweise erreicht/.test(nach) && !(await p.$('[data-fp-erg]')),
        'B13 Überprüfung gespeichert, danach keine Eingabe mehr');
      // Erinnerung: Termin auf heute setzen
      await p.evaluate((k) => { const m = JSON.parse(localStorage.getItem('diagnostik-dashboard-v1'));
        const pl = m.foerderplaene.find(x => x.kind === k); pl.status = 'freigegeben'; pl.ueberpruefung = new Date().toLocaleDateString('sv-SE');
        localStorage.setItem('diagnostik-dashboard-v1', JSON.stringify(m)); }, kind);
      await oeffne('start');
      pruefe(new RegExp('Förderplan überprüfen: ' + kind).test(await p.$eval('#st-faellig', e => e.innerText).catch(() => '')), 'B14 Startseite erinnert an fällige Überprüfung');
    }

    // 5 Testsitzung: Freitext bewerten (B-55)
    await oeffne('sitzung');
    const zeilen = await p.$$eval('#view-sitzung tbody tr', x => x.map(y => y.innerText));
    const i = zeilen.findIndex(z => /Mathematik/.test(z));
    if (i >= 0) {
      await (await p.$$('[data-zeig]'))[i].click(); await warte(1200);
      const vor = await p.$eval('#si-frei', e => e.innerText).catch(() => '');
      await p.click('#si-frei ~ .table-wrap [data-bew][data-wert="1"]').catch(() => {}); await warte(1200);
      const nach = await p.$eval('#si-frei', e => e.innerText).catch(() => '');
      const zahl = (t) => +((t.match(/(\d+) offen/) || [])[1]);
      pruefe(zahl(vor) > 0 && zahl(nach) === zahl(vor) - 1, 'B15 Freitext bewertet: eine offene Antwort weniger', [vor, nach]);
    } else fehler('B15 keine Mathematik-Sitzung in den Beispieldaten');

    // 6 Import der TESTDATEN-Datei
    await oeffne('import');
    const csv = path.join(APP, 'demo', 'TESTDATEN_Demo_2025-27.csv');
    if (fs.existsSync(csv)) {
      await p.setInputFiles('#imp-file', csv); await warte(4000);
      pruefe(/104/.test(await p.$eval('#imp-sammel', e => e.innerText).catch(() => '')), 'B16 Import: TESTDATEN-Datei mit 104 Tests erkannt');
    } else fehler('B16 demo/TESTDATEN_Demo_2025-27.csv fehlt');

    // 7 Rückspielen in der App (B-54): Probedatei entschlüsseln, SQL-Teile erzeugen
    const probe = path.join(__dirname, '..', '..', 'werkzeuge', 'probe-demodaten.dfgbak');
    if (!fs.existsSync(path.join(APP, 'js', 'rueckspielen.js'))) console.log('-- B18 übersprungen: App-Stand ohne B-54');
    else {
      await oeffne('admin');
      await p.click('#a-sich details summary').catch(() => {});
      await p.setInputFiles('#s-datei', probe); await p.fill('#s-pw3', 'Probe-Passwort-2026!');
      await p.click('#s-pruef'); await p.waitForSelector('#rs-los', { timeout: 20000 }).catch(() => {});
      await p.click('#rs-los').catch(() => {}); await warte(1500);
      const sql = await p.$$eval('[data-rs-sql]', l => l.map(t => t.value)).catch(() => []);
      const node = require(path.join(APP, 'js', 'rueckspielen.js'));
      pruefe(sql.length >= 2 && /^-- dfg-nrw Rückspielen, Teil 1 von /.test(sql[0]) && sql.some(x => x.includes('insert into public.kind'))
        && /Prüfung nach dem Rückspielen/.test(sql[sql.length - 1]) && node.REIHENFOLGE.length === 21,
        'B18 Rückspielen: Probesicherung entschlüsselt, SQL-Teile und Prüfabfrage erzeugt', sql.map(x => x.slice(0, 40)));
      pruefe(await p.$eval('#s-pw3', e => e.value === '').catch(() => false), 'B18a Passwortfeld nach dem Prüfen geleert');
    }

    // 8 Beispielsets (B-57): auf der Aufgabenseite sichtbar, Rechtschreibung mit Demo-Sitzung
    if (!/demo-r2/.test(fs.readFileSync(path.join(APP, 'js', 'kurzaufgaben.js'), 'utf8'))) console.log('-- B19 übersprungen: App-Stand ohne B-57');
    else {
      await oeffne('aufgaben');
      const auf = await p.$eval('#view-aufgaben', e => e.innerText).catch(() => '');
      const mm = await mem();
      pruefe(/Beispiel Rechtschreibung Klasse 2/.test(auf) && /Beispiel Sprachgebrauch Klasse 3/.test(auf)
        && (mm.sitzungen || []).some(x => x.aufgabenset === 'demo-r2'), 'B19 Beispielsets Rechtschreibung und Sprachgebrauch vorhanden, Demo-Sitzung Rechtschreibung angelegt');
    }

    // 9 Ruhigere Oberfläche (S17: B-58 bis B-61)
    if (!/klassenAmpel/.test(fs.readFileSync(path.join(APP, 'js', 'app.js'), 'utf8'))) console.log('-- B20–B22 übersprungen: App-Stand ohne S17');
    else {
      await oeffne('klasse'); await p.selectOption('#k-test', '1'); await warte(1000);
      const kz = await p.$$eval('.ampel-kachel .ak-zahl', l => l.map(e => parseInt(e.textContent, 10)));
      const zeilen = (await p.$$('#k-ampel tbody tr')).length;
      pruefe(kz.length === 3 && zeilen === kz[0] + kz[1] && !(await p.$eval('#k-zahlen', e => e.open)), 'B20 Klasse: Ampel-Kacheln, Liste der Kinder mit Fördern oder Beobachten, Zahlen eingeklappt', { kz, zeilen });
      await p.click('#k-zahlen summary'); await warte(800);
      pruefe(await p.$eval('#k-profil svg', e => e.getBoundingClientRect().width > 300).catch(() => false) && (await p.$$('#k-matrix tbody tr')).length > 0, 'B21 „Zahlen zeigen“ öffnet Klassenprofil und Einzelergebnisse');
      await oeffne('kind');
      const chips = await p.$$eval('.kp-bereich .kp-zeile > .ampel', l => l.map(e => e.textContent.trim()));
      const mehr = await p.$('[data-kp-mehr]');
      let chart = false;
      if (mehr) { await p.click('[data-kp-mehr] summary'); await warte(800); chart = await p.$eval('[data-kp-mehr] [id^=kp-chart] svg', e => e.getBoundingClientRect().width > 300).catch(() => false); }
      pruefe(chips.length >= 1 && chips.every(c => /Fördern|Beobachten|Im Plan|kein Test/.test(c)) && chart, 'B22 Kinderprofil: Ampel je Fach, Verlauf auf Wunsch', chips);
    }

    // 10 Hilfe je Ansicht (B-63)
    if (!(await p.$('#hilfe-open'))) console.log('-- B23 übersprungen: App-Stand ohne Hilfe');
    else {
      await oeffne('klasse'); await p.click('#hilfe-open'); await warte(400);
      const h1 = await p.$eval('#hilfe', e => e.open ? e.innerText : '');
      await p.click('#hilfe-zu'); await warte(200);
      await oeffne('kind'); await p.click('#hilfe-open'); await warte(400);
      const h2 = await p.$eval('#hilfe', e => e.open ? e.innerText : '');
      pruefe(/Hilfe: Meine Klasse/.test(h1) && /Hilfe: Ein Kind/.test(h2) && /Fördern/.test(h2), 'B23 Hilfe zeigt je Ansicht den passenden Text', [h1.slice(0, 30), h2.slice(0, 30)]);
    }

    // B24 Vorführmodus (B-65): trotz Online-Konfiguration keine Datenbank, eigene Beispieldaten, Hinweisband
    if (!/vorfuehrung/.test(fs.readFileSync(path.join(APP, 'js', 'store.js'), 'utf8'))) console.log('-- B24 übersprungen: App-Stand ohne Vorführmodus');
    else {
      const c2 = await browser.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: 'block' });
      await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      await c2.route(/\/js\/config\.js$/, r => r.fulfill({ contentType: 'text/javascript',
        body: "window.APP_CONFIG = { SUPABASE_URL: 'https://beispiel.invalid', SUPABASE_ANON_KEY: 'kein-schluessel', AUTO_DEMO: false };" }));
      await c2.addInitScript(() => { window.__sbAufrufe = 0; window.supabase = { createClient() { window.__sbAufrufe++; throw new Error('Datenbank im Vorführmodus'); } }; });
      const q = await c2.newPage(); const f2 = []; q.on('pageerror', e => f2.push(e.message));
      await q.goto(B + 'index.html?vorfuehrung');
      const da = await q.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('dfg-vorfuehrung-v1')).tests.length >= 100; } catch (e) { return false; } }, null, { timeout: 60000 }).then(() => true, () => false);
      await q.waitForTimeout(1000);
      const r = await q.evaluate(() => ({ sb: window.__sbAufrufe, band: (document.getElementById('vorf-band') || {}).innerText || '',
        normal: localStorage.getItem('diagnostik-dashboard-v1'), n: JSON.parse(localStorage.getItem('dfg-vorfuehrung-v1') || '{"tests":[]}').tests.length,
        start: !!document.querySelector('#st-klasse') }));
      pruefe(da && r.n === 104 && r.sb === 0 && r.normal === null && /erfunden/.test(r.band) && r.start && f2.length === 0,
        'B24 Vorführmodus: ohne Datenbank, eigener Speicher, Hinweisband', Object.assign({ fehler: f2.slice(0, 2) }, r, { band: r.band.slice(0, 20) }));
      await c2.close();
    }

    pruefe(skriptfehler.length === 0, 'B17 keine Skriptfehler', skriptfehler.slice(0, 3));
  } catch (e) {
    fehler('Abbruch: ' + e.message.split('\n')[0]);
  }
  await browser.close(); srv.close();
  process.exit(fehlerZahl ? 1 : 0);
})();
