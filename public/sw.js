const CACHE_NAME = 'bloom-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/src/main.jsx',
  '/src/App.jsx',
  '/src/index.css',
  '/assets/wreath.png',
  '/assets/wallpaper.webp',
  '/assets/giftbox.webp',
  '/assets/bouquet_wrapper.webp',
  '/assets/disco_ball.webp',
  '/assets/teddy_bear.webp',
  '/assets/cat.webp',
  '/manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS).catch(err => console.warn('Service Worker cache.addAll failed: ', err));
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
});

self.addEventListener('fetch', (e) => {
  // Simple Cache-first strategy for static assets, network-first for api requests
  if (e.request.url.includes('/api/') || e.request.url.includes('supabase.co')) {
    e.respondWith(fetch(e.request));
    return;
  }
  
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      return cachedResponse || fetch(e.request);
    })
  );
});
