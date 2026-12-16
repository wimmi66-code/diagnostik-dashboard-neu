/* Service Worker: App-Hülle offline verfügbar; Daten kommen immer frisch aus der Datenbank. */
const CACHE = 'diagnostik-v31';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/regeln.js', 'js/empfehlung.js', 'js/foerderplan.js', 'js/fallbesprechung.js', 'js/sicherung.js', 'js/rueckspielen.js', 'js/importpruefung.js', 'js/store.js', 'js/parser.js', 'js/spiegel.js', 'js/tabellen.js', 'js/analysen.js', 'js/config.js', 'js/fflate.min.js', 'js/iserv-export.js', 'icon.svg', 'manifest.webmanifest',
  'kind.html', 'js/kind.js', 'js/puffer.js', 'js/kurzaufgaben.js', 'js/schuljahr.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;   // Supabase/CDN nicht cachen
  // immer beim Server nachfragen (ETag, meist 304), damit nach einem Update keine Dateien aus dem Browser-Cache gemischt werden
  const frisch = e.request.mode === 'navigate' ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(frisch.then(r => { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
