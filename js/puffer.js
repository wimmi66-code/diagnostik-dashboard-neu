/* Offline-Puffer für Antworten (B-18): IndexedDB, ersatzweise localStorage.
   Jede Antwort trägt eine eigene ID; die Datenbank speichert sie nur einmal, erneutes Senden ist daher unschädlich.
   Gelöscht wird eine Antwort erst, wenn der Server sie angenommen (oder endgültig abgelehnt) hat. */
(function (root) {
  'use strict';
  const DB = 'dfg-puffer', STORE = 'antworten', LS = 'dfg-puffer-antworten';
  let dbP = null;
  function db() {
    if (!root.indexedDB) return Promise.resolve(null);
    if (!dbP) dbP = new Promise((res) => {
      try {
        const r = root.indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbP;
  }
  const lsLesen = () => { try { return JSON.parse(root.localStorage.getItem(LS)) || []; } catch (e) { return []; } };
  const lsSchreiben = (l) => { try { root.localStorage.setItem(LS, JSON.stringify(l)); } catch (e) { /* voll */ } };
  function tx(d, mode, fn) {
    return new Promise((res, rej) => { const t = d.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); });
  }

  async function ablegen(rec) {
    const d = await db();
    if (!d) { const l = lsLesen().filter(x => x.id !== rec.id); l.push(rec); lsSchreiben(l); return; }
    await tx(d, 'readwrite', s => s.put(rec));
  }
  async function alle() {
    const d = await db();
    if (!d) return lsLesen();
    return (await tx(d, 'readonly', s => s.getAll())) || [];
  }
  async function entfernen(ids) {
    const set = new Set(ids); const d = await db();
    if (!d) { lsSchreiben(lsLesen().filter(x => !set.has(x.id))); return; }
    await tx(d, 'readwrite', s => { ids.forEach(id => s.delete(id)); });
  }
  async function anzahl() { return (await alle()).length; }

  /**
   * Sendet alle gepufferten Antworten, je Sitzungscode in Paketen.
   * senden(code, liste) muss { ok: true } (angenommen), { ok: false, endgueltig: true } (nie zustellbar) oder
   * einen Fehler (Netz) liefern. Ergebnis: { gesendet, offen, verworfen }.
   */
  let laeuft = null;
  function leeren(senden) {
    if (laeuft) return laeuft;
    laeuft = (async () => {
      let gesendet = 0, verworfen = 0;
      const nachCode = new Map();
      for (const r of await alle()) { if (!nachCode.has(r.code)) nachCode.set(r.code, []); nachCode.get(r.code).push(r); }
      for (const [code, liste] of nachCode) {
        for (let i = 0; i < liste.length; i += 100) {
          const teil = liste.slice(i, i + 100);
          let r; try { r = await senden(code, teil); } catch (e) { break; }   // Netzfehler: später erneut
          if (r && r.ok) { await entfernen(teil.map(x => x.id)); gesendet += teil.length; }
          else if (r && r.endgueltig) { await entfernen(teil.map(x => x.id)); verworfen += teil.length; }
          else break;
        }
      }
      return { gesendet, verworfen, offen: await anzahl() };
    })().finally(() => { laeuft = null; });
    return laeuft;
  }

  const Puffer = { ablegen, alle, entfernen, anzahl, leeren };
  root.Puffer = Puffer;
})(typeof window !== 'undefined' ? window : globalThis);
