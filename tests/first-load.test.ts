import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  insertHints,
  embedStyles,
  embedRide,
  compactBootstrap,
  recoverStartup,
} from "../scripts/prime-shells.mjs";

test("inline startup minification preserves module, data, and marked script tags", () => {
  const unchanged =
    '<script type="application/json">{"title":"花庭"}</script><script src="/app.js"></script><script type="module">(()=>{  f()  })();</script>';
  const source =
    '<script> (function(){ // begin\n const chosenWallpaper = "爱莉"; window.wallpaper = chosenWallpaper; })(); </script>';
  const result = compactBootstrap(unchanged + source);
  assert.ok(result.startsWith(unchanged));
  assert.ok(result.length < (unchanged + source).length);
  const window = { wallpaper: "" };
  vm.runInNewContext(result.slice(unchanged.length + 8, -9), { window });
  assert.equal(window.wallpaper, "爱莉");
});

test("preload hints are local, unique and repeatable", () => {
  const html = "<head></head><body></body>";
  const hints = insertHints(html, [
    "one.js",
    "one.js",
    "../two.js",
    "/private.js",
    "x.css",
    'x".js',
  ]);
  assert.equal(
    hints,
    '<head><link rel="modulepreload" href="/_astro/one.js"></head><body></body>',
  );
  assert.equal(insertHints(hints, ["one.js"]), hints);
});

const origin = "https://example.test";
function simulate(
  fetchImpl: (
    req: Request | string,
    settings?: RequestInit,
  ) => Promise<Response>,
) {
  const handlers: Record<string, Function> = {};
  const timers = new Set<() => void>();
  const entries = new Map<string, Response>();
  const key = (r: Request | string) =>
    typeof r === "string" ? r : r.url.slice(origin.length);
  const cache = {
    match: async (k: Request | string) => entries.get(key(k))?.clone(),
    put: async (k: Request | string, v: Response) => {
      entries.set(key(k), v);
    },
  };
  const context = {
    location: { origin },
    URL,
    caches: { open: async () => cache },
    self: {
      addEventListener: (type: string, fn: Function) => {
        handlers[type] = fn;
      },
    },
    fetch: fetchImpl,
    setTimeout: (f: () => void) => {
      timers.add(f);
      return f;
    },
    clearTimeout: (f: () => void) => timers.delete(f),
  };
  vm.runInNewContext(readFileSync("public/garden-sw.js", "utf8"), context);
  function trigger(path: string, options: RequestInit = {}) {
    let answer: Promise<Response> | undefined,
      done: Promise<unknown> | undefined;
    handlers.fetch({
      request: new Request(new URL(path, origin), {
        headers: { accept: "text/html" },
        ...options,
      }),
      respondWith: (r: Promise<Response>) => (answer = r),
      waitUntil: (p: Promise<unknown>) => (done = p),
    });
    return { answer, done };
  }
  return {
    entries,
    trigger,
    handlers,
    elapse: () => timers.forEach((fn) => fn()),
  };
}
const page = (text: string, cache = "public") =>
  new Response(text, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cache,
    },
  });

test("a slow repeat navigation uses a saved shell while updating the next visit", async () => {
  const network = Promise.withResolvers<Response>();
  const sw = simulate(() => network.promise);
  sw.entries.set("/", page("saved"));
  const { answer, done } = sw.trigger("/");
  sw.elapse();
  assert.equal(await (await answer)?.text(), "saved");
  network.resolve(page("fresh"));
  await done;
  assert.equal(await sw.entries.get("/")?.text(), "fresh");
  assert.equal(sw.entries.size, 1);
});
test("a search can reuse the public shell but does not save its URL or response", async () => {
  const sw = simulate(async () => page("query result"));
  sw.entries.set("/nav/", page("shared"));
  const { answer, done } = sw.trigger("/nav/?q=private");
  assert.equal(await (await answer)?.text(), "query result");
  await done;
  assert.equal(await sw.entries.get("/nav/")?.text(), "shared");
  assert.equal(sw.entries.size, 1);
});

