const CACHE_NAME = 'tm-site-v7';
const STATIC_ASSETS = [
  '/',
  '/products',
  '/articles',
  '/about',
  '/contact',
  '/scan',
  '/icon.svg',
  '/tenants/default/logo.svg',
  '/tenants/default/favicon.svg',
  '/tenants/default/favicon.ico',
  '/tenants/default/pwa-192.png',
  '/tenants/default/pwa-512.png',
  '/tenants/default/apple-touch-icon.png',
];

const NEVER_CACHE_PREFIXES = [
  '/__/auth/',
  '/__/firebase/',
  '/api/',
  '/account',
  '/cart',
  '/checkout',
  '/orders',
];

function shouldBypassCache(pathname) {
  return NEVER_CACHE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(STATIC_ASSETS.map((asset) => cache.add(asset)))
      )
      .catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (
    url.hostname === 'accounts.google.com' ||
    url.hostname.endsWith('.firebaseapp.com') ||
    url.hostname.endsWith('.googleapis.com')
  ) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Never cache Firebase Auth proxy, API responses, auth/account views, cart, checkout, or order lookups
  if (shouldBypassCache(url.pathname)) return;

  // Network-first for public HTML navigations so SSR/i18n stays fresh, fallback to cache offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  // Stale-while-revalidate for tenant branding assets and static images
  // Do NOT cache /_next/static/ bundles here so new deployments/dev rebuilds never mismatch SSR HTML
  if (
    url.pathname.startsWith('/tenants/') ||
    url.pathname.startsWith('/_next/image') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.avif') ||
    url.pathname.endsWith('.svg')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
