import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeBackup, restoreBackup } from "../src/library/portable.js";
import {
  splitIndex,
  neededBuckets,
  bucket,
} from "../src/library/search-shards.js";
import { normalize, workKey } from "../src/library/catalog.js";
import { readFileSync } from "node:fs";

const data = {
  format: "lyrain-personal-1",
  garden: {
    favorites: ["https://example.org/", "/games/"],
    pins: ["https://example.org/"],
    recent: ["https://example.org/"],
    custom: [{ name: "示例", url: "https://example.org/", desc: "工具" }],
  },
  history: { "book:封神演义:": { saved: true, changed: 13 } },
};
function memory(fail = "") {
  const rows = new Map<string, string>();
  return {
    rows,
    getItem: (k: string) => rows.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === fail) throw Error("quota");
      rows.set(k, v);
    },
    removeItem: (k: string) => rows.delete(k),
  };
}
test("navigation and library merge is idempotent, ordered and protects newer local records", () => {
  const storage = memory();
  storage.setItem("lyrain-garden-pins", JSON.stringify(["/games/"]));
  storage.setItem(
    "lyrain-library-history",
    JSON.stringify({ "book:封神演义:": { changed: 16, saved: false } }),
  );
  for (let n = 0; n < 2; n++) restoreBackup(storage, data);
  assert.deepEqual(JSON.parse(storage.getItem("lyrain-garden-pins")!), [
    "/games/",
    "https://example.org/",
  ]);
  assert.equal(JSON.parse(storage.getItem("lyrain-garden-custom")!).length, 1);
  assert.equal(
    JSON.parse(storage.getItem("lyrain-library-history")!)["book:封神演义:"]
      .saved,
    false,
  );
});
test("untrusted links and malformed backups are rejected before any writes", () => {
  for (const k of ["pins", "favorites", "custom", "recent"]) {
    const storage = memory();
    assert.throws(() =>
      restoreBackup(storage, {
        ...data,
        garden: { ...data.garden, [k]: ["javascript:alert(0)"] },
      }),
    );
    assert.equal(storage.rows.size, 0);
  }
  assert.throws(() => normalizeBackup({ ...data, history: { bad: {} } }));
  assert.throws(() => normalizeBackup({ format: "unexpected" }));
});
test("storage errors undo partial writes and legacy records leave navigation intact", () => {
  const storage = memory("lyrain-garden-pins");
  assert.throws(() => restoreBackup(storage, data));
  assert.equal(storage.rows.size, 0);
  restoreBackup(storage, { format: "lyrain-history-1", history: data.history });
  assert.equal(storage.rows.size, 1);
});
test("all known works remain discoverable by title, author, type and history", () => {
  const shows = JSON.parse(readFileSync("public/library/shows.json", "utf8"));
  const source = {
    books: [
      ["封神演义", "许仲琳", 1],
      ["短篇", "例子", 0],
    ],
    anime: shows.map((s: any) => [s.title, s.year || ""]),
  };
  const { chunks, lookup } = splitIndex(source);
  assert.equal(chunks.flat().length, shows.length + 2);
  const id = workKey("book", "封神演义", "");
  for (const query of ["封神", "许仲琳", "站内全文", "小说"])
    assert.ok(neededBuckets(lookup, [query]).includes(bucket(id)));
  assert.deepEqual(neededBuckets(undefined, [], [id, id]), [bucket(id)]);
  for (const [name, year] of source.anime)
    assert.ok(
      neededBuckets(lookup, [normalize(name)]).includes(
        bucket(workKey("anime", name, year)),
      ),
    );
});
