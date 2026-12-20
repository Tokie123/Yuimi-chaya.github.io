import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  calendarRows,
  eligible,
  chinaDay,
  orderDay,
} from "../src/library/catalog.js";
import { directoryRows } from "../workers/reader/index.js";
import { script } from "../workers/reader/bundle.mjs";

const listing = (name: string) =>
  JSON.parse(readFileSync("public/library/" + name + ".json", "utf8"));
test("Threshold is inclusive, counts distinct titles and cannot be padded with duplicate routes", () => {
  const shows = Array.from({ length: 500 }, (_, i) => ({
    title: "Title " + i,
    sources: ["large", ...(i ? ["small"] : [])],
  }));
  const books = shows.map((v, i) => ({
    title: v.title,
    name: i ? "book" : "other",
  }));
  assert.deepEqual(eligible([...shows, shows[1]], books, []), { large: 500 });
});
test("Retained streaming routes and link indexes contain at least 500 distinct works each", () => {
  const shows = listing("shows"),
    books = [...listing("web"), ...listing("extra-books")];
  const names = eligible(shows, books, listing("aozora"));
  for (const s of shows) {
    for (const n of [...s.sources, ...Object.keys(s.sites || {})])
      assert.ok(names[n] >= 500, n);
    for (const [id, title] of Object.values(s.sites || {}) as string[][]) {
      assert.match(id, /^\d+$/);
      assert.ok(title.trim());
    }
  }
  for (const name of [
    "DM84",
    "aafun",
    "无尽",
    "最大",
    "菠萝包 SF",
    "Linovelib",
    "17K 小说网",
    "古文岛",
  ])
    assert.ok(names[name] >= 500, name);
  assert.ok(!names["豪华"] && !names["番茄小说"]);
  assert.equal(
    shows.find((i: { id: number }) => i.id === 554779).sites.DM84[0],
    "6290",
  );
});
test("Schedule updates retain known posters and all days can render before requests", () => {
  const days = listing("schedule");
  for (const day of days) {
    assert.ok(day.some(([, , meta]: any[]) => meta.cover));
    for (const [, , meta] of day)
      if (meta.cover)
        assert.ok(readFileSync("public" + meta.cover).length > 1000);
  }
  const [id, title, meta] = days.flat().find((d: any[]) => d[2].cover);
  const fresh = calendarRows(
    days.map(() => ({
      items: [{ id, name_cn: title, rating: { total: 4, score: 7 } }],
    })),
    days,
  );
  assert.equal(fresh[0][0][2].cover, meta.cover);
  assert.equal(fresh[1][0][2].score, 7);
  assert.equal(calendarRows([], days), days);
  assert.equal(chinaDay(Date.parse("2026-12-20T16:00:00Z")), 0);
});
test("Calendar ordering and saved status filters do not change original order", () => {
  const day = [
    [1, "a", { score: 6, count: 88 }],
    [2, "b", { score: 8, count: 21 }],
  ];
  const state = (id: number) => ({ status: id === 1 ? "弃番" : "看过" });
  assert.equal(orderDay(day, { order: "score" }, state)[0].id, 2);
  assert.equal(orderDay(day, { order: "count" }, state)[0].id, 1);
  assert.equal(orderDay(day, { dropped: true }, state)[0].id, 2);
  assert.equal(orderDay(day, { done: true }, state)[0].id, 1);
  assert.equal(day[0][0], 1);
});
test("On-demand catalogs are fixed to the selected book, ignore VIP and unrelated links", () => {
  assert.ok(!script.includes("/*MANIFEST*/"));
  const rows = directoryRows(
    "https://book.sfacg.com/Novel/123/",
    '<a href="/Novel/123/2/3/" title="序章" class=""></a><a href="/Novel/123/2/4/" title="VIP章节" class=""></a><a href="/Novel/124/2/3/" title="他书" class=""></a>',
  );
  assert.deepEqual(rows, [["序章", "https://book.sfacg.com/Novel/123/2/3/"]]);
  assert.deepEqual(
    directoryRows("https://example.org", '<a href="/novel/1/3.html">序</a>'),
    [],
  );
});
