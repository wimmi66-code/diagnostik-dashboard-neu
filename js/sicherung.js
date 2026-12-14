/* Verschlüsselte Sicherung (B-32, R-11): AES-GCM 256 mit Schlüssel aus Passwort (PBKDF2-SHA-256).
   Die Datei verlässt den Browser nur als Download; sie gehört in die IServ-Wolke, nie in das öffentliche Repo.
   Ohne Passwort ist sie nicht lesbar; ein vergessenes Passwort lässt sich nicht wiederherstellen. */
(function (root) {
  'use strict';
  const FORMAT = 'dfg-sicherung', VERSION = 1, ITER = 250000, MIN_PW = 12;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const crypto = () => root.crypto && root.crypto.subtle ? root.crypto : null;

  async function schluessel(passwort, salt, iter) {
    const c = crypto(); if (!c) throw new Error('Dieser Browser kann nicht verschlüsseln (nur über https verfügbar).');
    const basis = await c.subtle.importKey('raw', enc.encode(passwort), 'PBKDF2', false, ['deriveKey']);
    return c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  function pruefePasswort(a, b) {
    if ((a || '').length < MIN_PW) return `Passwort mit mindestens ${MIN_PW} Zeichen wählen.`;
    if (a !== b) return 'Die beiden Passwörter stimmen nicht überein.';
    return '';
  }

  /** daten: beliebiges Objekt → Text der Sicherungsdatei (JSON-Hülle, Inhalt verschlüsselt) */
  async function verschluesseln(daten, passwort) {
    const c = crypto(); if (!c) throw new Error('Dieser Browser kann nicht verschlüsseln.');
    const salt = c.getRandomValues(new Uint8Array(16)), iv = c.getRandomValues(new Uint8Array(12));
    const k = await schluessel(passwort, salt, ITER);
    const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(daten))));
    return JSON.stringify({ format: FORMAT, version: VERSION, verfahren: 'AES-GCM-256, PBKDF2-SHA-256', iterationen: ITER,
      erstellt: daten.erstellt || new Date().toISOString(), salt: b64(salt), iv: b64(iv), inhalt: b64(ct) });
  }

  /** Text der Sicherungsdatei → Objekt; wirft bei falschem Passwort oder fremder Datei */
  async function entschluesseln(text, passwort) {
    let h; try { h = JSON.parse(text); } catch (e) { throw new Error('Keine Sicherungsdatei des Dashboards.'); }
    if (!h || h.format !== FORMAT) throw new Error('Keine Sicherungsdatei des Dashboards.');
    if (h.version !== VERSION) throw new Error('Unbekannte Version der Sicherungsdatei.');
    const k = await schluessel(passwort, unb64(h.salt), h.iterationen);
    let klar;
    try { klar = await crypto().subtle.decrypt({ name: 'AES-GCM', iv: unb64(h.iv) }, k, unb64(h.inhalt)); }
    catch (e) { throw new Error('Passwort falsch oder Datei beschädigt.'); }
    return JSON.parse(dec.decode(klar));
  }

  /** Kurzfassung für die Prüfung: Datum, Quelle, Zeilen je Tabelle */
  function uebersicht(daten) {
    const t = daten.tabellen || {};
    return { erstellt: daten.erstellt, quelle: daten.quelle, tabellen: Object.keys(t).map(n => ({ name: n, zeilen: (t[n] || []).length })) };
  }

  const Sicherung = { verschluesseln, entschluesseln, pruefePasswort, uebersicht, MIN_PW, FORMAT };
  root.Sicherung = Sicherung;
  if (typeof module !== 'undefined') module.exports = Sicherung;
})(typeof window !== 'undefined' ? window : globalThis);
