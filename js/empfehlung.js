/* Individuelle Förderempfehlung je Kind (B-49).
   Regelbasiert, ohne KI: Förderstufe je Bereich nach projekt/docs/13 und config/foerderstufen.json,
   schwache Teilbereiche aus dem letzten Test, Förderrichtung je Teilbereich, jede Empfehlung mit Befund.
   Vorschlag für die Lehrkraft, keine Diagnose. */
(function (root) {
  'use strict';

  const R = () => root.Regeln;
  const BEREICHE = { lesen: 'Lesen', rs: 'Rechtschreibung', mathe: 'Mathematik' };
  const STRATEGIEN = ['A', 'O', 'M', 'O+M', 'WÜ'];
  const MAX_EMPFEHLUNGEN = 3;          // wie config/kriterien.json foerderplan.max_ziele
  const T_SCHWACH = 40;                // Teilbereich unter T 40 wie in der Förderliste

  // Schwellen „deutlich auffällig“ (config/foerderstufen.json, Vorschlag; Beschluss Fachkonferenz offen, B-46)
  const DEUTLICH = {
    SLS: (e) => e.rw != null && Number(e.rw) < 80,
    STOLLE: (e) => e.pr != null && Number(e.pr) <= 10,
    HSP: (e, tw) => STRATEGIEN.includes(e.skala) && tw != null && tw < 35,
    LRP: (e) => e.pr != null && Number(e.pr) < 5
  };
  const DEUTLICH_TEXT = { SLS: 'LQ unter 80', STOLLE: 'PR ≤ 10', HSP: 'Strategie unter T 35', LRP: 'PR unter 5' };

  // Rahmen je Stufe (config/foerderstufen.json)
  const STUFEN = {
    0: { name: 'Regelunterricht', gruppe: 'Klasse', haeufigkeit: '–', ueberpruefung: 'nächster regulärer Test' },
    1: { name: 'Differenzierung im Klassenunterricht', gruppe: 'Klasse', haeufigkeit: 'im Unterricht', ueberpruefung: 'nach 8 Wochen' },
    2: { name: 'Zusätzliche Förderung in der Kleingruppe', gruppe: '3–5 Kinder', haeufigkeit: '2–3 × pro Woche, 20–30 Min.', ueberpruefung: 'Kurzaufgaben alle 2–3 Wochen, Förderplan nach 6 Wochen überprüfen' },
    3: { name: 'Intensive Förderung und Fallbesprechung', gruppe: '1–2 Kinder', haeufigkeit: '3–5 × pro Woche', ueberpruefung: 'wöchentlich' }
  };

  // Förderrichtungen je Teilbereich (projekt/docs/13 Abschnitt 5; Fachkonferenz prüft und ergänzt Material, A-18)
  const RICHTUNG = {
    'HSP A': { titel: 'Lautgetreues Schreiben', text: 'Wörter langsam mitsprechen und in Laute zerlegen, Silben schwingen, jedem Laut einen Buchstaben zuordnen; mit kurzen lautgetreuen Wörtern beginnen.' },
    'HSP O': { titel: 'Rechtschreibbesonderheiten merken', text: 'Häufige Merkwörter in kleinen Mengen üben (abschreiben, abdecken, aufschreiben, vergleichen); Regeln zu langen und kurzen Vokalen (Dehnung, Schärfung) an Wortbeispielen erarbeiten.' },
    'HSP M': { titel: 'Wortbausteine nutzen', text: 'Wortfamilien sammeln, Wortstamm markieren, Schreibung ableiten (Bäume – Baum) und durch Verlängern prüfen (Hund – Hunde).' },
    'HSP O+M': { titel: 'Merken und Ableiten verbinden', text: 'Merkwörter und Ableitungsstrategien im Wechsel üben; beim Schreiben bewusst prüfen: Ist das ein Merkwort oder kann ich ableiten?' },
    'HSP WÜ': { titel: 'Wortübergreifende Regeln', text: 'Großschreibung von Nomen und Satzanfängen sowie Satzgrenzen an eigenen kurzen Texten üben; Kontrollblick nach dem Schreiben mit Checkliste.' },
    'HSP GT': { titel: 'Grundlagen des Schreibens', text: 'Täglich kurze Schreibanlässe mit sofortiger Rückmeldung; zuerst lautgetreue Wörter sicher schreiben, dann einzelne Rechtschreibmuster ergänzen.' },
    'HSP GP': { titel: 'Grundlagen des Schreibens', text: 'Täglich kurze Schreibanlässe mit sofortiger Rückmeldung; zuerst lautgetreue Wörter sicher schreiben, dann einzelne Rechtschreibmuster ergänzen.' },
    'SLS LQ': { titel: 'Leseflüssigkeit', text: 'Mehrmaliges lautes Lesen derselben kurzen Texte (z. B. Lautlese-Tandem), Silbenlesen, häufige Wörter schnell erkennen; Lesezeit regelmäßig messen und dem Kind den Fortschritt zeigen.' },
    'STOLLE LES': { titel: 'Wörter im Satz sicher erlesen', text: 'Kurze Sätze genau lesen und Sinn prüfen, Silbenlesen, häufige Wörter automatisieren; Wechsel von genauem und zügigem Lesen.' },
    'LRP ZV': { titel: 'Zahlvorstellung', text: 'Zahlen strukturiert darstellen (Zehnerfeld, Hunderterfeld, Stellenwerttafel), Zahlen zerlegen und am Zahlenstrahl einordnen, Stellenwerte bündeln und entbündeln.' },
    'LRP OV': { titel: 'Rechenoperationen verstehen', text: 'Zu Aufgaben Handlungen legen, Bilder zeichnen und Rechengeschichten erzählen; zwischen Handlung, Bild und Zahl wechseln; Ablösung vom zählenden Rechnen.' },
    'LRP AD': { titel: 'Strategien für Plusaufgaben', text: 'Zerlegen und Ergänzen bis zum Zehner, Nachbaraufgaben und Analogien (3 + 4, 13 + 4) nutzen; Ablösung vom Abzählen.' },
    'LRP SU': { titel: 'Strategien für Minusaufgaben', text: 'Schrittweise rechnen über den Zehner, Ergänzen als Umkehrung, Analogien nutzen; Aufgaben am Rechenrahmen oder Zahlenstrahl zeigen lassen.' },
    'LRP MU': { titel: 'Malaufgaben', text: 'Kernaufgaben (·1, ·2, ·5, ·10) sichern und andere daraus ableiten; Malaufgaben als Punktefelder legen und zerlegen.' },
    'LRP DI': { titel: 'Geteiltaufgaben', text: 'Verteilen und Aufteilen handelnd erarbeiten, Umkehraufgaben zum Einmaleins nutzen.' }
  };
  // Förderziel (kriteriumsorientiert, beobachtbar) und Maßnahmen je Förderrichtung für den Förderplan (B-25).
  // Vorschlag der Projektleitung; Fachkonferenz prüft (B-46) und ersetzt sie durch den Maßnahmenkatalog (B-24).
  const ZIEL = {
    'HSP A': { ziel: 'Das Kind verschriftet lautgetreue Wörter vollständig: Jeder hörbare Laut ist durch einen passenden Buchstaben dargestellt.',
      massnahmen: ['Wörter in Silben schwingen und mitsprechen, Laute einzeln abhören', 'Lautkette mit Buchstabenkarten legen, dann aufschreiben', 'Kurze lautgetreue Wörter diktieren und gemeinsam Laut für Laut kontrollieren'] },
    'HSP O': { ziel: 'Das Kind schreibt geübte Merkwörter und Wörter mit Dehnung oder Schärfung richtig.',
      massnahmen: ['Wöchentlich 5–8 Merkwörter mit Abschreibtechnik üben (lesen, abdecken, schreiben, vergleichen)', 'Kurze und lange Vokale an Wortpaaren unterscheiden und markieren', 'Lernwörterkartei führen und täglich kurz üben'] },
    'HSP M': { ziel: 'Das Kind leitet die Schreibung über den Wortstamm und durch Verlängern ab.',
      massnahmen: ['Wortfamilien sammeln, Wortstamm farbig markieren', 'Verlängern und Ableiten (Hund – Hunde, Bäume – Baum) als Prüfschritt üben', 'Beim Schreiben eigener Texte die Ableitungsprobe einfordern'] },
    'HSP O+M': { ziel: 'Das Kind entscheidet beim Schreiben, ob ein Wort gemerkt oder abgeleitet wird, und wendet die passende Strategie an.',
      massnahmen: ['Wörter sortieren: Merkwort oder ableitbar', 'Merkwörter mit Abschreibtechnik, ableitbare Wörter mit Verlängerungsprobe üben', 'Kontrollschritt nach dem Schreiben mit kurzer Checkliste'] },
    'HSP WÜ': { ziel: 'Das Kind schreibt Nomen und Satzanfänge groß und setzt Satzschlusszeichen.',
      massnahmen: ['Nomen mit der Artikelprobe erkennen und markieren', 'Eigene kurze Texte mit Checkliste (Großschreibung, Satzende) überarbeiten', 'Sätze aus Satzstreifen legen und Satzgrenzen markieren'] },
    'HSP GT': { ziel: 'Das Kind schreibt kurze lautgetreue und häufige Wörter sicher und kontrolliert sie selbst.',
      massnahmen: ['Täglich kurzer Schreibanlass (2–3 Sätze) mit sofortiger Rückmeldung', 'Häufige Wörter der Klasse in kleinen Portionen üben', 'Eigene Wörter mit Silbenbögen kontrollieren'] },
    'SLS LQ': { ziel: 'Das Kind liest kurze altersgemäße Texte flüssiger; die Lesezeit für einen geübten Text sinkt messbar.',
      massnahmen: ['Lautlese-Tandem 3 × pro Woche 15 Minuten, denselben Text mehrmals lesen', 'Silbenlesen mit Silbenbögen, häufige Wörter als Blitzlesekarten', 'Lesezeit eines kurzen Textes alle 2 Wochen messen und dem Kind zeigen'] },
    'STOLLE LES': { ziel: 'Das Kind erliest Wörter in kurzen Sätzen genau und prüft, ob der Satz Sinn ergibt.',
      massnahmen: ['Satz lesen und passendes Bild zuordnen oder eine Ja/Nein-Frage beantworten', 'Silbenweise erlesen, danach zügig noch einmal lesen', 'Häufige Wörter automatisieren (Blitzlesen)'] },
    'LRP ZV': { ziel: 'Das Kind stellt Zahlen strukturiert dar, zerlegt sie und ordnet sie am Zahlenstrahl ein.',
      massnahmen: ['Zahlen im Zehner- oder Hunderterfeld legen und Anzahlen ohne Zählen bestimmen', 'Zahlzerlegungen systematisch notieren (Zerlegungshaus)', 'Zahlen am leeren Zahlenstrahl einordnen und Nachbarzahlen nennen'] },
    'LRP OV': { ziel: 'Das Kind übersetzt Rechenaufgaben in Handlungen und Bilder und umgekehrt.',
      massnahmen: ['Zu Aufgaben Material legen und Rechengeschichten erzählen', 'Bild, Handlung und Aufgabe einander zuordnen', 'Mengen in Fünfer- und Zehnerstrukturen sehen statt zählen'] },
    'LRP AD': { ziel: 'Das Kind löst Plusaufgaben mit Strategien (Zerlegen, Nachbaraufgaben) statt durch Abzählen.',
      massnahmen: ['Ergänzen bis zum Zehner am Rechenrahmen zeigen', 'Nachbar- und Analogieaufgaben bilden (3 + 4, 13 + 4)', 'Rechenwege mündlich erklären lassen'] },
    'LRP SU': { ziel: 'Das Kind löst Minusaufgaben mit Strategien (schrittweise über den Zehner, Ergänzen).',
      massnahmen: ['Schrittweise über den Zehner am Zahlenstrahl rechnen', 'Ergänzen als Umkehrung nutzen', 'Analogieaufgaben bilden und vergleichen'] },
    'LRP MU': { ziel: 'Das Kind beherrscht die Kernaufgaben des Einmaleins und leitet andere Aufgaben daraus ab.',
      massnahmen: ['Kernaufgaben (·1, ·2, ·5, ·10) automatisieren', 'Andere Aufgaben aus Kernaufgaben ableiten (Punktefeld zerlegen)', 'Malaufgaben als Punktefelder legen und beschreiben'] },
    'LRP DI': { ziel: 'Das Kind löst Geteiltaufgaben mithilfe der Umkehraufgabe.',
      massnahmen: ['Verteilen und Aufteilen mit Material handelnd durchführen', 'Zu jeder Geteiltaufgabe die Malaufgabe nennen', 'Aufgabenfamilien (3 · 4, 4 · 3, 12 : 3, 12 : 4) bilden'] }
  };
  ZIEL['HSP GP'] = ZIEL['HSP GT'];
  ZIEL['ALLG lesen'] = ZIEL['SLS LQ']; ZIEL['ALLG rs'] = ZIEL['HSP GT']; ZIEL['ALLG mathe'] = ZIEL['LRP OV'];

  const ALLGEMEIN = {
    lesen: { titel: 'Leseflüssigkeit', text: RICHTUNG['SLS LQ'].text },
    rs: RICHTUNG['HSP GT'],
    mathe: RICHTUNG['LRP OV']
  };

  const HINWEIS = 'Vorschlag aus festen Regeln, keine Diagnose. Die Lehrkraft prüft ihn, ergänzt eigene Beobachtungen und entscheidet. ' +
    'Die Empfehlung ersetzt keine weitergehende fachliche Abklärung und ist keine Grundlage für schulrechtliche Entscheidungen.';

  const datumDe = (d) => d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : 'ohne Datum';
  const fmt = (v) => v == null ? '–' : String(Math.round(v * 10) / 10).replace('.', ',');

  /** Risikobefund an einem Test (gleiche Logik wie Jahrgangsspiegel). */
  function risiko(t, es, h) {
    const b = h.bereichVon(t), haupt = es.find(e => e.skala === h.hauptskala(t));
    if (b === 'lesen') {
      if (t.verfahren === 'SLS') return haupt && R().trifft('SLS-LQ', haupt.rw);
      if (t.verfahren === 'STOLLE') return haupt && R().trifft('STOLLE-PR', haupt.pr);
      return haupt && R().trifft('SONST-T', h.tWert(haupt));
    }
    if (b === 'rs') {
      const str = es.filter(e => STRATEGIEN.includes(e.skala) && h.tWert(e) != null);
      return str.length ? str.some(e => R().trifft('HSP-STR', h.tWert(e))) : !!(haupt && R().trifft('SONST-T', h.tWert(haupt)));
    }
    if (b === 'mathe') return !!haupt && (haupt.pr != null ? R().trifft('LRP-PR', haupt.pr) : R().trifft('MATHE-T', h.tWert(haupt)));
    return false;
  }

  function befundText(t, e, h) {
    const teile = [];
    const tw = h.tWert(e);
    if (t.verfahren === 'SLS' && e.skala === 'LQ' && e.rw != null) teile.push('LQ ' + fmt(e.rw));
    if (e.pr != null) teile.push('PR ' + fmt(e.pr));
    if (tw != null) teile.push('T ' + fmt(tw));
    return `${t.verfahren} ${datumDe(t.testdatum)}: ${e.skala_name || e.skala} ${teile.join(', ')}`;
  }

  /**
   * @param kennung  Kennung des Kindes
   * @param tests    alle sichtbaren Tests
   * @param h        Hilfsfunktionen { tWert, hauptskala, bereichVon }
   */
  function erstelle(kennung, tests, h) {
    const eigene = tests.map(t => ({ t, es: t.ergebnisse.filter(e => e.kennung === kennung && (e.tw != null || e.pr != null || e.rw != null)) }))
      .filter(x => x.es.length && h.bereichVon(x.t))
      .sort((a, b) => String(a.t.testdatum || '').localeCompare(String(b.t.testdatum || '')));
    const letzte = eigene[eigene.length - 1];
    const bereiche = Object.keys(BEREICHE).map(bk => {
      const reihe = eigene.filter(x => h.bereichVon(x.t) === bk);
      if (!reihe.length) return { key: bk, bereich: BEREICHE[bk], getestet: false };
      const akt = reihe[reihe.length - 1], vor = reihe.length > 1 ? reihe[reihe.length - 2] : null;
      const rAkt = risiko(akt.t, akt.es, h), rVor = vor ? risiko(vor.t, vor.es, h) : false;
      const deutl = DEUTLICH[akt.t.verfahren] ? akt.es.filter(e => DEUTLICH[akt.t.verfahren](e, h.tWert(e))) : [];
      const gruende = [];
      let stufe = 0;
      if (rAkt) { stufe = 1; gruende.push(`Risikobefund im letzten Test (${akt.t.verfahren} ${datumDe(akt.t.testdatum)}).`); }
      if (rAkt && rVor) { stufe = 2; gruende.push(`Auch im vorherigen Test (${vor.t.verfahren} ${datumDe(vor.t.testdatum)}) im Risikobereich.`); }
      if (deutl.length) { stufe = 2; gruende.push(`Deutlich auffälliger Wert (${DEUTLICH_TEXT[akt.t.verfahren]}).`); }
      // schwache Teilbereiche im letzten Test, schwächster zuerst
      const schwach = akt.es.map(e => ({ e, tw: h.tWert(e) })).filter(x => x.tw != null && x.tw < T_SCHWACH).sort((a, b) => a.tw - b.tw);
      const ref = (t, e) => ({ ergebnis_id: e.id ?? null, test_id: t.id ?? null, skala: e.skala, text: befundText(t, e, h) });
      const befundeZu = (e) => {   // letzter Test, dazu derselbe Teilbereich im vorherigen Test, wenn auch dort unter T 40
        const l = [ref(akt.t, e)];
        if (vor && vor.t.verfahren === akt.t.verfahren) {
          const ev = vor.es.find(x => x.skala === e.skala); const tv = ev ? h.tWert(ev) : null;
          if (ev && tv != null && tv < T_SCHWACH) l.push(ref(vor.t, ev));
        }
        return l;
      };
      const kandidaten = [], gesehen = new Set();
      for (const { e } of schwach) {
        const key = `${akt.t.verfahren} ${e.skala}`, r = RICHTUNG[key] || null;
        if (!r || gesehen.has(r.titel)) continue;
        gesehen.add(r.titel);
        kandidaten.push(Object.assign({ key, bereich: bk, titel: r.titel, text: r.text, befund: befundText(akt.t, e, h), befunde: befundeZu(e) }, ZIEL[key]));
      }
      if (!kandidaten.length && stufe > 0) {
        const haupt = akt.es.find(e => e.skala === h.hauptskala(akt.t)) || akt.es[0];
        kandidaten.push(Object.assign({ key: 'ALLG ' + bk, bereich: bk }, ALLGEMEIN[bk], { befund: befundText(akt.t, haupt, h), befunde: befundeZu(haupt) }, ZIEL['ALLG ' + bk]));
      }
      const empf = kandidaten.slice(0, MAX_EMPFEHLUNGEN);
      if (stufe === 0 && !empf.length) gruende.push(`Im letzten Test (${akt.t.verfahren} ${datumDe(akt.t.testdatum)}) kein Risikobefund und kein Teilbereich unter T ${T_SCHWACH}.`);
      if (stufe === 0 && empf.length) gruende.push('Kein Risikobefund, aber einzelne Teilbereiche unter T 40: im Unterricht beobachten und gezielt üben.');
      return {
        basis: { test_id: akt.t.id, datum: akt.t.testdatum, test: akt.t.testversion || akt.t.verfahren,
          ergebnisse: akt.es.filter(e => { const tw = h.tWert(e); return tw != null && tw < T_SCHWACH; }).map(e => ({ id: e.id ?? null, skala: e.skala, befund: befundText(akt.t, e, h) })) },
        key: bk, bereich: BEREICHE[bk], getestet: true, stufe, stufeName: STUFEN[stufe].name, rahmen: STUFEN[stufe], gruende, empfehlungen: empf, kandidaten,
        verlauf: reihe.map(x => { const hs = x.es.find(e => e.skala === h.hauptskala(x.t)) || x.es[0];
          return { datum: x.t.testdatum, test: x.t.testversion || x.t.verfahren, klasse: x.t.klasse, schuljahr: x.t.schuljahr, wert: befundText(x.t, hs, h), risiko: risiko(x.t, x.es, h) }; })
      };
    });
    return {
      kennung, klasse: letzte ? letzte.t.klasse : null, schuljahr: letzte ? letzte.t.schuljahr : null,
      stand: letzte ? letzte.t.testdatum : null, regelversion: R().label(), bereiche, hinweis: HINWEIS,
      stufe3Hinweis: 'Stufe 3 (intensive Förderung, Fallbesprechung) schlägt das System nicht selbst vor: Sie setzt eine Förderplanüberprüfung ohne ausreichenden Fortschritt voraus und wird im Team entschieden. Nach einer dokumentierten Fallbesprechung im Kinderprofil kann die Lehrkraft Stufe 3 bestätigen.'
    };
  }

  /**
   * Anzahl Kinder je Förderstufe und Bereich (B-44).
   * Gilt die bestätigte Stufe, wenn sie sich auf den aktuellen Test des Bereichs bezieht (Befund-Bezug in der Begründung),
   * sonst der Vorschlag. Stufe 3 gibt es nur bestätigt (nach Fallbesprechung).
   * @param kennungen  Kinder
   * @param testsVon   Funktion Kennung -> Tests des Kindes (bis zum Stichtag)
   * @param stufen     alle sichtbaren Einträge aus foerderstufe (oder [])
   * @returns { lesen: { stufen: [n0..n3], bestaetigt: [..], getestet }, rs: …, mathe: … }
   */
  function zaehle(kennungen, testsVon, h, stufen) {
    const out = {};
    Object.keys(BEREICHE).forEach(bk => { out[bk] = { bereich: BEREICHE[bk], stufen: [0, 0, 0, 0], bestaetigt: [0, 0, 0, 0], getestet: 0 }; });
    const proKind = new Map();
    (stufen || []).forEach(s => { if (s.bestaetigt == null) return; if (!proKind.has(s.kind)) proKind.set(s.kind, []); proKind.get(s.kind).push(s); });
    for (const k of kennungen) {
      const E = erstelle(k, testsVon(k), h);
      const eig = (proKind.get(k) || []).sort((a, b) => String(b.bestaetigt_am || '').localeCompare(String(a.bestaetigt_am || '')));
      for (const b of E.bereiche) {
        if (!b.getestet) continue;
        const o = out[b.key]; o.getestet++;
        const best = eig.find(s => s.bereich === b.bereich && (s.begruendung || []).some(x => x.test_id != null && String(x.test_id) === String(b.basis.test_id)));
        const st = best ? best.bestaetigt : b.stufe;
        o.stufen[st]++; if (best) o.bestaetigt[st]++;
      }
    }
    return out;
  }

  const Empfehlung = { erstelle, zaehle, RICHTUNG, ZIEL, HINWEIS, befundText };
  root.Empfehlung = Empfehlung;
  if (typeof module !== 'undefined') module.exports = Empfehlung;
})(typeof window !== 'undefined' ? window : globalThis);
