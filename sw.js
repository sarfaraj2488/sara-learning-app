// Sara Learning App v36 service worker.
// Fresh-data rule: catalog/API/login are ALWAYS network (never cached), so new
// books and progress appear on next open. Only immutable page images and the
// versioned app shell are cached.
const SHELL = 'sara-shell-v38';
const PAGES = 'sara-pages-v38';
const SHELL_FILES = ['./colour/','./colour/colour.css?v=2','./colour/colour.js?v=2','./colour/glyphs.js?v=2',
  './assets/app.css?v=37.0','./assets/app.js?v=37.0',
  './assets/icons/icon-192.png','./assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png','./manifest.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== SHELL && k !== PAGES).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Page/thumbnail images: cache-first (immutable per book+page).
  if (url.pathname.endsWith('/img.php') || url.pathname.includes('/colour/pictures/')) {
    e.respondWith(caches.open(PAGES).then(async cache => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  // App shell: network-first so design/code updates arrive on next open,
  // cache only as offline fallback.
  if (SHELL_FILES.some(f => (url.pathname + url.search).endsWith(f.replace('./','/')))) {
    e.respondWith(caches.open(SHELL).then(async cache => {
      try {
        const res = await fetch(e.request);
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        throw err;
      }
    }));
  }
  if (url.pathname.endsWith('/') || url.pathname.endsWith('/index.php')) {
    e.respondWith(caches.open(SHELL).then(async cache => {
      try { const res = await fetch(e.request); if (res.ok) cache.put('index.php', res.clone()); return res; }
      catch(err) { const hit = await cache.match('index.php'); if (hit) return hit; throw err; }
    })); return;
  }
  // api.php catalog/progress: network, app uses local cache offline.
});
