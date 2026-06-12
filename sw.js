// sw.js — cache-first app shell, offline-first.
//
// ⚠ BUMP CACHE_VERSION ON EVERY DEPLOY. That is the whole update story:
// the browser re-checks this file, sees a new version, installs a fresh
// coherent cache of all assets (so ES modules can never mix versions),
// skipWaiting + clients.claim activate it, and old caches are deleted.
// Without a bump, users keep the cached version forever — by design.

const CACHE_VERSION = 'v1';
const CACHE_NAME = `recruiter-hq-${CACHE_VERSION}`;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/db.js',
  './js/constants.js',
  './js/derive.js',
  './js/match.js',
  './js/ui.js',
  './js/seed.js',
  './js/quicklog.js',
  './js/dashboard.js',
  './js/pipeline.js',
  './js/people.js',
  './js/firms.js',
  './js/questions.js',
  './js/appdetail.js',
  './js/settings.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // cache-first: instant + fully offline; updates arrive via version bumps
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh.ok) cache.put(request, fresh.clone());
        return fresh;
      } catch {
        // offline and uncached: navigations fall back to the app shell
        if (request.mode === 'navigate') {
          const shell = await cache.match('./index.html');
          if (shell) return shell;
        }
        return Response.error();
      }
    })
  );
});
