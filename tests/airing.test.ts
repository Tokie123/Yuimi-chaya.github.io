import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  calendarLookup,
  combineRoutes,
  releaseKey,
} from "../src/library/airing.js";
import { programMatch, searchPrograms } from "../workers/reader/programs.js";
import { indexPrograms } from "../scripts/airing.mjs";

const read = (file: string) =>
  JSON.parse(readFileSync("public/library/" + file + ".json", "utf8"));
const days = read("schedule").flat();
const shows = read("shows").map((i: any) => ({ ...i, kind: "anime" }));
const row = (id: number) => days.find(([n]: number[]) => n === id);
const urls = (n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      "第" +
      (i + 1) +
      "集$https://vip.ffzy-plays.com/" +
      (i + 1) +
      "/index.m3u8",
  ).join("#");
const entry = (name: string, n = 2, year = "2026") => ({
  vod_name: name,
  vod_play_url: urls(n),
  vod_year: year,
  type_name: "国产动漫",
});

test("Airing lookup handles different title forms without guessing a sequel or remake", () => {
  assert.equal(releaseKey("作品 第十一季"), releaseKey("作品 Season 11"));
  assert.equal(releaseKey("第2部分"), releaseKey("Part 02"));
  assert.notEqual(releaseKey("作品第二季"), releaseKey("作品 第2部分"));
  const lookup = calendarLookup([
    { kind: "anime", title: "大王饶命3", year: "2026" },
  ]);
  assert.equal(lookup(...row(507820)).title, "大王饶命3");
  assert.equal(lookup(1, "大王饶命3", { date: "2025-09-01" }), undefined);
  const wrong = calendarLookup([{ kind: "anime", id: 42, title: "青蛙军曹☆" }]);
  assert.equal(wrong(...row(617273)), undefined);
  const uncertain = calendarLookup([
    { kind: "anime", title: "A" },
    { kind: "anime", title: "A!" },
  ]);
  assert.equal(uncertain(3, "A"), undefined);
});
test("Snapshot has real routes, separate site links and accurately labelled official episodes", () => {
  const resolve = calendarLookup(shows);
  const items = days.map((r: any) => resolve(...r)).filter(Boolean);
  assert.ok(items.filter((i: any) => i.sources.length).length >= 82);
  for (const id of [507820, 513878, 589775, 664395, 712000, 701310, 538631]) {
    const i = resolve(...row(id));
    assert.ok(i.size > 0 && read("routes-" + (i.index % 96))[i.index].length);
  }
  assert.ok(!resolve(...row(688797))?.sites?.aafun);
  for (const item of items) {
    for (const source of Object.keys(item.sites || {})) {
      assert.ok(item.siteEpisodes[source] > 0);
    }
  }
  assert.equal(row(709326)[2].official[0][1], "KuZNXAUGqYQ");
  for (const [, , meta] of days)
    for (const [label, id] of meta.official || []) {
      assert.match(id, /^[\w-]{11}$/);
      assert.ok(label.trim());
    }
});
test("Continuous lists start at the verified episode and do not cross into the next cour", () => {
  for (const [id, title, year, start, limit] of [
    [712000, "牧神记", "2024", 105, 26],
    [664395, "钻石王牌第四季", "2026", 14, 12],
    [664389, "夜樱家的大作战第2季", "2026", 13, 12],
  ] as const) {
    const parts = programMatch(
      "非凡",
      entry(title, start + limit + 1, year),
      row(id),
    );
    assert.equal(parts.length, limit);
    assert.deepEqual(parts[0], [
      "第1集",
      "https://vip.ffzy-plays.com/" + start + "/index.m3u8",
    ]);
    assert.equal(
      programMatch("非凡", entry(title, start - 1, year), row(id)),
      undefined,
    );
  }
});
test("Lookup rejects the wrong work, season, untrusted hosts and non-animation results", () => {
  const r = row(507820),
    v = entry("大王饶命3");
  for (const bad of [
    entry("大王饶命"),
    entry("大王饶命2"),
    { ...v, type_name: "短剧" },
    {
      ...v,
      vod_play_url: v.vod_play_url.replaceAll("ffzy-plays.com", "example.com"),
    },
    { ...v, vod_play_url: urls(3).replace("第2集", "第8集") },
  ])
    assert.equal(programMatch("非凡", bad, r), undefined);
  assert.equal(
    programMatch("非凡", entry("药屋少女的呢喃第三季"), row(707667)),
    undefined,
  );
});
test("Remote failure, no match and a valid result remain distinct", async () => {
  const result = await searchPrograms(row(507820), async (url: string) => {
    if (url.includes("moduapi")) throw Error();
    return Response.json({
      list: url.includes("ffzyapi") ? [entry("大王饶命3")] : [],
    });
  });
  const results = Object.fromEntries(result);
  assert.equal(results["非凡"].length, 2);
  assert.deepEqual(results["电影天堂"], []);
  assert.equal(results["魔都"], null);
  const saved = [
    ["非凡", programMatch("非凡", entry("大王饶命3", 3), row(507820))],
  ];
  assert.deepEqual(combineRoutes(saved, result, ["非凡", "电影天堂"]), saved);
  assert.deepEqual(combineRoutes([], result, ["电影天堂"]), []);
});
test("Batch ingestion adds a missing title once and preserves it if a fresh listing is incomplete", () => {
  let collection: any[] = [{ index: 0, id: 1 }];
  const files: Record<string, any> = {};
  const sync = (num: number) =>
    indexPrograms({
      shows: collection,
      days: [[row(507820)]],
      entries: { 非凡: [entry("大王饶命3", num)] },
      read: (k: string) => files[k] || {},
      write: (k: string, v: any) => {
        files[k] = v;
      },
    });
  assert.equal(sync(3), 1);
  assert.equal(sync(2), 0);
  assert.equal(sync(4), 1);
  assert.equal(collection.length, 2);
  assert.equal(collection[1].size, 4);
  assert.equal(files["routes-1"][1][0][1].length, 4);
});
