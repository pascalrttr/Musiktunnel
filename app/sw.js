// Startet die App ohne Netz, wenn sie auf Webspace liegt. Zwischengespeichert wird nur die App-Datei selbst.
// Sie kommt sofort aus dem Speicher und wird im Hintergrund erneuert, eine neue Fassung gilt ab dem nächsten Start.
const CACHE = 'musik-app-3';
const FILE = new URL(location.href).searchParams.get('datei') || '';
const HOME = new URL(FILE === 'index.html' ? '' : FILE, self.registration.scope).href;
const STROM = new URL('strom/', self.registration.scope).href;
const mine = url => { const u = new URL(url); u.search = u.hash = ''; return u.href.replace(/\/index\.html$/, '/') === HOME; };
// Legt die Nummer der gespeicherten Fassung ab. Die App liest nur sie und sagt Bescheid, wenn es eine neuere gibt.
// Gelesen wird die Datei nur, wenn sie sich seit dem letzten Mal geändert hat.
const NR = new URL('app-version', HOME).href;
async function nummer(c, r) {
  try {
    const marke = r.headers.get('etag') || '', alt = await c.match(NR);
    if (marke && alt?.headers.get('x-marke') === marke) return void r.body?.cancel();
    const v = /const NEWS = \[\s*\['([\d.]+)'/.exec(await r.text())?.[1];
    if (v) await c.put(NR, new Response(v, { headers: { 'x-marke': marke } }));
  } catch { /* ohne Nummer gibt es nur keinen Hinweis */ }
}
const update = async () => {
  const r = await fetch(HOME, { cache: 'no-cache' });
  if (r.ok) { const c = await caches.open(CACHE), kopie = r.clone(); await c.put(HOME, r.clone()); await nummer(c, kopie); }
  return r;
};
self.addEventListener('install', e => e.waitUntil(update().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('musik-app-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// Die App fragt nach, ob diese Fassung Songs durchreichen kann.
self.addEventListener('message', e => { if (e.data === 'strom?') { e.source?.postMessage('strom'); e.source?.postMessage('strom-offen'); } });
/** Reicht einen Song durch, während er lädt. „strom/<Kennung>“ gibt es nur auf dem Gerät: Die Musik holt die App selbst, Stück für Stück, denn nur sie
    darf mit Servern im Heimnetz sprechen. Jede Antwort ist ein Teil der Datei, danach fragt der Browser von selbst nach dem nächsten. */
async function strom(e) {
  const app = await self.clients.get(e.clientId); if (!app) return Response.error();
  const at = Number(/^bytes=(\d+)-/.exec(e.request.headers.get('range') || '')?.[1] || 0), { port1, port2 } = new MessageChannel();
  const x = await new Promise(ok => { port1.onmessage = m => ok(m.data); app.postMessage({ strom: e.request.url, at }, [port2]); });
  if (!x) return Response.error();
  // Der Server wandelt den Song noch um, die Länge kennt niemand. Dann kommt er in einem Stück.
  if (x.offen) return at ? Response.error() : new Response(x.body, { headers: { 'content-type': x.type || 'audio/mpeg', 'accept-ranges': 'none', 'cache-control': 'no-store' } });
  return new Response(x.body, { status: 206, headers: { 'content-type': x.type || 'audio/mpeg', 'accept-ranges': 'bytes', 'cache-control': 'no-store', 'content-range': `bytes ${at}-${x.to}/${x.n}`, 'content-length': String(x.to - at + 1) } });
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(STROM)) return e.respondWith(strom(e).catch(() => Response.error()));
  if (e.request.mode !== 'navigate' || !mine(e.request.url)) return;
  const fresh = update();
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(HOME, { cacheName: CACHE }).then(hit => hit || fresh));
});
