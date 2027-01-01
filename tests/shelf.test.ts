import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workKey } from "../src/library/catalog.js";
import {
  catalogParts,
  inCatalogOrder,
  partFor,
  splitCatalog,
  packCatalog,
  unpackCatalog,
} from "../src/library/catalog-parts.js";
import {
  shelfDay,
  shelfProgress,
  shelfSettings,
  sortShelf,
} from "../src/library/shelf-data.js";
import {
  normalizeBackup,
  restoreBackup,
  snapshot,
} from "../src/library/portable.js";
import {
  quickMatches,
  searchKey,
  words,
} from "../src/themes/fuyukawa-kagari/elysia/garden-data.js";

test("an exact quick link beats a pinned description, aliases precede loose results, URLs are unique", () => {
  const mk = (name: string, url: string) => ({
    url,
    name,
    text: searchKey(name, "找画师", url),
  });
  const pinned = mk("工具", "https://example.net/"),
    target = mk("pixiv", "https://www.pixiv.net/");
  const exact = mk("画师", "https://example.com/");
  const rows = [pinned, target, pinned, exact];
  assert.deepEqual(quickMatches(rows, words("画师"), [pinned.url], new Set()), [
    exact,
    target,
    pinned,
  ]);
  assert.deepEqual(quickMatches(rows, [], [], new Set()), []);
  assert.equal(
    quickMatches(rows, words("ＰＩＸＩＶ．ＮＥＴ"), [], new Set())[0],
    target,
  );
  assert.equal(rows[0], pinned);
});
test("each catalog entry can be located by its history key and reassembled in its published order", () => {
  const shows = JSON.parse(readFileSync("public/library/shows.json", "utf8"));
  const parts = splitCatalog(shows);
  const versions = parts.map(() => "v1");
  for (const [i, rows] of parts.entries()) {
    assert.ok(rows.length > 0);
    assert.deepEqual(
      unpackCatalog(JSON.parse(JSON.stringify(packCatalog(rows)))),
      rows,
    );
    for (const s of rows)
      assert.equal(partFor(workKey("anime", s.title, s.year)), i);
  }
  assert.deepEqual(
    inCatalogOrder(parts).map(({ ordinal, ...s }) => s),
    shows,
  );
  const id = workKey("anime", shows[51].title, shows[51].year);
  assert.deepEqual(catalogParts(versions, [id, id]), [partFor(id)]);
  for (const requested of [undefined, [], ["anime:bgm:1"]])
    assert.equal(catalogParts(versions, requested).length, parts.length);
  assert.equal(catalogParts(null, [id]).length, parts.length);
});
test("book positions use chapter fractions and anime positions use seconds, including watched episodes", () => {
  const anime = { kind: "anime", size: 12 },
    book = { kind: "book", size: 3 };
  assert.equal(shelfProgress(book, { at: 5, index: 1, pos: 0.5 }).value, 0.5);
  const row = { at: 2, label: "第 2 集", index: 1, pos: 63, duration: 126 };
  assert.equal(shelfProgress(anime, row).label, "第 2 集 · 01:03");
  assert.equal(shelfProgress(anime, row).value, 1.5 / 12);
  assert.equal(shelfProgress(anime, row, true).value, 2 / 12);
  assert.equal(shelfProgress(book, { status: "读完" }).value, 1);
  assert.equal(shelfProgress(book, { at: 1, status: "弃读" }).state, "暂放");
  assert.equal(shelfProgress(anime, { saved: true }).state, "待开始");
  assert.equal(shelfProgress(book, { at: 1, pos: 38, total: 1 }).value, 1);
  assert.equal(shelfProgress(anime, { at: 1, pos: 39 }).value, 0);
});
test("recent headings respect calendar boundaries and ignore shelf pin order", () => {
  const now = new Date(2026, 0, 1, 0, 0, 1);
  assert.equal(shelfDay(now.getTime(), now), "今天");
  assert.equal(shelfDay(new Date(2025, 11, 31, 0, 1).getTime(), now), "昨天");
  assert.match(shelfDay(new Date(2025, 11, 29).getTime(), now), /2025/);
  const a = { id: "a", row: { at: 20 }, value: 0.2 },
    b = { id: "b", row: { at: 9 }, value: 0.3 };
  const pins = new Set(["b"]);
  assert.deepEqual(sortShelf([a, b], pins, "", false), [b, a]);
  assert.deepEqual(sortShelf([a, b], pins, "", true), [a, b]);
  assert.deepEqual(sortShelf([a, b], new Set(), "progress", false), [b, a]);
});
test("an explicit backup merges folder membership idempotently without overwriting local display settings", () => {
  const key = "lyrain-library-shelves-v1",
    a = "book:书:",
    b = "anime:番:2023";
  const rows = new Map([
    [
      key,
      JSON.stringify({ list: false, folders: [["周末", [a]]], pinned: [b] }),
    ],
  ]);
  const storage = {
    getItem: (k: string) => rows.get(k) ?? null,
    setItem: (k: string, v: string) => rows.set(k, v),
    removeItem: (k: string) => rows.delete(k),
  };
  const data = snapshot(storage, true);
  assert.equal(Object.hasOwn(snapshot(storage), "shelves"), false);
  rows.set(
    key,
    JSON.stringify({ list: true, folders: [["周末", [b]]], pinned: [a] }),
  );
  for (let i = 0; i < 2; i++) restoreBackup(storage, data);
  const actual = shelfSettings(JSON.parse(rows.get(key)!));
  assert.deepEqual(actual.folders.get("周末"), [b, a]);
  assert.deepEqual([...actual.pinned], [a, b]);
  assert.equal(actual.list, true);
  assert.throws(() =>
    normalizeBackup({
      ...data,
      shelves: { list: true, pinned: [], folders: [["x", ["bad"]]] },
    }),
  );
  assert.equal(rows.size, 1);
});
test("shelf preferences tolerate malformed local values and keep folder names as data", () => {
  const settings = shelfSettings({
    folders: [["__proto__", ["book:a:", "book:a:", "bad"]], null, {}],
    pinned: true,
  });
  assert.deepEqual(settings.folders.get("__proto__"), ["book:a:"]);
  assert.equal(settings.pinned.size, 0);
  assert.equal(shelfSettings(null).list, true);
});
