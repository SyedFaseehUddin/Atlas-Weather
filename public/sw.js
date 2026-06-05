/* Atlas service worker — conservative offline shell.
 *
 * Strategy:
 *   - Navigations: network-first, falling back to a cached offline page so the
 *     app never shows the browser's dead-dino screen. SSR HTML is never cached
 *     as a navigation response (it would go stale), only the offline fallback.
 *   - Hashed build assets (/assets/*, immutable): cache-first.
 *   - Static icons/manifest: stale-while-revalidate.
 *   - Everything else (server functions, third-party APIs): passthrough, never
 *     intercepted, so live data is always fetched fresh.
 */
const VERSION = "atlas-v1";
const PRECACHE = `${VERSION}-precache`;
const RUNTIME = `${VERSION}-runtime`;
const PRECACHE_URLS = ["/offline.html", "/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never touch third-party / API calls

  // App navigations — network-first with an offline fallback page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline.html", { ignoreSearch: true })),
    );
    return;
  }

  // Hashed, immutable build output — cache-first.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.open(RUNTIME).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      }),
    );
    return;
  }

  // Icons / manifest — stale-while-revalidate.
  if (PRECACHE_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.open(PRECACHE).then(async (cache) => {
        const hit = await cache.match(request);
        const network = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || network;
      }),
    );
  }
});
