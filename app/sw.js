// The complete reader lives in one document. Never discard a working copy on a failed update.
const cacheName = 'kk-songbook-offline-v1';
const songbook = new URL('index.html', self.registration.scope).href;
const homeAssets = ['apple-touch-icon.png', 'manifest.webmanifest'].map(path => new URL(path, self.registration.scope).href);
function saveReader(cache) {
  return fetch(songbook, {cache:'no-store',redirect:'error'}).then(response => {
    if (!response.ok || !/^text\/html\b/i.test(response.headers.get('Content-Type') || '')) throw Error('Unavailable');
    return response.clone().text().then(html => {
      const version = /var libraryVersion=(\d+);var appBuild="([0-9a-f]{16})"/.exec(html);
      if (!version || !html.includes('id="score"') || !/<\/html>\s*$/i.test(html)) throw Error('Incomplete reader');
      const result = {response,version:Number(version[1]),build:version[2],saved:false};
      if (!cache) return result;
      return cache.put(songbook, response.clone()).then(() => {
        result.saved = true;
        return result;
      }).catch(() => result);
    });
  });
}
function refresh(cache) {
  return Promise.all([
    saveReader(cache),
    cache.addAll(homeAssets.map(url => new Request(url,{cache:'reload'}))).catch(() => {})
  ]).then(results => {
    if (!results[0].saved) throw Error('Offline storage unavailable');
    return results[0];
  });
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(refresh).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data !== 'refresh-songbook' || !event.ports[0] || !event.source ||
      !event.source.url.startsWith(self.registration.scope)) return;
  const reply = event.ports[0];
  event.waitUntil(caches.open(cacheName).then(refresh).then(result => {
    reply.postMessage({ok:true,version:result.version,build:result.build});
  }).catch(() => reply.postMessage({ok:false})));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (homeAssets.includes(url.href)) {
    event.respondWith(caches.match(url.href, {cacheName}).then(saved => saved || fetch(event.request)));
    return;
  }
  if (event.request.mode !== 'navigate' || ![self.registration.scope, songbook].includes(url.origin+url.pathname)) return;
  const network = caches.open(cacheName).catch(() => null).then(saveReader).then(result => result.response);
  // A slow connection at a venue should not block playback.
  const backup = caches.match(songbook, {cacheName}).catch(() => null);
  const timeout = new Promise(resolve => setTimeout(resolve, 3500));
  event.waitUntil(network.then(() => {}, () => {}));
  event.respondWith(Promise.race([network, timeout]).catch(() => null)
    .then(fresh => fresh || backup).then(response => response || network).catch(() =>
      new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><h1>Zpěvník KK</h1><p>Připoj se k internetu a zkus to znovu. / Connect to the internet and try again.</p><a href="./">Obnovit / Retry</a>',
        {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
    ));
});