test("cold visits without a cache still complete after the deadline", async () => {
  const network = Promise.withResolvers<Response>();
  const sw = simulate(() => network.promise);
  const { answer, done } = sw.trigger("/nav/");
  sw.elapse();
  network.resolve(page("new"));
  assert.equal(await (await answer)?.text(), "new");
  await done;
  assert.equal(await sw.entries.get("/nav/")?.text(), "new");
});
test("offline, private and server error responses never poison a cached page", async () => {
  for (const failure of [
    () => Promise.reject(Error("offline")),
    async () => new Response("unavailable", { status: 503 }),
    async () => page("personal", "private, no-store"),
  ]) {
    const sw = simulate(failure);
    sw.entries.set("/library/", page("good"));
    const { answer, done } = sw.trigger("/library/");
    const result = await answer;
    assert.equal(
      await result?.text(),
      result?.headers.has("Cache-Control") &&
        result.headers.get("Cache-Control")?.startsWith("private")
        ? "personal"
        : "good",
    );
    await done;
    assert.equal(await sw.entries.get("/library/")?.text(), "good");
  }
});
test("cache policy excludes chapter content, searches in URLs of assets, authenticated requests and byte ranges", () => {
  const { trigger } = simulate(async () => {
    throw Error("unexpected fetch");
  });
  for (const path of [
    "/library/api/read/123",
    "/library/thumbs/42.webp",
    "/_astro/a.js?secret=1",
    "https://elsewhere.test/",
    "/music/",
  ]) {
    assert.equal(trigger(path).answer, undefined);
  }
  for (const options of [
    { method: "POST" },
    { cache: "no-store" as const },
    { headers: { range: "bytes=0-2" } },
    { headers: { authorization: "test" } },
  ]) {
    assert.equal(trigger("/", options).answer, undefined);
  }
});
test("warming reuses the HTTP cache without fetching external or private URLs", async () => {
  const paths: string[] = [];
  const sw = simulate(async (req, opts) => {
    assert.equal(opts?.cache, "only-if-cached");
    assert.equal(opts?.mode, "same-origin");
    paths.push(String(req));
    return new Response("miss", { status: 504 });
  });
  let done: Promise<unknown> | undefined;
  sw.handlers.message({
    source: { url: origin + "/nav/?q=a" },
    data: {
      type: "warm",
      files: [
        "/_astro/app.js",
        "/_astro/app.js",
        "/elysia/A-card.webp?v=2",
        "//elsewhere.test/_astro/app.js",
        "/library/api/read/11",
      ],
    },
    waitUntil: (p: Promise<unknown>) => (done = p),
  });
  await done;
  assert.deepEqual(
    paths.sort(),
    ["/nav/", "/_astro/app.js", "/elysia/A-card.webp?v=2"].sort(),
  );
  assert.equal(sw.entries.size, 0);
});

test("inline only bounded, root-relative style assets", async () => {
  const link = '<link rel="stylesheet" href="/_astro/theme.test.css">';
  const html = "<head>" + link + "</head>";
  const valid = '.hero{background:url("/elysia/A-card.webp")}';
  assert.equal(
    await embedStyles(html, async () => valid),
    "<head><style data-page-theme>" + valid + "</style></head>",
  );
  for (const invalid of [
    "a{background:url(./tile.png)}",
    'a{content:"</style>"}',
    '@import "x";',
    "x".repeat(75001),
  ])
    assert.equal(await embedStyles(html, async () => invalid), html);
});

