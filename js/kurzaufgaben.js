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
      A('demo-l2-4', 'D-LES-01', 'legen', 'Lege das Wort Sonne.', { bausteine: ['Son', 'ne'] }, 'Sonne') ] }
  ];

  /** Namen der Demo-Kompetenzen; online kommen sie aus der Tabelle kompetenz (B-15) */
  const DEMO_KOMPETENZ = { 'M-ZO-01': 'Zahlen bis 100 (Demo)', 'D-LES-01': 'Wörter und Sätze lesen (Demo)' };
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

  const Kurz = { DEMO_SETS, DEMO_KOMPETENZ, KRITERIEN, CODE_RE, NACHSENDEN_STUNDEN, bewerte, neuerCode, symbol, auswertung, stufe, kompetenzAuswertung, mische };
  root.Kurz = Kurz;
  if (typeof module !== 'undefined') module.exports = Kurz;
})(typeof window !== 'undefined' ? window : globalThis);
