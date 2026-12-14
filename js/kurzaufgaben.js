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
      A('demo-m2-5', 'M-ZO-01', 'freitext', 'Wie hast du 15 − 8 gerechnet? Schreibe es auf.', {}) ] },
    { id: 'demo-l2', titel: 'Demo Lesen Klasse 2', jahrgang: 2, bereich: 'Lesen', demo: true, aufgaben: [
      A('demo-l2-1', 'D-LES-01', 'auswahl', 'Der Hund … laut.', { optionen: ['bellt', 'fliegt', 'schwimmt'] }, 'bellt'),
      A('demo-l2-2', 'D-LES-01', 'auswahl', 'Welches Wort reimt sich auf „Haus“?', { optionen: ['Maus', 'Hund', 'Baum'] }, 'Maus'),
      A('demo-l2-3', 'D-LES-01', 'auswahl', 'Lies: „Tim hat einen roten Ball.“ Welche Farbe hat der Ball?', { optionen: ['blau', 'rot', 'grün'] }, 'rot') ] }
  ];

  /** korrekt: true/false; null bei freitext (Bewertung durch die Lehrkraft) */
  function bewerte(aufgabe, antwort) {
    if (!aufgabe || aufgabe.typ === 'freitext' || !aufgabe.loesung) return null;
    const a = antwort && antwort.wert, l = aufgabe.loesung.wert;
    if (typeof l === 'number') return a !== '' && a != null && Number(String(a).replace(',', '.')) === l;
    return String(a) === String(l);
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

  const Kurz = { DEMO_SETS, CODE_RE, NACHSENDEN_STUNDEN, bewerte, neuerCode, symbol, auswertung };
  root.Kurz = Kurz;
  if (typeof module !== 'undefined') module.exports = Kurz;
})(typeof window !== 'undefined' ? window : globalThis);
