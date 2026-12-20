import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogKey } from "../src/library/airing.js";
import { sameEpisode } from "../src/library/connections.js";
import {
  episodeRanges,
  episodeKey,
  updateEpisodeLog,
  roadsFor,
  initialSelection,
  externalLinks,
  timeLabel,
} from "../src/library/playback.js";
import { mergeRecords, pack } from "../src/library/records.js";

const source = {
  sources: ["甲", "乙"],
  episodeRoutes: [
    [
      "甲",
      [
        ["第01集", "a"],
        ["特别篇", "s"],
        ["第02集", "b"],
      ],
    ],
    [
      "乙",
      [
        ["EP1", "c"],
        ["第2話", "d"],
      ],
    ],
  ],
  sites: { DM84: ["6290", "番剧"], aafun: ["3287", "番剧"] },
  siteEpisodes: { DM84: 2 },
};
const roads = roadsFor(source, new Set());
test("Following an unwatched show does not invalidate a history backup", () => {
  const favorite = { saved: true, changed: 123 };
  const synced = mergeRecords(
    {},
    JSON.parse(pack({ "anime:series": favorite })),
  )["anime:series"];
  assert.equal(synced.at, 0);
  assert.equal(synced.saved, true);
});
test("Only direct and embedded episodes enter the player", () => {
  assert.deepEqual(
    roads.map((r) => r.kind),
    ["direct", "direct", "embed"],
  );
  assert.match(roads[2].parts[1].frame, /6290-1-2\.html$/);
  assert.equal(externalLinks(source, new Set()).length, 2);
  const disabled = new Set(["甲", "乙", "DM84"]);
  assert.deepEqual(roadsFor(source, disabled), []);
  assert.equal(externalLinks(source, disabled).length, 1);
  assert.equal(initialSelection([]), null);
  assert.equal(
    roadsFor({ ...source, official: [["PV", "invalid"]] }, disabled).length,
    0,
  );
  assert.equal(
    roadsFor({ ...source, official: [["HD", "KuZNXAUGqYQ"]] }, disabled)[0]
      .kind,
    "official",
  );
});
test("Selecting a new route retains episode and time even with specials", () => {
  const resume = { label: "第２话", source: "甲", pos: 240, index: 2 };
  const choice = initialSelection(roads, resume, "乙");
  assert.equal(choice.index, 1);
  assert.equal(choice.road.name, "乙");
  assert.equal(choice.pos, 240);
  assert.equal(initialSelection(roads, resume, "DM84").pos, 0);
  assert.equal(
    initialSelection(roads, { label: "特别篇" }, "乙").road.name,
    "甲",
  );
  assert.equal(initialSelection(roads, { label: "第13集" }).missing, true);
  assert.equal(sameEpisode(roads[0].parts, "SP02"), -1);
  assert.equal(episodeKey("ＥＰ.０２"), episodeKey("第2話"));
});
test("Long shows page through all episodes in bounded groups", () => {
  for (const n of [1, 50, 51, 300, 301, 1283]) {
    const groups = episodeRanges(n);
    assert.equal(groups[0].start, 0);
    assert.equal(groups.at(-1).end, n);
    assert.equal(groups.length, Math.ceil(n / (n > 300 ? 100 : 50)));
    groups.forEach(({ start, end }, i) => {
      assert.ok(end > start && end - start <= 100);
      if (i) assert.equal(groups[i - 1].end, start);
    });
  }
});
test("Episode history is bounded, portable and validates imported positions", () => {
  let log = {};
  for (let i = 1; i <= 161; i++)
    log = updateEpisodeLog(log, "第" + i + "集", i + 0.1);
  log = updateEpisodeLog(log, "EP160", 160, true);
  assert.equal(Object.keys(log).length, 150);
  assert.equal(timeLabel(161), "2:41");
  const item = {
    label: "EP161",
    source: "乙",
    pos: 161,
    index: 160,
    at: 42,
    episodeLog: { ...log, bad: -60 },
  };
  assert.deepEqual(
    mergeRecords({}, JSON.parse(pack({ "anime:test": item })))["anime:test"]
      .episodeLog,
    log,
  );
  assert.equal(log["ep:160"], -1);
  assert.equal(log["ep:161"], 161);
});
test("On-demand search keys are stable across reordering and unambiguous", () => {
  const rows = JSON.parse(readFileSync("public/library/shows.json", "utf8"));
  const keys = new Map();
  for (const row of rows) {
    const k = catalogKey(row);
    assert.match(k, /^c[0-9a-f]{1,8}$/);
    assert.equal(k, catalogKey({ ...row, index: 99 }));
    const id = row.title + "|" + row.year;
    if (keys.has(k)) assert.equal(keys.get(k), id);
    keys.set(k, id);
  }
  assert.equal(catalogKey({ title: "自定义", year: "2023" }), null);
  assert.ok(keys.size > 4000);
});