test("the first Night Line click needs no extra module request", async () => {
  const tag = '<script type="module" src="/_astro/Ride.test.js"></script>';
  const data = '<script type="application/json" id="ride">{"key":"train"}</script>';
  const code = 'document.querySelector("#start").onclick=()=>"$$";';
  const output = await embedRide(data + tag, async (file: string) => {
    assert.equal(file, "Ride.test.js");
    return code;
  });
  assert.equal(output, data + '<script type="module">' + code + "</script>");
  for (const invalid of ['import "./other.js"', '"</script>"', "a".repeat(8001)])
    await assert.rejects(embedRide(tag, async () => invalid));
});

test("tall phone wallpapers reuse a fresh response without caching other URLs", async () => {
  let count = 0;
  const sw = simulate(async () => {
    count++;
    return new Response("portrait", {
      headers: { "Content-Type": "image/avif", Date: new Date().toUTCString() },
    });
  });
  for (const id of "ABDE") {
    const file = "/elysia/fast/" + id + "-phone.avif";
    for (let i=0;i<2;i++) {
      const {answer,done} = sw.trigger(file);
      assert.equal(await (await answer)?.text(), "portrait");
      await done;
    }
    assert.equal(sw.trigger(file + "?q=private").answer, undefined);
  }
  assert.equal(count, 4);
});

test("visited feature pages are available offline without caching queries or arbitrary paths", async () => {
  let online = true;
  const sw = simulate(async () => {
    if (!online) throw Error("offline");
    return page("feature");
  });
  for (const path of [
    "/library/picks/",
    "/elysia/",
    "/weekly/",
    "/journal/",
    "/night-line/",
    "/collection/",
  ]) {
    online = true;
    await sw.trigger(path + "?q=private").done;
    assert.ok(!sw.entries.has(path));
    await sw.trigger(path).done;
    online = false;
    const { answer, done } = sw.trigger(path);
    assert.equal(await (await answer)?.text(), "feature");
    await done;
  }
  assert.equal(sw.trigger("/features/private.webp").answer, undefined);
  assert.equal(sw.trigger("/journal/private/").answer, undefined);
});

test("stale entry recovery preserves deep links and only reloads once on a confirmed removal", async () => {
  const script = compactBootstrap(
    "<script>(" + recoverStartup.toString() + ")();</script>",
  ).slice(8, -9);
  const original = origin + "/library/?type=recent&q=%E6%98%9F#read=book";
  async function run(status: number, edited = false, previous = false) {
    const page = new URL(original);
    if (previous) page.searchParams.set("_ui_retry", "1");
    const requests: string[] = [],
      actions: string[] = [],
      handlers: Record<string, Function> = {};
    const location = {
      href: page.href,
      replace: (url: string) => actions.push(url),
    };
    const context = {
      URL,
      location,
      history: {
        state: null,
        replaceState: (_: unknown, _title: string, url: URL) => {
          location.href = url.href;
        },
      },
      addEventListener: (key: string, fn: Function) => {
        handlers[key] = fn;
      },
      document: {
        body: { prepend: () => actions.push("prompt") },
        createElement: () => ({ style: {} }),
      },
      fetch: async (url: URL) => {
        requests.push(url.href);
        return { status };
      },
    };
    vm.runInNewContext(script, context);
    assert.deepEqual(requests, []);
    if (edited) handlers.input();
    await handlers.error({
      target: { matches: () => false, src: origin + "/image.png" },
    });
    await handlers.error({
      target: {
        matches: () => true,
        src: "https://third-party.test/_astro/old.js",
      },
    });
    assert.deepEqual(requests, []);
    for (let i = 0; i < 2; i++)
      await handlers.error({
        target: { matches: () => true, src: origin + "/_astro/old.js" },
      });
    assert.equal(requests.length, 1);
    assert.equal(location.href, original);
    return actions;
  }
  assert.deepEqual(await run(404), [original.replace("#", "&_ui_retry=1#")]);
  assert.deepEqual(await run(410, false, true), ["prompt"]);
  assert.deepEqual(await run(404, true), ["prompt"]);
  for (const status of [200, 403, 500, 503])
    assert.deepEqual(await run(status), []);
});
