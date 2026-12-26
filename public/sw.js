const LEGACY_CACHE_PREFIX = 'navihive-';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(LEGACY_CACHE_PREFIX))
          .map((name) => caches.delete(name))
      );
      await self.registration.unregister();
      await self.clients.claim();
    })()
  );
});

// 激活期间一律回源，避免旧缓存继续投递旧 HTML。
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
