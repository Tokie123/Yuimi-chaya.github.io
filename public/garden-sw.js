// Cache public shells only. Personal data and media never pass through this cache.
const bucket = "lyrain-shell-2";
const pages = new Set(["/", "/nav/", "/library/", "/post/"]);
const staticAsset = (u) =>
  /^\/_astro\/[^/]+\.(js|css|woff2)$/.test(u.pathname) ||
  /^\/(brand\/ego|elysia\/fast\/[A-E]-)/.test(u.pathname);
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(Promise.all([self.clients.claim(), caches.delete("lyrain-shell-1")])));
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    r.headers.has("range") ||
    r.cache === "no-store"
  )
    return;
  const shell =
    pages.has(u.pathname) &&
    (r.mode === "navigate" || r.headers.get("accept")?.includes("text/html"));
  if (!shell && !staticAsset(u)) return;
  let write;
  const answer = (async () => {
    const cache = await caches.open(bucket).catch(() => null);
    if (!cache) return fetch(r);
    const key = shell ? u.pathname : r;
    const saved = cache.match(key);
    if (
      !shell &&
      u.pathname.startsWith("/_astro/") &&
      r.cache !== "reload" &&
      (await saved)
    )
      return saved;
    try {
      const response = await fetch(r);
      if (response.ok && !response.redirected) {
        write = cache.put(key, response.clone()).catch(() => {});
        return response;
      }
      return response.status >= 500 ? (await saved) || response : response;
    } catch (err) {
      if (await saved) return saved;
      throw err;
    }
  })();
  e.respondWith(answer);
  e.waitUntil(answer.then(() => write).catch(() => {}));
});
// Warm the current shell after first paint from the HTTP cache.
self.addEventListener("message", (e) => {
  if (e.data?.type !== "warm" || !e.source?.url) return;
  const u = new URL(e.source.url);
  if (u.origin !== location.origin || !pages.has(u.pathname)) return;
  e.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      const r = await fetch(u.pathname, {
        cache: "force-cache",
        credentials: "omit",
      });
      if (!r.ok || r.redirected) return;
      const html = await r.clone().text();
      await cache.put(u.pathname, r);
      const files = new Set(
        [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/g)].map(
          (x) => x[1],
        ),
      );
      for (const path of (e.data.files || []).slice(0, 32))
        if (/^\/_astro\/[\w.-]+\.(?:js|css)$/.test(path)) files.add(path);
      await Promise.allSettled(
        [...files].map(async (file) => {
          if (await cache.match(file)) return;
          const res = await fetch(file, { cache: "force-cache" });
          if (res.ok) await cache.put(file, res);
        }),
      );
    })().catch(() => {}),
  );
});
