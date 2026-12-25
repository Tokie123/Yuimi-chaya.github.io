import assert from "node:assert/strict";
import test from "node:test";
import {
  dayKey,
  addActivity,
  monthReport,
  rankToday,
  coverLight,
  durationLabel,
} from "../src/library/moments.js";

test("monthly cards preserve earlier stats, deduplicate episodes and separate local months", () => {
  const stats = {
    "2025-12-30": {
      book: 123,
      anime: 45,
      items: { x: { kind: "anime", title: "A", parts: { 1: 1 } } },
      hours: {},
    },
  };
  const work = { kind: "anime", key: "x", title: "A" };
  const dec = new Date(2025, 11, 31, 23, 59, 58);
  const jan = new Date(2026, 0, 1, 0, 0, 3);
  assert.equal(dayKey(jan), "2026-01-01");
  addActivity(stats, dec, work, 1, 2, 1);
  addActivity(stats, dec, work, 2, 5, 1);
  addActivity(stats, jan, work, 3, 3, 1);
  const likes = { "2025-12": { b: { kind: "book", title: "B" } } };
  const recap = monthReport(stats, likes, "2025-12");
  assert.equal(recap.episodes, 2);
  assert.equal(recap.shows.length, 1);
  assert.equal(recap.shows[0].days, 2);
  assert.equal(recap.book, 123);
  assert.equal(recap.anime, 52);
  assert.equal(recap.likes[0].title, "B");
  const next = monthReport(stats, likes, "2026-01");
  assert.equal(next.likes.length, 0);
  assert.equal(next.anime, 3);
  assert.equal(durationLabel(3661), "1 小时 1 分");
});
test("book rereads accumulate time with the furthest progress retained", () => {
  const stats = {};
  const now = new Date(2026, 1, 1);
  const book = { kind: "book", title: "B", key: "b" };
  addActivity(stats, now, book, 5, 1.25, 20);
  addActivity(stats, now, book, 5, 2.75, 11);
  assert.equal(stats[dayKey(now)].items.b.parts[5], 20);
  assert.equal(monthReport(stats, {}, "2026-02").books[0].seconds, 4);
});
const anime = (key: string, tag = "奇幻") => ({
  kind: "anime",
  recordKey: key,
  title: key,
  id: key,
  tags: [tag],
  score: 7,
});
test("recommendations use completed works as signals, skip unavailable, watched and muted titles, respect interests", () => {
  const items = [
    anime("old"),
    anime("dropped"),
    anime("hidden"),
    anime("broken"),
    anime("similar"),
    anime("similar"),
    anime("other", "音乐"),
    anime("played"),
  ];
  const status = {
    old: { status: "看过" },
    dropped: { status: "弃番" },
    played: { at: 123 },
  };
  const pick = (tags: string[]) =>
    rankToday(
      items,
      (i) => status[i.recordKey] || {},
      "2026-03-11",
      tags,
      new Set(["hidden"]),
      (i) => i.id !== "broken",
    );
  const rows = pick([]);
  assert.deepEqual(rows, pick([]));
  assert.equal(rows.length, 2);
  assert.match(rows.find((r) => r.item.id === "similar").why, /old/);
  assert.deepEqual(
    pick(["音乐"]).map((r) => r.item.id),
    ["other"],
  );
  assert.equal(pick(["战斗"]).length, 0);
});
test("daily picks work on a fresh browser and prioritize an unwatched favorite", () => {
  const items = [anime("a"), anime("b", "音乐")];
  const pick = (saved) =>
    rankToday(
      items,
      (i) => ({ saved: saved && i.id === "b" }),
      "2026-03-01",
      [],
      new Set(),
      () => true,
    );
  assert.equal(pick(false).length, 2);
  assert.equal(pick(true)[0].item.id, "b");
  assert.match(pick(true)[0].why, /收藏/);
});
test("ambient palette ignores transparent or neutral covers, retains two prominent hues", () => {
  assert.equal(coverLight([125, 125, 125, 255, 255, 0, 0, 0]), null);
  assert.deepEqual(
    coverLight([255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255]),
    ["241 22 22", "22 22 241"],
  );
});
