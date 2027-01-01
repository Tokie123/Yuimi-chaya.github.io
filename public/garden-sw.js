// Cache only shared, same-origin UI resources. Never persist query strings
// from searches, private API results, reader content or audio/video here.
const bucket = "lyrain-shell-2";
const pages = new Set([
  "/", "/nav/", "/library/", "/post/", "/elysia/", "/weekly/",
  "/library/picks/", "/journal/", "/collection/", "/night-line/",
]);
const modulePath = /^\/_astro\/[\w.-]+\.(?:js|css|woff2)$/;
const imagePath =
  /^\/(?:brand\/ego(?:-\d+\.png|\.svg)|features\/(?:[A-E]|post)\.webp|elysia\/(?:fast\/[A-E]-(?:wide|portrait|phone)\.avif|[A-E]-card\.webp|picker\.webp)|themes\/fuyukawa-kagari\/assets\/profile\.webp)$/;
const staticAsset = (u) =>
  (!u.search || u.search === "?v=2") &&
  (modulePath.test(u.pathname) || imagePath.test(u.pathname));
const cacheable = (res, shell) =>
  res.status === 200 &&
  !res.redirected &&
  !/(?:no-store|private)/i.test(res.headers.get("cache-control") || "") &&
  /^text\/html\b/i.test(res.headers.get("content-type") || "") === shell;

self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.delete("lyrain-shell-1").catch(() => false),
    ]),
  ),
);

self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    r.headers.has("range") ||
    r.headers.has("authorization") ||
    r.cache === "no-store"
  )
    return;
  const shell =
    pages.has(u.pathname) &&
    (r.mode === "navigate" || r.headers.get("accept")?.includes("text/html"));
  if (!shell && !staticAsset(u)) return;
  const key = shell ? u.pathname : r;
  const reload = r.cache === "reload" || r.cache === "no-cache" ||
    (shell && u.searchParams.has("_ui_retry"));
  const storage = caches.open(bucket).catch(() => null);
  const prior = storage.then((cache) => cache?.match(key)).catch(() => null);
  let write;
  // Start document requests immediately, without serialising them behind disk I/O.
  const network = async () => {
    const response = await fetch(r);
    // A cached Response also carries its original URL, including search terms.
    if ((!shell || !u.search) && cacheable(response, shell)) {
      const copy = response.clone();
      write = storage.then((cache) => cache?.put(key, copy)).catch(() => {});
    }
    return response;
  };
  const live = shell
    ? network()
    : prior.then((saved) => {
        if (saved && !reload) {
          if (modulePath.test(u.pathname)) return saved;
          const age = Date.now() - Date.parse(saved.headers.get("date") || "");
          if (age >= 0 && age < 86400000) return saved;
        }
        return network();
      });

  const resolve = async () => {
    try {
      const res = await live;
      if (res.status >= 500) return (await prior) || res;
      return res;
    } catch (err) {
      const cached = await prior;
      if (cached) return cached;
      throw err;
    }
  };
  const answer = resolve();
  if (shell && !reload) {
    // Bound the wait on repeat visits. The network response still updates
    // the next visit, even when the cached page wins this race.
    let timer;
    const fallback = new Promise((done) => {
      timer = setTimeout(() => {
        prior.then((cached) => {
          if (cached) done(cached);
        });
      }, 1200);
    });
    e.respondWith(
      Promise.race([answer, fallback]).finally(() => clearTimeout(timer)),
    );
  } else e.respondWith(answer);
  e.waitUntil(live.then(() => write).catch(() => {}));
});

// First visit: copy already downloaded assets out of the browser HTTP cache.
// A missing entry must not cause a second network transfer during startup.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "warm" || !e.source?.url || !Array.isArray(e.data.files))
    return;
  const u = new URL(e.source.url);
  if (u.origin !== location.origin || !pages.has(u.pathname)) return;
  e.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      const paths = new Set([u.pathname]);
      for (const path of e.data.files.slice(0, 40)) {
        if (typeof path !== "string" || !path.startsWith("/")) continue;
        const asset = new URL(path, location.origin);
        if (asset.origin === location.origin && staticAsset(asset))
          paths.add(asset.pathname + asset.search);
      }
      await Promise.allSettled(
        [...paths].map(async (path) => {
          if (await cache.match(path)) return;
          const response = await fetch(path, {
            mode: "same-origin",
            cache: "only-if-cached",
          });
          if (cacheable(response, path === u.pathname))
            await cache.put(path, response);
        }),
      );
    })().catch(() => {}),
  );
});
