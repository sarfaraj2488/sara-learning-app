// Sara Learning App service worker.
// - Page images and pictures: from the tablet if present (their address carries a version).
// - Versioned css/js: from the tablet if present. New versions have a new address.
// - The app page itself: from the server, or the saved copy if the server is slow or offline.
// - api.php: never touched here.
const SHELL = 'sara-shell-v76', IMAGES = 'sara-pages';
const FILES = ['./colour/','./colour/colour.css?v=5','./colour/colour.js?v=4','./colour/glyphs.js?v=4',
  './assets/app.css?v=46','./assets/app.js?v=57','./assets/write.js?v=6','./assets/write.css?v=1','./assets/guides/letters.json?v=5','./assets/guides/models.json?v=3','./assets/fonts/baloo-four-400.woff2','./assets/fonts/baloo-four-600.woff2','./assets/learn.js?v=2','./assets/match.js?v=1','./assets/match.css?v=1','./assets/words.js?v=1','./assets/words.css?v=2','./assets/word-shapes.json?v=1','./assets/count.js?v=1','./assets/count.css?v=1','./assets/fonts/baloo-da-digits-700.woff2','./assets/videos.js?v=4','./assets/videos.css?v=1','./assets/learn.css?v=1','./assets/fonts/andika-700.woff2','./assets/say.js?v=13','./assets/guide.js?v=4','./assets/guides/lines.json?v=1','./assets/icons/icon-192.png','./manifest.json'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(SHELL).then(c => Promise.allSettled(FILES.map(f => c.add(f)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== IMAGES).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
async function saved(name, req) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}
// Safari asks for sound in pieces (Range); keep the whole clip and answer with the piece.
async function sound(req) {
  const c = await caches.open(IMAGES);
  let hit = await c.match(req.url);
  if (!hit) { hit = await fetch(req.url); if (!hit.ok) return hit; await c.put(req.url, hit.clone()); }
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return hit;
  const all = await hit.arrayBuffer(), from = +m[1], to = Math.min(m[2] ? +m[2] : all.byteLength - 1, all.byteLength - 1);
  return new Response(all.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes',
    'Content-Range': `bytes ${from}-${to}/${all.byteLength}`, 'Content-Length': String(to - from + 1) } });
}
async function fresh(req) {
  const c = await caches.open(SHELL);
  const net = fetch(req).then(r => { if (r.ok && !r.redirected) c.put(req.url.split('?')[0], r.clone()); return r; });
  const slow = new Promise(r => setTimeout(r, 4000)).then(() => c.match(req.url.split('?')[0]));
  try { return (await Promise.race([net, slow])) || await net; }
  catch (e) { const hit = await c.match(req.url.split('?')[0]); if (hit) return hit; throw e; }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  const p = u.pathname;
  if (p.includes('/assets/audio/')) e.respondWith(sound(e.request));
  else if (p.endsWith('/img.php') || p.includes('/colour/pictures/') || p.includes('/assets/photos/')) e.respondWith(saved(IMAGES, e.request));
  else if (u.searchParams.has('v') && /\.(css|js|json)$/.test(p)) e.respondWith(saved(SHELL, e.request));
  else if (p.endsWith('/') || p.endsWith('/index.php')) e.respondWith(fresh(e.request));
});
