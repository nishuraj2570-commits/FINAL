const CACHE_NAME = 'sunday-tabletop-flat-v3';

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './audio.js',
  './sw-register.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './ludo-icon-192.png',
  './chess.html',
  './chess.css',
  './chess-app.js',
  './chess-engine.js',
  './chess-pieces.js',
  './chess-icon-192.png',
  './chess-icon-512.png',
  './chess-apple-touch-icon.png',
  './checkers.html',
  './checkers.css',
  './checkers-app.js',
  './tictactoe.html',
  './tictactoe.css',
  './tictactoe-app.js',
  './dots.html',
  './dots.css',
  './dots-app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigate = request.mode === 'navigate';

  event.respondWith(
    caches.match(request, isNavigate ? { ignoreSearch: true } : undefined).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => {
          if (isNavigate) {
            return caches.match('./index.html');
          }
          return Response.error();
        });
    })
  );
});
