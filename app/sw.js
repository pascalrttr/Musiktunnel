// Startet die App ohne Netz, wenn sie auf Webspace liegt. Zwischengespeichert wird nur die App-Datei selbst.
// Sie kommt sofort aus dem Speicher und wird im Hintergrund erneuert, eine neue Fassung gilt ab dem nächsten Start.
const CACHE = 'musik-app-3';
const FILE = new URL(location.href).searchParams.get('datei') || '';
const HOME = new URL(FILE === 'index.html' ? '' : FILE, self.registration.scope).href;
const mine = url => { const u = new URL(url); u.search = u.hash = ''; return u.href.replace(/\/index\.html$/, '/') === HOME; };
const update = async () => {
  const r = await fetch(HOME, { cache: 'no-cache' });
  if (r.ok) await (await caches.open(CACHE)).put(HOME, r.clone());
  return r;
};
self.addEventListener('install', e => e.waitUntil(update().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('musik-app-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate' || !mine(e.request.url)) return;
  const fresh = update();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(HOME, { cacheName: CACHE }).then(hit => hit || fresh));
});
