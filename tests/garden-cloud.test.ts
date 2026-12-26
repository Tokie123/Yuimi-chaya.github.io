import test from "node:test";
import assert from "node:assert/strict";
import { capture, mergeCloud } from "../src/library/cloud.js";
import { exchange } from "../src/library/records.js";
const blank = () => capture({ getItem: () => null });
test("cloud preserves both shelves and deduplicates shared day totals on repeated sync", () => {
  const a = blank(),
    b = blank();
  a.library.stats = {
    "2026-01-01": {
      book: 40,
      anime: 0,
      hours: { "0": 40 },
      items: {
        "book:x:": { title: "x", kind: "book", seconds: 40, parts: { 0: 10 } },
      },
    },
  };
  b.library.stats = {
    "2026-01-01": {
      book: 80,
      anime: 0,
      hours: { "0": 80 },
      items: {
        "book:x:": { title: "x", kind: "book", seconds: 80, parts: { 0: 15 } },
      },
    },
  };
  a.profile.garden.pins = ["https://example.org/"];
  b.profile.garden.pins = ["https://example.com/"];
  a.settings["ely3-wall"] = "0";
  b.settings["ely3-wall"] = "3";
  const c = mergeCloud(a, b, true);
  assert.equal(c.library.stats["2026-01-01"].book, 80);
  assert.equal(c.profile.garden.pins.length, 2);
  assert.equal(c.settings["ely3-wall"], "3");
  assert.deepEqual(mergeCloud(c, b), c);
});
test("invalid snapshots do not write to the server", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_, o) => {
    calls.push(o.method);
    return new Response("{}", { headers: { etag: '"abc"' } });
  });
  await assert.rejects(
    exchange("https://example.invalid", "test", "demo", "garden.json", (data) =>
      mergeCloud(blank(), data),
    ),
  );
  assert.deepEqual(calls, ["GET"]);
});
test("two clients can create then merge a versioned WebDAV snapshot", async (t) => {
  let remote = "",
    rev = 0;
  t.mock.method(globalThis, "fetch", async (_, o) => {
    if (o.method === "GET")
      return remote
        ? new Response(remote, { headers: { etag: '"' + rev + '"' } })
        : new Response("", { status: 404 });
    assert.equal(
      o.headers[rev ? "If-Match" : "If-None-Match"],
      rev ? '"' + rev + '"' : "*",
    );
    remote = o.body;
    rev++;
    return new Response("");
  });
  const sync = (local) =>
    exchange("https://example.invalid", "test", "demo", "garden.json", (data) =>
      mergeCloud(local, data),
    );
  const a = blank(),
    b = blank();
  a.profile.garden.favorites = ["https://example.org/"];
  b.profile.history["book:b:"] = { saved: true, changed: 200 };
  await sync(a);
  const both = await sync(b);
  assert.equal(both.profile.garden.favorites.length, 1);
  assert.ok((await sync(a)).profile.history["book:b:"].saved);
});
