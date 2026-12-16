/* Datenschicht: Supabase (online) oder Browser-Speicher (Demo/lokal). */
(function (root) {
  'use strict';
  /* Vorführmodus (B-65): Adresse mit ?vorfuehrung zeigt die erfundenen Beispieldaten ohne Anmeldung und ohne Datenbank,
     in einem eigenen Browser-Speicher. Für Präsentationen, auch ohne Netz, wenn die Seite vorher einmal geladen wurde. */
  const vorfuehrung = /[?&]vorfuehrung(?:[=&]|$)/.test((root.location && root.location.search) || '');
  const LS_KEY = vorfuehrung ? 'dfg-vorfuehrung-v1' : 'diagnostik-dashboard-v1';
  const cfg = root.APP_CONFIG || {};
  const online = !vorfuehrung && !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && root.supabase);
  const sb = online ? root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  /* ---------- lokal ---------- */
  function lsLoad() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || { tests: [], nextId: 1 }; }
    catch (e) { return { tests: [], nextId: 1 }; }
  }
  let mem = lsLoad();
  function lsSave() { try { localStorage.setItem(LS_KEY, JSON.stringify(mem)); } catch (e) { /* privat/voll */ } }

  const gleich = (a, b) => a.verfahren === b.verfahren && (a.testversion || '') === (b.testversion || '') &&
    String(a.klasse).toLowerCase() === String(b.klasse).toLowerCase() && a.schuljahr === b.schuljahr &&
    (a.testdatum || null) === (b.testdatum || null);

  /* ---------- Supabase: alle Zeilen seitenweise ---------- */
  /** Tabelle oder Sicht fehlt in der Datenbank (Migration nicht eingespielt oder Schema-Cache von Supabase veraltet).
      Andere Fehler, z. B. fehlende Rechte, werden angezeigt statt verschluckt. */
  const fehlt = (error) => error && (error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache|could not find the table/i.test(error.message || ''));
  async function alleZeilen(table, select, order) {
    const out = []; const step = 1000;
    for (let from = 0; ; from += step) {
      let q = sb.from(table).select(select).range(from, from + step - 1);
      if (order) q = q.order(order);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...data);
      if (data.length < step) break;
    }
    return out;
  }

  const Store = {
    vorfuehrung,
    online,
    sb,

    async session() {
      if (!online) return { user: { email: 'lokal' }, rolle: 'leitung', lokal: true };
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const user = data.session.user;
      const { data: prof } = await sb.from('profile').select('*').eq('id', user.id).maybeSingle();
      return { user, rolle: prof ? prof.rolle : 'lehrkraft', profil: prof };
    },

    async login(email) {
      const { error } = await sb.auth.signInWithOtp({
        email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: cfg.ALLOW_SIGNUP !== false }
      });
      if (error) throw error;
    },
    async loginPasswort(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async passwortAendern(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
    },
    async logout() { if (online) await sb.auth.signOut(); },

    /** Alle sichtbaren Tests inkl. Ergebnisse */
    async ladeAlles() {
      if (!online) return JSON.parse(JSON.stringify(mem.tests));
      const tests = await alleZeilen('test', '*', 'id');
      const erg = await alleZeilen('ergebnis', 'id,test_id,kennung,skala,skala_name,rw,pr,tw,ks,fq,hinweis', 'id');
      const byTest = new Map(tests.map(t => [t.id, Object.assign(t, { ergebnisse: [] })]));
      for (const e of erg) { const t = byTest.get(e.test_id); if (t) t.ergebnisse.push(e); }
      return tests;
    },

    async findeDuplikat(meta) {
      if (!online) return mem.tests.find(t => gleich(t, meta)) || null;
      let q = sb.from('test').select('id').eq('verfahren', meta.verfahren).eq('klasse', meta.klasse).eq('schuljahr', meta.schuljahr);
      q = meta.testversion ? q.eq('testversion', meta.testversion) : q.is('testversion', null);
      q = meta.testdatum ? q.eq('testdatum', meta.testdatum) : q.is('testdatum', null);
      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      return data;
    },

    async speichereTest(meta, ergebnisse, ersetzen) {
      if (online) {
        // B-47: Ersetzen und Einfügen in einer Transaktion (Migration 0005); ohne 0005 der bisherige Weg
        const { data, error } = await sb.rpc('test_importieren', { p_test: meta, p_ergebnisse: ergebnisse, p_ersetzen: !!ersetzen });
        if (!error) return data;
        if (error.code === '23505') { const e = new Error('Dieser Test ist bereits gespeichert.'); e.code = 'DUP'; throw e; }
        if (!(error.code === 'PGRST202' || /could not find the function/i.test(error.message || ''))) throw error;
      }
      const dup = await this.findeDuplikat(meta);
      if (dup && !ersetzen) { const e = new Error('Dieser Test ist bereits gespeichert.'); e.code = 'DUP'; throw e; }
      if (dup) await this.loescheTest(dup.id);
      if (!online) {
        const id = mem.nextId++;
        mem.tests.push(Object.assign({ id, importiert_am: new Date().toISOString() }, meta, { ergebnisse }));
        lsSave();
        return id;
      }
      const row = {
        verfahren: meta.verfahren, fach: meta.fach, testversion: meta.testversion || null, klasse: meta.klasse,
        stufe: meta.stufe, schuljahr: meta.schuljahr, testdatum: meta.testdatum || null, norm: meta.norm || null, datei: meta.datei || null
      };
      const { data: t, error } = await sb.from('test').insert(row).select('id').single();
      if (error) throw error;
      const rows = ergebnisse.map(e => ({
        test_id: t.id, kennung: e.kennung, skala: e.skala, skala_name: e.skala_name,
        rw: e.rw, pr: e.pr, tw: e.tw, ks: e.ks, fq: e.fq, hinweis: e.hinweis
      }));
      for (let i = 0; i < rows.length; i += 500) {
        const { error: e2 } = await sb.from('ergebnis').insert(rows.slice(i, i + 500));
        if (e2) { await sb.from('test').delete().eq('id', t.id); throw e2; }
      }
      return t.id;
    },

    async loescheTest(id) {
      if (!online) { mem.tests = mem.tests.filter(t => t.id !== id); lsSave(); return; }
      const { error } = await sb.from('test').delete().eq('id', id);
      if (error) throw error;
    },

    /* ---------- Verwaltung (nur online) ---------- */
    async profile() {
      const { data, error } = await sb.from('profile').select('*').order('email');
      if (error) throw error; return data;
    },
    async setzeRolle(id, rolle) {
      const { error } = await sb.from('profile').update({ rolle }).eq('id', id);
      if (error) throw error;
    },
    async zuordnungen() {
      const { data, error } = await sb.from('zuordnung').select('*').order('schuljahr', { ascending: false });
      if (error) throw error; return data;
    },
    async neueZuordnung(user_id, klasse, schuljahr) {
      const { error } = await sb.from('zuordnung').insert({ user_id, klasse, schuljahr });
      if (error) throw error;
    },
    async loescheZuordnung(id) {
      const { error } = await sb.from('zuordnung').delete().eq('id', id);
      if (error) throw error;
    },

    /** Viele Tests auf einmal löschen: nach Schuljahr oder nach Dateinamen-Präfix (z. B. TESTDATEN) */
    async loescheMehrere({ schuljahr, dateiPrefix }) {
      const passt = (t) => (schuljahr ? t.schuljahr === schuljahr : true) && (dateiPrefix ? String(t.datei || '').startsWith(dateiPrefix) : true);
      if (!online) {
        const vorher = mem.tests.length;
        mem.tests = mem.tests.filter(t => !passt(t));
        if (schuljahr && !dateiPrefix) mem.notizen = (mem.notizen || []).filter(n => n.schuljahr !== schuljahr);
        lsSave(); return vorher - mem.tests.length;
      }
      let q = sb.from('test').delete({ count: 'exact' });
      if (schuljahr) q = q.eq('schuljahr', schuljahr);
      if (dateiPrefix) q = q.like('datei', dateiPrefix + '%');
      const { error, count } = await q;
      if (error) throw error;
      if (schuljahr && !dateiPrefix) await sb.from('spiegel_notiz').delete().eq('schuljahr', schuljahr);
      return count;
    },

    /* ---------- Jahrgangsspiegel-Notizen ---------- */
    async notizen() {
      if (!online) return JSON.parse(JSON.stringify(mem.notizen || []));
      const { data, error } = await sb.from('spiegel_notiz').select('*');
      if (error) { if (/spiegel_notiz/.test(error.message)) return []; throw error; }
      return data;
    },
    async speichereNotiz(n) {
      const key = (x) => [x.schuljahr, x.halbjahr, x.stufe, x.klasse || ''].join('|');
      const row = { schuljahr: n.schuljahr, halbjahr: n.halbjahr, stufe: n.stufe, klasse: n.klasse || '',
        klassenleitung: n.klassenleitung ?? null, text: n.text ?? null };
      if (!online) {
        mem.notizen = (mem.notizen || []).filter(x => key(x) !== key(row));
        mem.notizen.push(row); lsSave(); return;
      }
      const { error } = await sb.from('spiegel_notiz').upsert(Object.assign(row, { geaendert_am: new Date().toISOString() }),
        { onConflict: 'schuljahr,halbjahr,stufe,klasse' });
      if (error) throw error;
    },

    /* ---------- Risikoregeln (B-11): online Tabelle regelversion aus Migration 0002 ---------- */
    async regelversion() {
      if (!online) return mem.regelversion ? { regeln: mem.regelversion, quelle: 'lokal' } : null;
      const { data, error } = await sb.from('regelversion').select('regeln, freigegeben_am').eq('art', 'risiko')
        .not('freigegeben_am', 'is', null).order('freigegeben_am', { ascending: false }).limit(1);
      if (error) { if (/regelversion/.test(error.message)) return null; throw error; }   // Tabelle noch nicht angelegt
      return data && data.length ? { regeln: data[0].regeln, quelle: 'datenbank' } : null;
    },
    async speichereRegelversion(rw) {
      if (!online) { mem.regelversion = rw; lsSave(); return; }
      const { data } = await sb.auth.getSession();
      const { error } = await sb.from('regelversion').insert({ id: rw.version, art: 'risiko', regeln: rw,
        gueltig_ab: new Date().toISOString().slice(0, 10), freigegeben_von: data.session.user.id, freigegeben_am: new Date().toISOString() });
      if (error) {
        if (/regelversion/.test(error.message) && /exist|find/i.test(error.message)) throw new Error('Die Datenbank kennt noch keine Regelversionen (Migration 0002 fehlt).');
        throw error;
      }
    },

    /* ---------- Verlauf je Kind (B-12, E-03): Sicht befund_v zeigt auch frühere Klassen der eigenen Kinder ---------- */
    /** Zeilen aus befund_v (eine je Wertart) zu Tests mit Ergebnissen zusammenführen. */
    befundZuTests(rows) {
      const tests = new Map();
      for (const r of rows) {
        if (!tests.has(r.test_id)) tests.set(r.test_id, { id: r.test_id, verfahren: r.verfahren, schuljahr: r.schuljahr, klasse: r.klasse,
          testdatum: r.datum, testversion: null, fach: null, aus_befund: true, ergebnisse: [] });
        const t = tests.get(r.test_id);
        let e = t.ergebnisse.find(x => x.id === r.ergebnis_id);
        if (!e) { e = { id: r.ergebnis_id, kennung: r.kennung, skala: r.skala, skala_name: r.teilbereich, rw: null, pr: null, tw: null, hinweis: r.hinweis }; t.ergebnisse.push(e); }
        if (r.wertart === 'PR') e.pr = r.wert; else if (r.wertart === 'T') e.tw = r.wert; else if (r.wertart === 'LQ') e.rw = r.wert;
      }
      return [...tests.values()];
    },
    async befundeKind(kennung) {
      if (!online) return [];
      const { data, error } = await sb.from('befund_v')
        .select('ergebnis_id,kennung,test_id,schuljahr,datum,verfahren,klasse,skala,teilbereich,wertart,wert,hinweis').eq('kennung', kennung);
      if (error) { if (fehlt(error)) return []; throw error; }   // ohne Migration 0002
      return this.befundZuTests(data);
    },

    /* ---------- Förderstufen (B-43): online Tabelle foerderstufe aus Migration 0002 ---------- */
    /** Alle Stufen-Einträge eines Kindes, neueste zuerst. null = Tabelle fehlt (Migration 0002 nicht eingespielt). */
    async foerderstufen(kennung) {
      const neu = (a, b) => String(b.bestaetigt_am || '').localeCompare(String(a.bestaetigt_am || ''));
      if (!online) return (mem.foerderstufen || []).filter(x => x.kind === kennung).sort(neu);
      const { data, error } = await sb.from('foerderstufe').select('*').eq('kind', kennung);
      if (error) { if (fehlt(error)) return null; throw error; }
      return data.sort(neu);
    },
    async speichereFoerderstufe(r) {
      const jetzt = new Date().toISOString();
      const row = { kind: r.kind, bereich: r.bereich, vorgeschlagen: r.vorgeschlagen, bestaetigt: r.bestaetigt,
        begruendung: r.begruendung || [], regelversion: r.regelversion, datum: jetzt.slice(0, 10) };
      if (!online) {
        if (r.bestaetigt === 3 && !root.Fall.basisStufe3((mem.fallbesprechungen || []).filter(f => f.kind === r.kind), r.bereich, jetzt.slice(0, 10)))
          throw new Error('Förderstufe 3 erst nach dokumentierter Fallbesprechung für diesen Bereich.');
        mem.foerderstufen = mem.foerderstufen || [];
        mem.foerderstufen.push(Object.assign({ id: 'lokal-' + Date.now(), bestaetigt_am: jetzt, bestaetigt_von: 'lokal' }, row));
        lsSave(); return;
      }
      const { data } = await sb.auth.getSession();
      const { error } = await this._mitRegelversion(() => sb.from('foerderstufe').insert(Object.assign({}, row, { bestaetigt_von: data.session.user.id, bestaetigt_am: jetzt })), row.regelversion);
      if (error) {
        if (/foerderstufe/.test(error.message) && /exist|find/i.test(error.message)) throw new Error('Förderstufen gibt es in der Datenbank erst nach Migration 0002.');
        if (/Fallbesprechung/.test(error.message)) throw new Error(error.message);
        throw error;
      }
    },

    /** Führt einen Insert aus; fehlt die Regelversion in der Datenbank (Fremdschlüssel), legt die Schulleitung sie an
        (RLS: nur Leitung) und der Insert wird wiederholt. Liefert { data, error } des Inserts. */
    async _mitRegelversion(ins, version) {
      let res = await ins();
      if (res.error && res.error.code === '23503' && /regelversion/.test(res.error.message + (res.error.details || ''))) {
        const rw = root.Regeln.aktiv(); delete rw.quelle;
        try { await this.speichereRegelversion(rw); }
        catch (e) { throw new Error(`Die Regelversion ${version} ist noch nicht in der Datenbank. Sie wird gespeichert, sobald die Schulleitung einmal eine Förderstufe bestätigt oder einen Förderplan anlegt.`); }
        res = await ins();
      }
      return res;
    },

    /* ---------- Förderpläne (B-25, B-26): online foerderplan, foerderziel, foerderziel_befund (Migration 0002) ---------- */
    /** Pläne eines Kindes, neueste Version zuerst. null = Tabellen fehlen. Befunde online nur mit ergebnis_id. */
    async foerderplaene(kennung) {
      const sort = (a, b) => (b.version - a.version) || String(b.beginn).localeCompare(String(a.beginn));
      if (!online) return JSON.parse(JSON.stringify((mem.foerderplaene || []).filter(p => p.kind === kennung))).sort(sort);
      const { data: pl, error } = await sb.from('foerderplan').select('*').eq('kind', kennung);
      if (error) { if (fehlt(error)) return null; throw error; }
      if (!pl.length) return [];
      const { data: zi, error: e2 } = await sb.from('foerderziel').select('*').in('plan', pl.map(p => p.id));
      if (e2) throw e2;
      let zb = [];
      if (zi.length) { const r = await sb.from('foerderziel_befund').select('*').in('ziel', zi.map(z => z.id)); if (r.error) throw r.error; zb = r.data; }
      // massnahmen (jsonb) trägt { nr, bereich, liste, begruendung }; ältere Form: Liste
      const mz = (m) => Array.isArray(m) ? { nr: 99, liste: m } : (m || { liste: [] });
      return pl.map(p => Object.assign(p, { ziele: zi.filter(z => z.plan === p.id)
        .map(z => { const m = mz(z.massnahmen); return { id: z.id, nr: m.nr, bereich: m.bereich || '', kompetenz: z.kompetenz, ziel: z.ziel, massnahmen: m.liste || [],
          begruendung: m.begruendung || '', material: z.material || '', ergebnis: z.ergebnis, befunde: zb.filter(b => b.ziel === z.id).map(b => ({ ergebnis_id: b.ergebnis })) }; })
        .sort((a, b) => a.nr - b.nr) })).sort(sort);
    },
    /** Speichert einen Entwurf (neu oder geändert); liefert die Plan-ID. Freigegebene Pläne ändert nur eine neue Version. */
    async speichereFoerderplan(plan) {
      if (!online) {
        mem.foerderplaene = mem.foerderplaene || [];
        const p = JSON.parse(JSON.stringify(plan));
        if (!p.id) p.id = 'lokal-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
        else p.status = 'in_bearbeitung';
        mem.foerderplaene = mem.foerderplaene.filter(x => x.id !== p.id).concat([p]); lsSave(); return p.id;
      }
      const zeile = { kind: plan.kind, version: plan.version || 1, vorgaenger: plan.vorgaenger || null, status: plan.id ? 'in_bearbeitung' : 'entwurf',
        regelversion: plan.regelversion, beginn: plan.beginn, ueberpruefung: plan.ueberpruefung };
      let id = plan.id;
      if (!id) {
        const { data, error } = await this._mitRegelversion(() => sb.from('foerderplan').insert(zeile).select('id').single(), zeile.regelversion);
        if (error) { if (/foerderplan/.test(error.message) && /exist|find/i.test(error.message)) throw new Error('Förderpläne gibt es in der Datenbank erst nach Migration 0002.'); throw error; }
        id = data.id;
      } else {
        const { error } = await sb.from('foerderplan').update({ beginn: zeile.beginn, ueberpruefung: zeile.ueberpruefung, status: 'in_bearbeitung' }).eq('id', id);
        if (error) throw error;
        const { error: e2 } = await sb.from('foerderziel').delete().eq('plan', id);
        if (e2) throw e2;
      }
      try {
        for (const [i, z] of plan.ziele.entries()) {
          const { data: zd, error } = await sb.from('foerderziel').insert({ plan: id, kompetenz: z.kompetenz || null, ziel: z.ziel, material: z.material || null,
            massnahmen: { nr: i + 1, bereich: z.bereich || '', liste: z.massnahmen || [], begruendung: z.begruendung || '' } }).select('id').single();
          if (error) throw error;
          const refs = [...new Set((z.befunde || []).map(b => b.ergebnis_id).filter(x => x != null))].map(e => ({ ziel: zd.id, ergebnis: e }));
          if (refs.length) { const { error: e3 } = await sb.from('foerderziel_befund').insert(refs); if (e3) throw e3; }
        }
      } catch (e) {
        if (!plan.id) await sb.from('foerderplan').delete().eq('id', id);   // neuer Plan: keine Teildaten zurücklassen
        throw e;
      }
      return id;
    },
    async freigebenFoerderplan(id) {
      if (!online) {
        const p = (mem.foerderplaene || []).find(x => x.id === id);
        if (!p || !['entwurf', 'in_bearbeitung'].includes(p.status)) throw new Error('Plan ist bereits freigegeben.');
        Object.assign(p, { status: 'freigegeben', freigegeben_von: 'lokal', freigegeben_am: new Date().toISOString() }); lsSave(); return;
      }
      const { error } = await sb.rpc('foerderplan_freigeben', { p: id });
      if (error) throw error;
    },
    /** B-27: Überprüfung eines freigegebenen Plans. ergebnisse: { zielId: 'erreicht' | 'teilweise' | 'nicht' } für jedes Ziel. */
    async ueberpruefeFoerderplan(id, ergebnisse) {
      if (!online) {
        const p = (mem.foerderplaene || []).find(x => x.id === id);
        if (!p || p.status !== 'freigegeben') throw new Error('Nur ein freigegebener Plan wird überprüft.');
        p.ziele.forEach((z, i) => { z.ergebnis = ergebnisse[z.id || String(i)]; });
        Object.assign(p, { status: 'ueberprueft', ueberprueft_am: new Date().toISOString() }); lsSave(); return;
      }
      const { error } = await sb.rpc('foerderplan_ueberpruefen', { p: id, ergebnisse });
      if (error) {
        if (/foerderplan_ueberpruefen/.test(error.message) && /find|exist|schema cache/i.test(error.message)) throw new Error('Überprüfen braucht Migration 0007.');
        throw error;
      }
    },
    /** B-27: freigegebene Pläne mit Überprüfungstermin bis zum Datum bis (JJJJ-MM-TT); RLS begrenzt online auf eigene Kinder */
    async faelligeUeberpruefungen(bis) {
      const f = (p) => p.status === 'freigegeben' && String(p.ueberpruefung) <= bis;
      const aus = (l) => l.filter(f).map(p => ({ id: p.id, kind: p.kind, version: p.version, ueberpruefung: p.ueberpruefung }))
        .sort((a, b) => String(a.ueberpruefung).localeCompare(String(b.ueberpruefung)));
      if (!online) return aus(mem.foerderplaene || []);
      const { data, error } = await sb.from('foerderplan').select('id, kind, version, status, ueberpruefung').eq('status', 'freigegeben').lte('ueberpruefung', bis);
      if (error) { if (fehlt(error)) return []; throw error; }
      return aus(data);
    },
    async loescheFoerderplan(id) {
      if (!online) { mem.foerderplaene = (mem.foerderplaene || []).filter(x => x.id !== id); lsSave(); return; }
      const { error } = await sb.from('foerderplan').delete().eq('id', id);
      if (error) throw error;
    },

    /* ---------- Fallbesprechung (B-45) und Zählung je Förderstufe (B-44) ---------- */
    /** Fallbesprechungen eines Kindes, neueste zuerst. null = Tabelle fehlt. Ohne Migration 0004 fehlt das Feld bereiche. */
    async fallbesprechungen(kennung) {
      const neu = (a, b) => String(b.datum).localeCompare(String(a.datum));
      if (!online) return JSON.parse(JSON.stringify((mem.fallbesprechungen || []).filter(f => f.kind === kennung))).sort(neu);
      const { data, error } = await sb.from('fallbesprechung').select('*').eq('kind', kennung);
      if (error) { if (fehlt(error)) return null; throw error; }
      return data.map(f => Object.assign({ bereiche: [] }, f)).sort(neu);
    },
    async speichereFallbesprechung(f) {
      const fe = root.Fall.pruefe(f, new Date().toLocaleDateString('sv-SE'));
      if (fe.length) throw new Error(fe.join(' '));
      const row = { kind: f.kind, datum: f.datum, beteiligte: f.beteiligte, beschluss: f.beschluss.trim(),
        naechster_termin: f.naechster_termin || null, bereiche: f.bereiche || [] };
      if (!online) {
        mem.fallbesprechungen = (mem.fallbesprechungen || []).concat([Object.assign({ id: 'lokal-' + Date.now(), erstellt_von: 'lokal' }, row)]);
        lsSave(); return;
      }
      const { error } = await sb.from('fallbesprechung').insert(row);
      if (error) {
        if (/bereiche/.test(error.message) && /column|find/i.test(error.message)) throw new Error('Für Fallbesprechungen fehlt in der Datenbank Migration 0004.');
        if (error.code === '23514') throw new Error('Die Datenbank lehnt die Fallbesprechung ab: mindestens zwei Rollen, Beschluss ab 10 Zeichen, keine Namen, Folgetermin nach dem Datum.');
        throw error;
      }
    },
    /** Alle sichtbaren Förderstufen (für Zählungen). null = Tabelle fehlt. */
    async alleFoerderstufen() {
      if (!online) return JSON.parse(JSON.stringify(mem.foerderstufen || []));
      try { return await alleZeilen('foerderstufe', 'kind,bereich,vorgeschlagen,bestaetigt,bestaetigt_am,begruendung', 'bestaetigt_am'); }
      catch (e) { if (fehlt(e)) return null; throw e; }
    },

    /* ---------- Kurzaufgaben und Testsitzung (B-16, Migration 0005) ---------- */
    /** Aufgabensets mit Aufgabenzahl; null, wenn Migration 0005 fehlt */
    async aufgabensets() {
      if (!online) return Kurz.DEMO_SETS.concat(mem.aufgabensets || []).map(s => ({ id: s.id, titel: s.titel, jahrgang: s.jahrgang, bereich: s.bereich, anzahl: s.aufgaben.length, demo: !!s.demo }));
      const { data, error } = await sb.from('aufgabenset').select('id,titel,jahrgang,bereich,aufgabenset_aufgabe(count)').order('jahrgang').order('titel');
      if (error) { if (fehlt(error)) return null; throw error; }
      return data.map(s => ({ id: s.id, titel: s.titel, jahrgang: s.jahrgang, bereich: s.bereich, anzahl: (s.aufgabenset_aufgabe[0] || {}).count || 0 }));
    },
    async sitzungStarten({ klasse, schuljahr, set, kinder, minuten }) {
      if (online) {
        const { data, error } = await sb.rpc('sitzung_starten', { p_klasse: klasse, p_schuljahr: schuljahr, p_set: set, p_kinder: kinder, p_minuten: minuten });
        if (error) throw error;
        return data[0];
      }
      const jetzt = Date.now();
      const s = { id: 'lokal-' + jetzt, code: Kurz.neuerCode(), klasse, schuljahr, aufgabenset: set, kinder, gestartet_von: 'lokal',
        gestartet_am: new Date(jetzt).toISOString(), gueltig_bis: new Date(jetzt + minuten * 60000).toISOString(), beendet_am: null };
      mem.sitzungen = (mem.sitzungen || []).concat([s]); lsSave();
      return { id: s.id, code: s.code, gueltig_bis: s.gueltig_bis };
    },
    /** Letzte 20 Sitzungen mit ihren Antworten; null, wenn Migration 0005 fehlt */
    async sitzungen() {
      if (!online) {
        let antw; try { antw = JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []; } catch (e) { antw = []; }
        return (mem.sitzungen || []).slice().sort((a, b) => b.gestartet_am.localeCompare(a.gestartet_am)).slice(0, 20)
          .map(s => Object.assign({}, s, { antworten: antw.filter(a => a.sitzung === s.id) }));
      }
      const { data, error } = await sb.from('sitzung').select('*').order('gestartet_am', { ascending: false }).limit(20);
      if (error) { if (fehlt(error)) return null; throw error; }
      const ids = data.map(s => s.id), antw = [];
      if (ids.length) {
        for (let from = 0; ; from += 1000) {
          const { data: a, error: e2 } = await sb.from('antwort').select('id,sitzung,kind,aufgabe,korrekt').in('sitzung', ids).range(from, from + 999);
          if (e2) throw e2;
          antw.push(...a); if (a.length < 1000) break;
        }
      }
      return data.map(s => Object.assign(s, { antworten: antw.filter(a => a.sitzung === s.id) }));
    },
    /** B-55: Freitext-Antworten einer Sitzung mit Frage und Antworttext */
    async freitextAntworten(sitzung) {
      const set = await this.aufgabenset(sitzung.aufgabenset);
      const frei = new Map(((set && set.aufgaben) || []).filter(a => a.typ === 'freitext').map(a => [a.id, a.inhalt.frage]));
      if (!frei.size) return [];
      let rows;
      if (!online) {
        try { rows = (JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []).filter(a => a.sitzung === sitzung.id); } catch (e) { rows = []; }
      } else {
        const { data, error } = await sb.from('antwort').select('id,kind,aufgabe,antwort,korrekt,bewertet_von').eq('sitzung', sitzung.id).in('aufgabe', [...frei.keys()]);
        if (error) throw error; rows = data;
      }
      return rows.filter(a => frei.has(a.aufgabe)).map(a => ({ id: a.id, kind: a.kind, aufgabe: a.aufgabe, frage: frei.get(a.aufgabe),
        text: String((a.antwort || {}).wert ?? ''), korrekt: a.korrekt ?? null }))
        .sort((a, b) => a.kind.localeCompare(b.kind, 'de', { numeric: true }) || a.frage.localeCompare(b.frage));
    },
    /** B-55: Lehrkraft bewertet eine Freitext-Antwort (RLS antwort_bewerten: nur Kinder der eigenen Klasse) */
    async bewerteAntwort(id, korrekt) {
      if (!online) {
        let alle; try { alle = JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []; } catch (e) { alle = []; }
        const a = alle.find(x => x.id === id); if (!a) throw new Error('Antwort nicht gefunden.');
        a.korrekt = korrekt; a.bewertet_von = 'lokal';
        localStorage.setItem('dfg-lokal-antworten', JSON.stringify(alle)); return;
      }
      const { data: ses } = await sb.auth.getSession();
      const { data, error } = await sb.from('antwort').update({ korrekt, bewertet_von: ses.session.user.id }).eq('id', id).select('id');
      if (error) throw error;
      if (!data.length) throw new Error('Keine Berechtigung für diese Antwort.');
    },
    /** Für B-20: Map Aufgabe → Kompetenz und Map Kompetenz → Beschreibung */
    async kurzKompetenzen() {
      if (!online) return { kompetenzVon: new Map(Kurz.DEMO_SETS.concat(mem.aufgabensets || []).flatMap(s => s.aufgaben.map(a => [a.id, a.kompetenz]))),
        namen: new Map(Object.entries(Kurz.DEMO_KOMPETENZ).map(([k, v]) => [k, v.name]).concat((mem.kompetenzen || []).map(k => [k.id, k.beschreibung]))) };
      const [{ data: auf, error: e1 }, { data: kom, error: e2 }] = await Promise.all([
        sb.from('aufgabe').select('id,kompetenz'), sb.from('kompetenz').select('id,beschreibung')]);
      if (e1) throw e1; if (e2 && !fehlt(e2)) throw e2;
      return { kompetenzVon: new Map(auf.map(a => [a.id, a.kompetenz])), namen: new Map((kom || []).map(k => [k.id, k.beschreibung])) };
    },
    /* ---------- Aufgabenpflege (B-19): Schulleitung und Fachkonferenz; RLS aus Migration 0005 ---------- */
    /** Kompetenzen [{ id, bereich, beschreibung }]; leer, solange das Kompetenzmodell fehlt (B-15) */
    async kompetenzen() {
      if (!online) return Object.entries(Kurz.DEMO_KOMPETENZ).map(([id, v]) => ({ id, bereich: v.bereich, beschreibung: v.name })).concat(mem.kompetenzen || []);
      const { data, error } = await sb.from('kompetenz').select('id,bereich,beschreibung').order('id');
      if (error) { if (fehlt(error)) return []; throw error; }
      return data;
    },
    async speichereKompetenz(k) {
      if (!/^[DM]-[A-Z]{2,3}-[0-9]{2}$/.test(k.id)) throw new Error('Kompetenz-ID ungültig.');
      if (!online) { mem.kompetenzen = (mem.kompetenzen || []).concat([k]); lsSave(); return; }
      const { error } = await sb.from('kompetenz').insert(k);
      if (error) { if (error.code === '23505') throw new Error(`Kompetenz ${k.id} gibt es schon.`); throw error; }
    },
    /** Ein Set mit allen Aufgaben in Reihenfolge, Lösungen eingeschlossen (nur für Pflegende lesbar über RLS: angemeldet) */
    async aufgabenset(id) {
      if (!online) { const s = Kurz.DEMO_SETS.concat(mem.aufgabensets || []).find(x => x.id === id); return s ? JSON.parse(JSON.stringify(s)) : null; }
      const { data: st, error } = await sb.from('aufgabenset').select('id,titel,jahrgang,bereich').eq('id', id).maybeSingle();
      if (error) throw error; if (!st) return null;
      const { data: sa, error: e2 } = await sb.from('aufgabenset_aufgabe').select('pos, aufgabe(id,kompetenz,jahrgang,niveau,typ,inhalt,loesung)').eq('set_id', id).order('pos');
      if (e2) throw e2;
      const { count, error: e3 } = await sb.from('sitzung').select('id', { count: 'exact', head: true }).eq('aufgabenset', id);
      return Object.assign(st, { aufgaben: sa.map(x => x.aufgabe), genutzt: e3 ? null : count });
    },
    async speichereAufgabenset({ titel, jahrgang, bereich }) {
      if (!online) {
        const s = { id: 'set-' + Date.now().toString(36), titel, jahrgang, bereich, aufgaben: [] };
        mem.aufgabensets = (mem.aufgabensets || []).concat([s]); lsSave(); return s.id;
      }
      const { data, error } = await sb.from('aufgabenset').insert({ titel, jahrgang, bereich }).select('id').single();
      if (error) throw error; return data.id;
    },
    /** Beispielsets ins Online-Projekt übernehmen (B-62); legt nur Fehlendes an */
    async beispielsetsUebernehmen() {
      if (!online) throw new Error('Im lokalen Modus sind die Beispielsets schon da.');
      const [komp, sets] = await Promise.all([this.kompetenzen(), this.aufgabensets()]);
      const plan = Kurz.beispielPlan(komp.map(k => k.id), (sets || []).map(s => s.titel));
      for (const k of plan.kompetenzen) await this.speichereKompetenz(k);
      let n = 0;
      for (const s of plan.sets) {
        const id = await this.speichereAufgabenset(s);
        for (const a of s.aufgaben) { await this.speichereAufgabe(id, a); n++; }
      }
      return { kompetenzen: plan.kompetenzen.length, sets: plan.sets.length, aufgaben: n };
    },
    /** Set löschen; nicht möglich, solange Sitzungen darauf verweisen */
    async loescheAufgabenset(id) {
      if (!online) {
        if ((mem.sitzungen || []).some(x => x.aufgabenset === id)) throw new Error('Mit diesem Set wurden schon Sitzungen durchgeführt. Es bleibt erhalten, damit Ergebnisse lesbar bleiben.');
        mem.aufgabensets = (mem.aufgabensets || []).filter(x => x.id !== id); lsSave(); return;
      }
      const { error } = await sb.from('aufgabenset').delete().eq('id', id);
      if (error) { if (error.code === '23503') throw new Error('Mit diesem Set wurden schon Sitzungen durchgeführt. Es bleibt erhalten, damit Ergebnisse lesbar bleiben.'); throw error; }
    },
    /** Neue Aufgabe anlegen und ans Ende des Sets hängen */
    async speichereAufgabe(setId, a) {
      const zeile = { kompetenz: a.kompetenz, jahrgang: a.jahrgang, niveau: a.niveau, typ: a.typ, inhalt: a.inhalt, loesung: a.loesung };
      if (!online) {
        const s = (mem.aufgabensets || []).find(x => x.id === setId);
        if (!s) throw new Error('Demo-Sets lassen sich nicht ändern. Bitte ein eigenes Set anlegen.');
        s.aufgaben.push(Object.assign({ id: 'auf-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }, zeile)); lsSave(); return;
      }
      const { data: sess } = await sb.auth.getSession();
      const { data, error } = await sb.from('aufgabe').insert(Object.assign({ eigenentwicklung_bestaetigt_von: sess.session.user.id }, zeile)).select('id').single();
      if (error) throw error;
      const { data: max } = await sb.from('aufgabenset_aufgabe').select('pos').eq('set_id', setId).order('pos', { ascending: false }).limit(1);
      const { error: e2 } = await sb.from('aufgabenset_aufgabe').insert({ set_id: setId, aufgabe: data.id, pos: ((max && max[0] && max[0].pos) || 0) + 1 });
      if (e2) { await sb.from('aufgabe').delete().eq('id', data.id); throw e2; }
    },
    /** Reihenfolge setzen: ids in neuer Reihenfolge; fehlende IDs werden aus dem Set entfernt */
    async ordneAufgaben(setId, ids) {
      if (!online) {
        const s = (mem.aufgabensets || []).find(x => x.id === setId); if (!s) return;
        s.aufgaben = ids.map(id => s.aufgaben.find(a => a.id === id)).filter(Boolean); lsSave(); return;
      }
      const { data: alt, error } = await sb.from('aufgabenset_aufgabe').select('aufgabe').eq('set_id', setId);
      if (error) throw error;
      const weg = alt.map(x => x.aufgabe).filter(a => !ids.includes(a));
      if (weg.length) { const { error: e } = await sb.from('aufgabenset_aufgabe').delete().eq('set_id', setId).in('aufgabe', weg); if (e) throw e; }
      for (const [i, id] of ids.entries()) {
        const { error: e } = await sb.from('aufgabenset_aufgabe').update({ pos: i + 1 }).eq('set_id', setId).eq('aufgabe', id);
        if (e) throw e;
      }
    },

    /* ---------- Export (B-14): freigegebene Förderpläne aller sichtbaren Kinder ---------- */
    async freigegebenePlaene() {
      if (!online) return JSON.parse(JSON.stringify((mem.foerderplaene || []).filter(p => p.freigegeben_am)));
      const { data: pl, error } = await sb.from('foerderplan').select('*').not('freigegeben_am', 'is', null).order('kind');
      if (error) { if (fehlt(error)) return []; throw error; }
      const zi = [];
      for (let i = 0; i < pl.length; i += 200) {
        const { data, error: e2 } = await sb.from('foerderziel').select('*').in('plan', pl.slice(i, i + 200).map(p => p.id));
        if (e2) throw e2; zi.push(...data);
      }
      const mz = (m) => Array.isArray(m) ? { nr: 99, liste: m } : (m || { liste: [] });
      return pl.map(p => Object.assign(p, { ziele: zi.filter(z => z.plan === p.id).map(z => { const m = mz(z.massnahmen);
        return { nr: m.nr, bereich: m.bereich || '', kompetenz: z.kompetenz, ziel: z.ziel, massnahmen: m.liste || [], begruendung: m.begruendung || '', material: z.material || '' }; })
        .sort((a, b) => a.nr - b.nr) }));
    },

    async sitzungBeenden(id) {
      const jetzt = new Date().toISOString();
      if (!online) { (mem.sitzungen || []).forEach(s => { if (s.id === id && !s.beendet_am) s.beendet_am = jetzt; }); lsSave(); return; }
      const { error } = await sb.from('sitzung').update({ beendet_am: jetzt }).eq('id', id).is('beendet_am', null);
      if (error) throw error;
    },

    /* ---------- Schuljahreswechsel und Löschung (B-30, B-31; Migration 0006) ---------- */
    /** Festgelegte Klassen je Kind und Schuljahr; null, wenn Migration 0006 fehlt */
    async klassenzuordnungen() {
      if (!online) return JSON.parse(JSON.stringify(mem.klassen || []));
      try { return await alleZeilen('klassenzuordnung', 'kind,schuljahr,klasse,quelle,gesetzt_am', 'kind'); }
      catch (e) { if (fehlt(e)) return null; throw e; }
    },
    /** Kennungen mit Abgangsdatum: Map Kennung → Datum */
    async abgaenge() {
      if (!online) return new Map(Object.entries(mem.abgang || {}));
      const { data, error } = await sb.from('kind').select('kennung,abgang').not('abgang', 'is', null);
      if (error) { if (fehlt(error)) return new Map(); throw error; }
      return new Map(data.map(r => [r.kennung, r.abgang]));
    },
    _protokolliere(ereignis, objekt) {
      mem.protokoll = [{ zeit: new Date().toISOString(), benutzer: 'lokal', ereignis, objekt }].concat(mem.protokoll || []).slice(0, 200);
    },
    async schuljahreswechsel(von, nach, ausnahmen, ausfuehren) {
      if (online) {
        const { data, error } = await sb.rpc('schuljahreswechsel', { p_von: von, p_nach: nach, p_ausnahmen: ausnahmen || [], p_ausfuehren: !!ausfuehren });
        if (error) { if (error.code === 'PGRST202' || /could not find the function/i.test(error.message || '')) throw new Error('In der Datenbank fehlt Migration 0006.'); throw error; }
        return data;
      }
      const SJ = root.Schuljahr, abg = new Map(Object.entries(mem.abgang || {}));
      const r = SJ.wechsel(SJ.aktuelleKlassen(mem.tests, mem.klassen), new Set(abg.keys()), ausnahmen, von, nach, new Date().toISOString());
      if (ausfuehren) {
        const jetzt = new Date().toISOString();
        mem.abgang = mem.abgang || {}; mem.klassen = mem.klassen || [];
        r.schritte.forEach(s => { if (s.abgang) mem.abgang[s.kind] = s.abgang; else mem.klassen.push({ kind: s.kind, schuljahr: nach, klasse: s.klasse, quelle: 'wechsel', gesetzt_am: jetzt }); });
        this._protokolliere('schuljahreswechsel', `${von} → ${nach}: aufgerückt ${r.aufruecken}, Abgang zum ${r.abgang_datum} ${r.abgang}, Ausnahmen ${r.ausnahmen}, unklar ${r.unklar}`);
        lsSave();
      }
      delete r.schritte; r.ausgefuehrt = !!ausfuehren; return r;
    },
    /** Klasse eines Kindes für ein Schuljahr festlegen (nur Schulleitung, RLS) */
    async setzeKlasse(kind, schuljahr, klasse) {
      klasse = String(klasse).trim().toLowerCase();
      if (!/^[1-4][a-z0-9]{0,4}$/.test(klasse)) throw new Error('Klasse wie 3a angeben.');
      if (!/^\d{4}\/\d{2}$/.test(schuljahr)) throw new Error('Schuljahr wie 2027/28 angeben.');
      if (online) {
        const { error } = await sb.from('klassenzuordnung').upsert({ kind, schuljahr, klasse, quelle: 'manuell', gesetzt_am: new Date().toISOString() });
        if (error) { if (error.code === '23503') throw new Error(`Kennung ${kind} ist nicht bekannt.`); throw error; }
        return;
      }
      if (!root.Schuljahr.aktuelleKlassen(mem.tests, mem.klassen).has(kind)) throw new Error(`Kennung ${kind} ist nicht bekannt.`);
      mem.klassen = (mem.klassen || []).filter(z => !(z.kind === kind && z.schuljahr === schuljahr))
        .concat([{ kind, schuljahr, klasse, quelle: 'manuell', gesetzt_am: new Date().toISOString() }]);
      lsSave();
    },
    /** Abgang setzen (ISO-Datum) oder entfernen (null) */
    async setzeAbgang(kennung, datum) {
      if (online) {
        const { data, error } = await sb.from('kind').update({ abgang: datum || null }).eq('kennung', kennung).select('kennung');
        if (error) throw error;
        if (!data.length) throw new Error(`Kennung ${kennung} ist nicht bekannt.`);
        return;
      }
      if (!root.Schuljahr.aktuelleKlassen(mem.tests, mem.klassen).has(kennung)) throw new Error(`Kennung ${kennung} ist nicht bekannt.`);
      mem.abgang = mem.abgang || {};
      if (datum) mem.abgang[kennung] = datum; else delete mem.abgang[kennung];
      lsSave();
    },
    async loeschenVorschau() {
      if (online) {
        const { data, error } = await sb.rpc('loeschen_vorschau');
        if (error) { if (error.code === 'PGRST202' || /could not find the function/i.test(error.message || '')) return null; throw error; }
        return data;
      }
      const heute = new Date().toISOString(), grenze = root.Schuljahr.loeschGrenze(heute), abg = Object.values(mem.abgang || {});
      const grenzeS = new Date(Date.now() - 30 * 864e5).toISOString();
      let antw; try { antw = JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []; } catch (e) { antw = []; }
      return { grenze, faellig: abg.filter(d => d <= grenze).length, mit_abgang: abg.length, naechster_stichtag: root.Schuljahr.naechsterStichtag(heute),
        leere_sitzungen: (mem.sitzungen || []).filter(s => s.gestartet_am < grenzeS && !antw.some(a => a.sitzung === s.id)).length,
        letzter_lauf: ((mem.protokoll || []).find(p => p.ereignis === 'loeschung') || {}).zeit || null };
    },
    /** Löschlauf: Kinder mit Abgang vor der Frist samt allen Daten, leere Sitzungen nach 30 Tagen. Liefert Zahl der Kinder. */
    async loeschenJetzt() {
      if (online) {
        const { data, error } = await sb.rpc('loeschen_jetzt');
        if (error) throw error;
        return data;
      }
      const g = root.Schuljahr.loeschGrenze(new Date().toISOString());
      const weg = new Set(Object.entries(mem.abgang || {}).filter(([, d]) => d <= g).map(([k]) => k));
      let antw; try { antw = JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []; } catch (e) { antw = []; }
      const grenze = new Date(Date.now() - 30 * 864e5).toISOString();
      const leer = (mem.sitzungen || []).filter(s => s.gestartet_am < grenze && !antw.some(a => a.sitzung === s.id)).map(s => s.id);
      if (weg.size) {
        mem.tests.forEach(t => { t.ergebnisse = t.ergebnisse.filter(e => !weg.has(e.kennung)); });
        ['foerderstufen', 'foerderplaene', 'fallbesprechungen'].forEach(n => { mem[n] = (mem[n] || []).filter(x => !weg.has(x.kind)); });
        mem.klassen = (mem.klassen || []).filter(z => !weg.has(z.kind));
        (mem.sitzungen || []).forEach(s => { s.kinder = s.kinder.filter(k => !weg.has(k)); });
        weg.forEach(k => delete mem.abgang[k]);
        antw = antw.filter(a => !weg.has(a.kind));
        try { localStorage.setItem('dfg-lokal-antworten', JSON.stringify(antw)); } catch (e) { /* voll */ }
      }
      mem.sitzungen = (mem.sitzungen || []).filter(s => !leer.includes(s.id) && s.kinder.length);
      this._protokolliere('loeschung', `gelöscht: Kinder mit Abgang bis ${g} ${weg.size}, leere Sitzungen ${leer.length}`);
      lsSave();
      return weg.size;
    },
    /** B-41, nur lokal: zwei beendete Demo-Sitzungen mit festen, erfundenen Antworten (jedes fünfte Kind schwächer). Liefert Zahl der Antworten. */
    demoKurzaufgaben({ klasse, schuljahr, kinder }) {
      if (online || !kinder.length || (mem.sitzungen || []).some(s => s.demo)) return 0;
      let antw; try { antw = JSON.parse(localStorage.getItem('dfg-lokal-antworten')) || []; } catch (e) { antw = []; }
      const falsch = (a) => {
        const l = a.loesung.wert, i = a.inhalt;
        if (a.typ === 'zahl') return l + 1;
        if (a.typ === 'auswahl') return i.optionen.find(o => o !== l);
        if (a.typ === 'zuordnen') { const ks = Object.keys(l); return Object.fromEntries(ks.map((k, j) => [k, l[ks[(j + 1) % ks.length]]])); }
        if (a.typ === 'legen') return i.bausteine.slice().reverse().join('');
        return null;
      };
      let n = 0;
      Kurz.DEMO_SETS.filter(s => s.jahrgang === 2).forEach((set, si) => {
        const beginn = Date.now() - (14 - 7 * si) * 864e5;
        const s = { id: 'demo-sitzung-' + (si + 1), code: Kurz.neuerCode(), klasse, schuljahr, aufgabenset: set.id, kinder: kinder.slice(), gestartet_von: 'lokal', demo: true,
          gestartet_am: new Date(beginn).toISOString(), gueltig_bis: new Date(beginn + 45 * 6e4).toISOString(), beendet_am: new Date(beginn + 40 * 6e4).toISOString() };
        mem.sitzungen = (mem.sitzungen || []).concat([s]);
        kinder.forEach((k, ki) => set.aufgaben.forEach((a, ai) => {
          const quote = ki % 5 === 0 ? 3 : 8, richtig = (ki * 7 + ai * 3 + si) % 10 < quote;
          const wert = a.typ === 'freitext' ? ['Ich habe erst bis 10 gerechnet.', '15 − 5 = 10, dann noch 3 weg, also 7.', 'Ich habe es gewusst.', 'mit den Fingern'][ki % 4] : (richtig ? a.loesung.wert : falsch(a));
          const zeit = new Date(beginn + (5 + ai * 3) * 6e4).toISOString();
          antw.push({ id: `demo-${si}-${ki}-${ai}`, sitzung: s.id, kind: k, aufgabe: a.id, antwort: { wert }, zeit, eingegangen: zeit, korrekt: Kurz.bewerte(a, { wert }) });
          n++;
        }));
      });
      try { localStorage.setItem('dfg-lokal-antworten', JSON.stringify(antw)); } catch (e) { /* voll */ }
      lsSave();
      return n;
    },
    /** Die letzten 50 Einträge des Protokolls (online: nur Schulleitung, RLS) */
    async protokoll() {
      if (!online) return (mem.protokoll || []).slice(0, 50);
      const { data, error } = await sb.from('protokoll').select('zeit,ereignis,objekt').order('zeit', { ascending: false }).limit(50);
      if (error) { if (fehlt(error)) return []; throw error; }
      return data;
    },

    /* ---------- Sicherung (B-32): alle sichtbaren Daten, ohne E-Mail-Adressen ---------- */
    async sicherungsDaten() {
      const erstellt = new Date().toISOString();
      if (!online) return { erstellt, quelle: 'lokal', tabellen: { lokal: [JSON.parse(JSON.stringify(mem))] } };
      // Tabelle → Sortierspalte; profile (E-Mail-Adressen) und protokoll bleiben draußen
      const T = [['test', 'id'], ['ergebnis', 'id'], ['spiegel_notiz', 'id'], ['zuordnung', 'id'], ['schuljahr', 'id'], ['messzeitpunkt', 'id'],
        ['kind', 'kennung'], ['skala_bereich', 'verfahren'], ['regelversion', 'id'], ['kompetenz', 'id'], ['massnahme', 'id'],
        ['foerderstufe', 'id'], ['foerderplan', 'id'], ['foerderziel', 'id'], ['foerderziel_befund', 'ziel'], ['fallbesprechung', 'id'],
        ['aufgabe', 'id'], ['aufgabenset', 'id'], ['aufgabenset_aufgabe', 'set_id'], ['sitzung', 'id'], ['antwort', 'id'], ['klassenzuordnung', 'kind']];
      const tabellen = {}, fehlen = [];
      for (const [n, o] of T) {
        try { tabellen[n] = await alleZeilen(n, '*', o); }
        catch (e) { if (fehlt(e)) fehlen.push(n); else throw new Error(`Tabelle ${n}: ${e.message}`); }
      }
      return { erstellt, quelle: 'online', tabellen, fehlen };
    },

    /* ---------- lokal: Sicherung ---------- */
    exportJson() { return JSON.stringify(mem, null, 1); },
    importJson(text) {
      const d = JSON.parse(text);
      if (!d || !Array.isArray(d.tests)) throw new Error('Keine gültige Sicherungsdatei.');
      mem = d; lsSave();
    },
    alleLokalLoeschen() { mem = { tests: [], nextId: 1, notizen: [] }; lsSave(); }
  };

  root.Store = Store;
})(window);
