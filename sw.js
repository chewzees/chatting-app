const CACHE_NAME = 'whatsapp-clone-v5';
const PRECACHE = [
  './manifest.json',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

function isApiRequest(url) {
  return url.includes('/api/') || url.includes('/uploads/');
}

function isAppShell(request) {
  const url = request.url;
  return (
    request.mode === 'navigate' ||
    url.endsWith('.html') ||
    url.includes('/js/') ||
    url.endsWith('.js')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = request.url;

  // Always hit network for API / uploads
  if (isApiRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }

  // HTML + JS: network-first so login/session fixes apply after refresh
  if (isAppShell(request)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./enhanced-whatsapp-fixed.html')))
    );
    return;
  }

  // Other assets: cache-first
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
      }
      return response;
    }))
  );
});

self.addEventListener('push', (event) => {
  const body = event.data ? event.data.text() : 'You have a new message';
  event.waitUntil(
    self.registration.showNotification('WhatsApp Clone', {
      body,
      icon: './icons/icon-192x192.png',
      badge: './icons/icon-72x72.png',
    })
  );
});
