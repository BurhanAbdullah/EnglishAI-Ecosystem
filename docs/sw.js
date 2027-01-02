/* Offline support: pages load from cache when the network is down; the API is never cached. */
const CACHE = 'modern-english-v6';
const CORE = ['index', 'learner', 'map', 'words', 'speak', 'beat', 'dashboard', 'profile', 'privacy', 'install'].map(p => `./${p}.html`)
  .concat(['auth', 'account', 'vault', 'engine', 'game', 'voice', 'tutor', 'map', 'words', 'speak', 'beat', 'dashboard', 'profile'].map(f => `./assets/${f}.js`),
    ['site', 'tokens', 'ux', 'theme-lock', 'premium', 'visual-refresh', 'app', 'brand', 'forms'].map(f => `./assets/${f}.css`), './assets/icons/icon-192.png', './assets/icons/icon-32.png', './favicon.ico', './manifest.webmanifest');
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\/(api|auth)\//.test(url.pathname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request);
      if (fresh.status === 200) cache.put(e.request, fresh.clone());
      return fresh;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match(new URL('./learner.html', self.registration.scope).href)) || Response.error();
    }
  })());
});
