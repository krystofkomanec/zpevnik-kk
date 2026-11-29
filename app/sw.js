// The HTML includes the reader, arrangements and tablature in one offline resource.
const cacheName = 'kk-songbook-offline-v1';
const songbook = new URL('index.html', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.add(new Request(songbook, {cache:'reload'}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || ![self.registration.scope, songbook].includes(url.origin+url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(new Request(songbook, {cache:'no-cache'}));
      if (!response.ok) throw Error('Unavailable');
      await cache.put(songbook, response.clone());
      return response;
    } catch (error) {
      const saved = await cache.match(songbook);
      if (saved) return saved;
      throw error;
    }
  })());
});
