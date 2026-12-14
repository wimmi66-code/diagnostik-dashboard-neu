/* SQL zum Rückspielen einer Online-Sicherung in ein neues Supabase-Projekt (B-54).
   Erzeugt nur Text für den SQL Editor; schreibt nichts in die Datenbank.
   Gleiche Logik wie projekt/werkzeuge/rueckspielen.html (B-54a, lokal erprobt). */
(function () {
  'use strict';
  /* Reihenfolge nach Fremdschlüsseln. zuordnung (Konto ↔ Klasse) wird nicht zurückgespielt:
     Die Konten sind im neuen Projekt neu, die Zuordnungen legt die Schulleitung neu an. */
  const REIHENFOLGE = ['schuljahr', 'messzeitpunkt', 'regelversion', 'skala_bereich', 'kompetenz', 'massnahme', 'test', 'kind',
    'ergebnis', 'spiegel_notiz', 'fallbesprechung', 'foerderstufe', 'foerderplan', 'foerderziel', 'foerderziel_befund',
    'aufgabe', 'aufgabenset', 'aufgabenset_aufgabe', 'sitzung', 'antwort', 'klassenzuordnung'];
  const AUSGELASSEN = { zuordnung: 'Konten sind neu; Klassenzuordnung der Lehrkräfte neu anlegen' };
  /* Spalten, die auf public.profile zeigen. Fehlt das Konto im Zielprojekt, tritt das erste Leitungskonto an seine Stelle. */
  const KONTOSPALTEN = {
    antwort: ['bewertet_von'], aufgabe: ['eigenentwicklung_bestaetigt_von'], aufgabenset: ['erstellt_von'],
    fallbesprechung: ['erstellt_von'], foerderplan: ['freigegeben_von'], foerderstufe: ['bestaetigt_von'],
    klassenzuordnung: ['gesetzt_von'], regelversion: ['freigegeben_von'], sitzung: ['gestartet_von'], test: ['importiert_von']
  };
  /* Spalten mit „generated always as identity“: brauchen overriding system value und danach setval. */
  const IDENTITAET = ['test', 'ergebnis', 'spiegel_notiz'];

  const ident = (n) => { if (!/^[a-z_][a-z0-9_]*$/.test(n)) throw new Error('Unerwarteter Spaltenname: ' + n); return n; };

  function sortiereVorgaenger(zeilen) {          // foerderplan.vorgaenger zeigt auf foerderplan: Vorgänger zuerst
    const ids = new Set(), aus = []; let rest = zeilen.slice(), runde = 0;
    while (rest.length && runde++ < 1000) {
      const jetzt = rest.filter(z => !z.vorgaenger || ids.has(z.vorgaenger) || !zeilen.some(y => y.id === z.vorgaenger));
      if (!jetzt.length) { aus.push(...rest); break; }
      jetzt.forEach(z => { ids.add(z.id); aus.push(z); });
      rest = rest.filter(z => !jetzt.includes(z));
    }
    return aus;
  }

  function tag(json) { let t = 'dfg_json'; let i = 0; while (json.includes('$' + t + '$')) t = 'dfg_json' + (++i); return '$' + t + '$'; }

  function einfuegen(tabelle, zeilen) {
    const spalten = [...new Set(zeilen.flatMap(z => Object.keys(z)))].map(ident);
    const konto = KONTOSPALTEN[tabelle] || [];
    const ausdruck = spalten.map(s => konto.includes(s)
      ? `case when x.${s} is null then null when exists (select 1 from public.profile p where p.id = x.${s}) then x.${s} else v_leitung end`
      : `x.${s}`).join(', ');
    const json = JSON.stringify(zeilen), q = tag(json);
    return `  insert into public.${tabelle} (${spalten.join(', ')})${IDENTITAET.includes(tabelle) ? ' overriding system value' : ''}\n` +
      `  select ${ausdruck}\n  from jsonb_populate_recordset(null::public.${tabelle}, ${q}${json}${q}::jsonb) x\n  on conflict do nothing;\n` +
      `  get diagnostics n = row_count; raise notice '% : % neue Zeilen', '${tabelle}', n;\n`;
  }

  function teil(nr, gesamt, bloecke, tabellen, schluss) {
    const trig = [...new Set(tabellen)];
    return `-- dfg-nrw Rückspielen, Teil ${nr} von ${gesamt}. Unverändert im SQL Editor ausführen.\n` +
      `-- Läuft ganz oder gar nicht. Erneutes Ausführen fügt nichts doppelt ein.\ndo $dfg$\ndeclare v_leitung uuid; n bigint;\nbegin\n` +
      `  select id into v_leitung from public.profile where rolle = 'leitung' order by erstellt limit 1;\n` +
      `  if v_leitung is null then raise exception 'Kein Leitungskonto im Zielprojekt. Zuerst anmelden und Rolle leitung setzen (Anleitung Schritt 3).'; end if;\n` +
      trig.map(t => `  alter table public.${t} disable trigger user;\n`).join('') +
      bloecke.join('') +
      trig.map(t => `  alter table public.${t} enable trigger user;\n`).join('') +
      trig.filter(t => IDENTITAET.includes(t)).map(t =>
        `  perform setval(pg_get_serial_sequence('public.${t}', 'id'), greatest(coalesce((select max(id) from public.${t}), 1), 1));\n`).join('') +
      (schluss || '') + `end\n$dfg$;\n`;
  }

  function erzeugeTeile(daten, maxBytes) {
    const t = daten.tabellen || {};
    const stuecke = [];                                    // {tabelle, zeilen}
    for (const name of REIHENFOLGE) {
      let zeilen = t[name] || [];
      if (!zeilen.length) continue;
      if (name === 'foerderplan') zeilen = sortiereVorgaenger(zeilen);
      let akt = [], groesse = 0;
      for (const z of zeilen) {
        const g = JSON.stringify(z).length + 1;
        if (akt.length && groesse + g > maxBytes) { stuecke.push({ tabelle: name, zeilen: akt }); akt = []; groesse = 0; }
        akt.push(z); groesse += g;
      }
      if (akt.length) stuecke.push({ tabelle: name, zeilen: akt });
    }
    const gruppen = []; let g = null;
    for (const s of stuecke) {
      const len = JSON.stringify(s.zeilen).length;
      if (!g || g.groesse + len > maxBytes) { g = { stuecke: [], groesse: 0 }; gruppen.push(g); }
      g.stuecke.push(s); g.groesse += len;
    }
    const schluss = `  insert into public.protokoll (benutzer, ereignis, objekt) values (v_leitung, 'rueckspielen', ${sqlText('Sicherung vom ' + (daten.erstellt || '?'))});\n`;
    return gruppen.map((gr, i) => teil(i + 1, gruppen.length, gr.stuecke.map(s => einfuegen(s.tabelle, s.zeilen)),
      gr.stuecke.map(s => s.tabelle), i === gruppen.length - 1 ? schluss : ''));
  }

  function sqlText(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

  function pruefabfrage(daten) {
    const t = daten.tabellen || {};
    const zeilen = REIHENFOLGE.filter(n => t[n]).map(n =>
      `select ${sqlText(n)} as tabelle, ${t[n].length} as soll, (select count(*) from public.${n}) as ist`);
    return `-- Prüfung nach dem Rückspielen: ist muss mindestens soll sein (mehr ist möglich, wenn das Zielprojekt schon Daten hatte).\n` +
      `select tabelle, soll, ist, case when ist >= soll then 'ok' else 'FEHLT' end as befund from (\n  ` + zeilen.join('\n  union all ') + `\n) p order by tabelle;\n`;
  }

  const Rueckspielen = { erzeugeTeile, pruefabfrage, REIHENFOLGE, AUSGELASSEN };
  if (typeof window !== 'undefined') window.Rueckspielen = Rueckspielen;
  if (typeof module !== 'undefined') module.exports = Rueckspielen;
})();
