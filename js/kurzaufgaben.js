/* Kurzaufgaben (B-16, B-18): gemeinsame Regeln für Lehrkraft-App und Kinderseite.
   Online bewertet die Datenbank (Funktion antworten_senden); Lösungen erreichen das iPad nicht.
   Im lokalen Modus (ohne Supabase) bewertet diese Datei, damit sich der Ablauf an einem Gerät vorführen lässt.
   Die Demo-Aufgaben unten sind eigene, einfache Beispiele der Projektleitung, nicht fachlich geprüft und
   ausdrücklich nicht aus geschützten Testverfahren. Die echten Sets legt die Fachkonferenz an (B-19). */
(function (root) {
  'use strict';
  const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // ohne I, O, 0, 1
  const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
  const NACHSENDEN_STUNDEN = 24;                          // A-32

  const A = (id, kompetenz, typ, frage, extra, wert) => ({ id, kompetenz, typ, inhalt: Object.assign({ frage, vorlesen: true }, extra), loesung: wert === undefined ? null : { wert } });
  const DEMO_SETS = [
    { id: 'demo-m2', titel: 'Demo Mathematik Klasse 2', jahrgang: 2, bereich: 'Mathematik', demo: true, aufgaben: [
      A('demo-m2-1', 'M-ZO-01', 'zahl', '7 + 5 = ?', {}, 12),
      A('demo-m2-2', 'M-ZO-01', 'zahl', '15 − 8 = ?', {}, 7),
      A('demo-m2-3', 'M-ZO-01', 'auswahl', 'Welche Zahl ist größer?', { optionen: ['47', '74'] }, '74'),
      A('demo-m2-4', 'M-ZO-01', 'auswahl', 'Wie viele Zehner hat die Zahl 36?', { optionen: ['3', '6', '36'] }, '3'),
      A('demo-m2-6', 'M-ZO-01', 'zuordnen', 'Welches Ergebnis gehört zu welcher Aufgabe?', { links: ['3 + 4', '2 + 6', '5 + 4'], rechts: ['8', '9', '7'] }, { '3 + 4': '7', '2 + 6': '8', '5 + 4': '9' }),
      A('demo-m2-5', 'M-ZO-01', 'freitext', 'Wie hast du 15 − 8 gerechnet? Schreibe es auf.', {}) ] },
    { id: 'demo-l2', titel: 'Demo Lesen Klasse 2', jahrgang: 2, bereich: 'Lesen', demo: true, aufgaben: [
      A('demo-l2-1', 'D-LES-01', 'auswahl', 'Der Hund … laut.', { optionen: ['bellt', 'fliegt', 'schwimmt'] }, 'bellt'),
      A('demo-l2-2', 'D-LES-01', 'auswahl', 'Welches Wort reimt sich auf „Haus“?', { optionen: ['Maus', 'Hund', 'Baum'] }, 'Maus'),
      A('demo-l2-3', 'D-LES-01', 'auswahl', 'Lies: „Tim hat einen roten Ball.“ Welche Farbe hat der Ball?', { optionen: ['blau', 'rot', 'grün'] }, 'rot'),
      A('demo-l2-4', 'D-LES-01', 'legen', 'Lege das Wort Sonne.', { bausteine: ['Son', 'ne'] }, 'Sonne') ] },
    /* Beispiele zum Vorführen (B-57): eigene, kriteriumsorientierte Aufgaben je Kompetenz, mindestens 4,
       damit die Auswertung eine Stufe zeigt. Vorschlag für die Fachkonferenz, nicht fachlich abgenommen. */
    { id: 'demo-r2', titel: 'Beispiel Rechtschreibung Klasse 2 (Vorschlag)', jahrgang: 2, bereich: 'Rechtschreibung', demo: true, aufgaben: [
      A('demo-r2-1', 'D-RS-01', 'legen', 'Lege das Wort Rose.', { bausteine: ['Ro', 'se'] }, 'Rose'),
      A('demo-r2-2', 'D-RS-01', 'legen', 'Lege das Wort Tomate.', { bausteine: ['To', 'ma', 'te'] }, 'Tomate'),
      A('demo-r2-3', 'D-RS-01', 'auswahl', 'Welches Wort ist richtig geschrieben?', { optionen: ['Lanpe', 'Lampe', 'Lambe'] }, 'Lampe'),
      A('demo-r2-4', 'D-RS-01', 'auswahl', 'Welches Wort ist richtig geschrieben?', { optionen: ['Sofa', 'Sofer', 'Sowa'] }, 'Sofa'),
      A('demo-r2-5', 'D-RS-02', 'auswahl', 'Der Hun… Verlängere: die Hunde. Welcher Buchstabe fehlt?', { optionen: ['d', 't'] }, 'd'),
      A('demo-r2-6', 'D-RS-02', 'auswahl', 'Der Kor… Verlängere: die Körbe. Welcher Buchstabe fehlt?', { optionen: ['b', 'p'] }, 'b'),
      A('demo-r2-7', 'D-RS-02', 'auswahl', 'Der Ber… Verlängere: die Berge. Welcher Buchstabe fehlt?', { optionen: ['g', 'k'] }, 'g'),
      A('demo-r2-8', 'D-RS-02', 'auswahl', 'Das Zel… Verlängere: die Zelte. Welcher Buchstabe fehlt?', { optionen: ['d', 't'] }, 't') ] },
    { id: 'demo-s3', titel: 'Beispiel Sprachgebrauch Klasse 3 (Vorschlag)', jahrgang: 3, bereich: 'Sprachgebrauch', demo: true, aufgaben: [
      A('demo-s3-1', 'D-SG-01', 'auswahl', 'Welches Wort ist ein Nomen?', { optionen: ['laufen', 'Garten', 'schnell'] }, 'Garten'),
      A('demo-s3-2', 'D-SG-01', 'auswahl', 'Welches Wort ist ein Verb?', { optionen: ['Ball', 'rund', 'spielen'] }, 'spielen'),
      A('demo-s3-3', 'D-SG-01', 'auswahl', 'Welches Wort ist ein Adjektiv?', { optionen: ['leise', 'Tisch', 'singen'] }, 'leise'),
      A('demo-s3-4', 'D-SG-01', 'zuordnen', 'Welche Wortart ist das?', { links: ['Hund', 'springen', 'groß'], rechts: ['Adjektiv', 'Nomen', 'Verb'] }, { 'Hund': 'Nomen', 'springen': 'Verb', 'groß': 'Adjektiv' }),
      A('demo-s3-5', 'D-SG-02', 'auswahl', 'Welches Zeichen gehört ans Ende? „Wie spät ist es“', { optionen: ['.', '?', '!'] }, '?'),
      A('demo-s3-6', 'D-SG-02', 'auswahl', 'Welches Zeichen gehört ans Ende? „Ich gehe heute schwimmen“', { optionen: ['.', '?', '!'] }, '.'),
      A('demo-s3-7', 'D-SG-02', 'auswahl', 'Welches Zeichen gehört ans Ende? „Pass auf, ein Auto“', { optionen: ['.', '?', '!'] }, '!'),
      A('demo-s3-8', 'D-SG-02', 'auswahl', 'Welches Zeichen gehört ans Ende? „Hast du meinen Stift gesehen“', { optionen: ['.', '?', '!'] }, '?') ] }
  ];

  /** Namen der Demo-Kompetenzen; online kommen sie aus der Tabelle kompetenz (B-15) */
  const DEMO_KOMPETENZ = {
    'D-LES-01': { bereich: 'Lesen', name: 'Wörter und Sätze lesen (Demo)' },
    'D-RS-01': { bereich: 'Rechtschreibung', name: 'Lautgetreu schreiben (Demo)' },
    'D-RS-02': { bereich: 'Rechtschreibung', name: 'Wortende durch Verlängern klären: b/p, d/t, g/k (Vorschlag)' },
    'D-SG-01': { bereich: 'Sprachgebrauch', name: 'Wortarten erkennen (Demo)' },
    'D-SG-02': { bereich: 'Sprachgebrauch', name: 'Satzschlusszeichen setzen (Vorschlag)' },
    'M-ZO-01': { bereich: 'Mathematik', name: 'Zahlen bis 100 (Demo)' } };
  /* Beispielsets online übernehmen (B-62). Eigene IDs ab 91, damit die Nummern 01 ff. der Fachkonferenz frei bleiben. */
  const BEISPIEL_ID = { 'D-LES-01': 'D-LES-91', 'D-RS-01': 'D-RS-91', 'D-RS-02': 'D-RS-92', 'D-SG-01': 'D-SPR-91', 'D-SG-02': 'D-SPR-92', 'M-ZO-01': 'M-ZO-91' };
  const BEISPIEL_QUELLE = 'Beispiel der Projektleitung zum Erproben (projekt/docs/29), von der Fachkonferenz nicht geprüft';
  const beispielTitel = (t) => 'Beispiel ' + t.replace(/^(Demo|Beispiel) /, '').replace(/ \(Vorschlag\)$/, '');
  /** Was fehlt online? Ergebnis: Kompetenzen und Sets (mit Aufgaben) zum Anlegen; vorhandene werden übersprungen */
  function beispielPlan(vorhandeneKompetenzen, vorhandeneTitel) {
    const hatK = new Set(vorhandeneKompetenzen), hatT = new Set(vorhandeneTitel);
    const sets = DEMO_SETS.map(s => ({ titel: beispielTitel(s.titel), jahrgang: s.jahrgang, bereich: s.bereich,
      aufgaben: s.aufgaben.map(a => ({ kompetenz: BEISPIEL_ID[a.kompetenz], jahrgang: s.jahrgang, niveau: 1, typ: a.typ,
        inhalt: JSON.parse(JSON.stringify(a.inhalt)), loesung: a.loesung ? JSON.parse(JSON.stringify(a.loesung)) : null })) }))
      .filter(s => !hatT.has(s.titel));
    const ids = [...new Set(sets.flatMap(s => s.aufgaben.map(a => a.kompetenz)))].filter(id => !hatK.has(id));
    const kompetenzen = ids.map(id => {
      const alt = Object.keys(BEISPIEL_ID).find(x => BEISPIEL_ID[x] === id), d = DEMO_KOMPETENZ[alt];
      const beschreibung = d.name.replace(/ \((Demo|Vorschlag)\)$/, '') + ' (Beispiel)';
      return { id, bereich: d.bereich, jahrgang_bis_ende: 4, beschreibung, foerderziel_vorlage: d.name.replace(/ \((Demo|Vorschlag)\)$/, '') + ' sicher anwenden.', quelle: BEISPIEL_QUELLE };
    });
    return { kompetenzen, sets };
  }
  const TYPEN = { auswahl: 'Auswahl', zahl: 'Zahl eingeben', zuordnen: 'Zuordnen', legen: 'Wort legen', freitext: 'Freitext (Lehrkraft bewertet)' };
  /** Namen geschützter Verfahren: Hinweis, wenn eine Aufgabe sie nennt (R-05, keine Übernahme aus Testheften) */
  const GESCHUETZT = /\b(HSP|SLS|STOLLE|LRP|ELFE|DEMAT|HRT|Hamburger Schreib|Salzburger Lese|Stolperw)/i;

  /** Prüft eine Aufgabe vor dem Speichern; Ergebnis: Liste von Fehlertexten (leer = gültig) */
  function pruefeAufgabe(a) {
    const f = [], i = a.inhalt || {}, l = a.loesung && a.loesung.wert;
    if (!a.kompetenz) f.push('Kompetenz fehlt.');
    if (!TYPEN[a.typ]) f.push('Aufgabentyp unbekannt.');
    if (!(a.niveau >= 1 && a.niveau <= 3)) f.push('Niveau 1 bis 3.');
    if (!(a.jahrgang >= 1 && a.jahrgang <= 4)) f.push('Jahrgang 1 bis 4.');
    const frage = String(i.frage || '').trim();
    if (frage.length < 2 || frage.length > 300) f.push('Frage mit 2 bis 300 Zeichen.');
    if (GESCHUETZT.test(JSON.stringify(i))) f.push('Die Aufgabe nennt ein geschütztes Testverfahren. Bitte nur eigene Aufgaben.');
    if (!a.eigenentwicklung) f.push('Bitte bestätigen, dass die Aufgabe eine Eigenentwicklung ist.');
    if (a.typ === 'auswahl') {
      const o = i.optionen || [];
      if (o.length < 2 || o.length > 6) f.push('Auswahl: 2 bis 6 Antworten.');
      if (new Set(o).size !== o.length) f.push('Auswahl: Antworten doppelt.');
      if (!o.includes(l)) f.push('Auswahl: richtige Antwort wählen.');
    } else if (a.typ === 'zahl') {
      if (typeof l !== 'number' || !Number.isFinite(l)) f.push('Zahl: Lösung muss eine Zahl sein.');
    } else if (a.typ === 'zuordnen') {
      const li = i.links || [], re = i.rechts || [];
      if (li.length < 2 || li.length > 6) f.push('Zuordnen: 2 bis 6 Paare.');
      if (new Set(li).size !== li.length) f.push('Zuordnen: linke Seite doppelt.');
      if (!l || typeof l !== 'object' || li.some(x => !l[x] || !re.includes(l[x]))) f.push('Zuordnen: jedes Paar braucht eine rechte Seite.');
    } else if (a.typ === 'legen') {
      const b = i.bausteine || [];
      if (b.length < 2 || b.length > 12) f.push('Legen: 2 bis 12 Bausteine.');
      if (b.join('') !== l) f.push('Legen: Bausteine in richtiger Reihenfolge eingeben.');
    } else if (a.typ === 'freitext' && a.loesung) f.push('Freitext hat keine Lösung.');
    return f;
  }
  /** Eingaben der Maske in eine Aufgabe übersetzen. Zuordnen: Zeilen „links = rechts“; Legen: Bausteine durch | getrennt. */
  function ausMaske(m) {
    const zeilen = (t) => String(t || '').split(/\n/).map(x => x.trim()).filter(Boolean);
    const a = { kompetenz: m.kompetenz, jahrgang: +m.jahrgang, niveau: +m.niveau, typ: m.typ, eigenentwicklung: !!m.eigenentwicklung,
      inhalt: { frage: String(m.frage || '').trim(), vorlesen: true }, loesung: null };
    if (m.typ === 'auswahl') { a.inhalt.optionen = zeilen(m.optionen); a.loesung = { wert: a.inhalt.optionen[+m.richtig] }; }
    if (m.typ === 'zahl') { const v = String(m.zahl || '').trim().replace(',', '.'); a.loesung = { wert: v === '' ? null : Number(v) }; }
    if (m.typ === 'zuordnen') {
      const p = zeilen(m.paare).map(z => z.split('=').map(x => x.trim()));
      a.inhalt.links = p.map(x => x[0]); a.inhalt.rechts = [...new Set(p.map(x => x[1] || ''))];
      a.loesung = { wert: Object.fromEntries(p.map(x => [x[0], x[1] || ''])) };
    }
    if (m.typ === 'legen') { a.inhalt.bausteine = String(m.bausteine || '').split('|').map(x => x.trim()).filter(Boolean); a.loesung = { wert: a.inhalt.bausteine.join('') }; }
    return a;
  }
  /** Schwellen für eigene Aufgaben, wie config/kriterien.json (A-10, Bestätigung durch die Fachkonferenzen offen) */
  const KRITERIEN = { stufen: [['erreicht', 0.8], ['teilweise', 0.5], ['noch nicht', 0]], mindestanzahl: 4 };

  /** jsonb-Gleichheit nachbilden: Objekte unabhängig von der Reihenfolge der Schlüssel */
  const kanon = (v) => v && typeof v === 'object' && !Array.isArray(v)
    ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + kanon(v[k])).join(',') + '}' : JSON.stringify(v);
  /** korrekt: true/false; null bei freitext (Bewertung durch die Lehrkraft). Wie antworten_senden in Migration 0005. */
  function bewerte(aufgabe, antwort) {
    if (!aufgabe || aufgabe.typ === 'freitext' || !aufgabe.loesung) return null;
    const a = antwort && antwort.wert, l = aufgabe.loesung.wert;
    if (typeof l === 'number') return typeof a === 'number' && a === l;
    return kanon(a) === kanon(l);
  }
  function neuerCode() {
    const b = new Uint8Array(6); (root.crypto || {}).getRandomValues ? root.crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.floor(Math.random() * 256); });
    return [...b].map(x => ZEICHEN[x % 32]).join('');
  }
  /** Zeichen und Farbe je Kennung, damit Kinder ihre Karte ohne Namen wiederfinden */
  const FORMEN = ['●', '■', '▲', '◆', '★', '♥', '✚', '☀'];
  const FARBEN = ['#2a78d6', '#eb6834', '#1baf7a', '#b07d00', '#d1497a', '#008300', '#6250d6', '#c23a3a'];
  function symbol(kennung) {
    let h = 0; for (const c of String(kennung)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return { form: FORMEN[h % FORMEN.length], farbe: FARBEN[(h >>> 3) % FARBEN.length] };
  }
  /** Zusammenfassung je Kind: { richtig, bewertet, offen, gesamt } */
  function auswertung(antworten) {
    const m = new Map();
    for (const a of antworten) {
      const z = m.get(a.kind) || { richtig: 0, bewertet: 0, offen: 0, gesamt: 0 };
      z.gesamt++; if (a.korrekt === null || a.korrekt === undefined) z.offen++; else { z.bewertet++; if (a.korrekt) z.richtig++; }
      m.set(a.kind, z);
    }
    return m;
  }

  /** Stufe zu einer Lösungsquote; null, wenn zu wenige bewertete Aufgaben (A-10: mindestens 4 je Kompetenz) */
  function stufe(richtig, bewertet) {
    if (bewertet < KRITERIEN.mindestanzahl) return null;
    const lq = richtig / bewertet;
    return KRITERIEN.stufen.find(([, min]) => lq >= min)[0];
  }
  /**
   * Lösungsquote je Kind und Kompetenz (B-20). kompetenzVon: Map Aufgaben-ID → Kompetenz-ID.
   * Freitext zählt erst, wenn die Lehrkraft bewertet hat (korrekt nicht null).
   * Ergebnis: { kompetenzen: [ID], kinder: Map(kind → Map(kompetenz → {richtig, bewertet, offen, lq, stufe})), gesamt: Map(kompetenz → …) }
   */
  function kompetenzAuswertung(antworten, kompetenzVon) {
    const leer = () => ({ richtig: 0, bewertet: 0, offen: 0 });
    const kinder = new Map(), gesamt = new Map();
    for (const a of antworten) {
      const k = kompetenzVon.get(a.aufgabe) || '–';
      if (!kinder.has(a.kind)) kinder.set(a.kind, new Map());
      for (const z of [kinder.get(a.kind), gesamt]) {
        const w = z.get(k) || leer();
        if (a.korrekt === null || a.korrekt === undefined) w.offen++; else { w.bewertet++; if (a.korrekt) w.richtig++; }
        z.set(k, w);
      }
    }
    const fertig = (w) => Object.assign(w, { lq: w.bewertet ? w.richtig / w.bewertet : null, stufe: stufe(w.richtig, w.bewertet) });
    kinder.forEach(m => m.forEach(fertig)); gesamt.forEach(fertig);
    return { kompetenzen: [...gesamt.keys()].sort(), kinder, gesamt };
  }
  /** Reihenfolge mischen, fest je Aufgabe (gleiches Bild nach Neuladen), nie die Ausgangsreihenfolge */
  function mische(liste, saat) {
    const a = liste.slice(); let h = 0;
    for (const c of String(saat)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a.every((x, i) => x === liste[i])) a.push(a.shift());
    return a;
  }

  const Kurz = { beispielPlan, BEISPIEL_ID, TYPEN, pruefeAufgabe, ausMaske, DEMO_SETS, DEMO_KOMPETENZ, KRITERIEN, CODE_RE, NACHSENDEN_STUNDEN, bewerte, neuerCode, symbol, auswertung, stufe, kompetenzAuswertung, mische };
  root.Kurz = Kurz;
  if (typeof module !== 'undefined') module.exports = Kurz;
})(typeof window !== 'undefined' ? window : globalThis);
