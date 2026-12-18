// The HTML includes the reader, arrangements and tablature in one offline resource.
const cacheName = 'kk-songbook-offline-v1';
const songbook = new URL('index.html', self.registration.scope).href;
const homeAssets = ['apple-touch-icon.png', 'manifest.webmanifest'].map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => {
    // The reader can still be saved if Safari cannot fetch the Home Screen art.
    return Promise.all([
      cache.add(new Request(songbook, {cache:'reload'})),
      cache.addAll(homeAssets).catch(() => {})
    ]);
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && homeAssets.includes(url.href)) {
    event.respondWith(caches.match(url.href, {cacheName:cacheName}).then(saved => saved || fetch(event.request)));
    return;
  }
  if (event.request.mode !== 'navigate' || ![self.registration.scope, songbook].includes(url.origin+url.pathname)) return;
  // Keep the worker parseable before async functions and usable if storage fills up.
  event.respondWith(fetch(new Request(songbook, {cache:'no-cache'})).then(response => {
    if (!response.ok) throw Error('Unavailable');
    return caches.open(cacheName).then(cache => cache.put(songbook, response.clone()))
      .catch(() => {}).then(() => response);
  }).catch(error => caches.match(songbook, {cacheName:cacheName}).then(saved => {
    if (saved) return saved;
    throw error;
  })));
});
