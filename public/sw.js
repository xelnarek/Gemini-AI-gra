const CACHE_VERSION = 'lobo-static-v2';
const BASE_PATH = new URL('.', self.location.href).pathname.replace(/\/$/, '');
const STATIC_ASSETS = [`${BASE_PATH}/manifest.json`];

const NEVER_CACHE_HOSTS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

function shouldBypass(request) {
  if (request.method !== 'GET') return true;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith(`${BASE_PATH}/api/`)) return true;
  if (url.pathname.startsWith('/_next/') || url.pathname.startsWith(`${BASE_PATH}/_next/`)) return true;
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
  if (NEVER_CACHE_HOSTS.some((host) => url.hostname.includes(host))) return true;
  return false;
}

function isCacheFirstPath(pathname) {
  return (
    pathname === `${BASE_PATH}/manifest.json` ||
    pathname === `${BASE_PATH}/icon` ||
    pathname === `${BASE_PATH}/apple-icon` ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.ico')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypass(request)) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Always network-first with no-store for HTML navigations so stale CSS/JS hashes never break layout.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() =>
        new Response('Brak połączenia z siecią. Spróbuj ponownie.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      )
    );
    return;
  }

  if (isCacheFirstPath(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        });
      })
    );
  }
});
