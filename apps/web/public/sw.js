/* Service worker (plain JS, no build step). Bump VERSION to drop old caches.
 *  - Precache: offline page and icons.
 *  - /_next/static/* and fonts: cache first (file names are content-hashed).
 *  - Images: stale-while-revalidate, at most 120 entries.
 *  - Public pages (home, search, profiles, materials): network first, fall back to the last copy we saw — so the
 *    last search results still open with no signal — then to the offline page.
 *  - Never cached: /dashboard, /login, /register, /payments, API calls with cookies, any non-GET request.
 */
const VERSION = 'v2';
const STATIC = `static-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const IMAGES = `images-${VERSION}`;
// One file with its own styles: a Next page would need design files that change with every release.
const OFFLINE = '/offline.html';
const PRECACHE = [OFFLINE, '/icons/icon-192.png', '/icons/icon-512.png'];
const PRIVATE = /^\/(dashboard|login|register|verify|forgot-password|reset-password|payments|api)(\/|$)/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Keeps the design files of a saved page too, else it opens without its design when there is no signal. */
async function keepStyles(res) {
  const files = new Set((await res.text()).match(/\/_next\/static\/[^"'\\\s]+\.css/g) ?? []);
  const cache = await caches.open(STATIC);
  await Promise.all(
    [...files].map(async (f) => (await cache.match(f)) || cache.add(f).catch(() => undefined)),
  );
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))
  ) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            // Copied now: once the page has read the answer it cannot be copied any more.
            const copy = res.clone();
            if (res.ok) caches.open(STATIC).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  if (req.destination === 'image') {
    event.respondWith(
      caches.open(IMAGES).then(async (cache) => {
        const hit = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok || res.type === 'opaque') {
              cache.put(req, res.clone());
              trim(IMAGES, 120);
            }
            return res;
          })
          .catch(() => hit);
        return hit || network;
      }),
    );
    return;
  }

  if (req.mode === 'navigate' && url.origin === self.location.origin && !PRIVATE.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(keepStyles(res.clone()).catch(() => undefined));
            caches.open(PAGES).then((c) => c.put(req, copy).then(() => trim(PAGES, 40)));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match(OFFLINE))),
    );
    return;
  }

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
  }
});
