// Shows /offline when a page cannot be reached. Family pages are private and
// change often, so none of them is kept on the device.
const CACHE_NAME = 'giapha-os-v2';
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const page = await fetch(OFFLINE_URL, { cache: 'reload' });
      if (!page.ok) throw new Error('No offline page');
      // Its styles, scripts and fonts, or it would show up bare.
      const html = await page.clone().text();
      const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s?&)]+/g));
      await cache.put(OFFLINE_URL, page);
      await Promise.allSettled([...assets].map((url) => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('giapha-os-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
  } else if (request.method === 'GET' && new URL(request.url).pathname.startsWith('/_next/static/')) {
    // The addresses carry a hash of the content, so a stored copy is never old.
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((stored) => stored || fetch(request)));
  }
});
