const bucket = "lyrain-reader-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (
    req.method !== "GET" ||
    u.origin !== self.location.origin ||
    !/^\/(library\/|_astro\/)/.test(u.pathname)
  )
    return;
  event.respondWith(
    fetch(req).catch(async () => {
      const cache = await caches.open(bucket);
      const copy = await cache.match(req, { ignoreSearch: true });
      return copy || Response.error();
    }),
  );
});
