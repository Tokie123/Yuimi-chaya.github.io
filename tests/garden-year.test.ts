import test from "node:test";
import assert from "node:assert/strict";
import { yearData } from "../src/library/annual.js";
import { parseLrc } from "../src/library/timed-lines.js";
test("the annual garden counts unique works, preserves local streaks, and excludes other years", () => {
  const row = {
    anime: 17,
    book: 29,
    items: { "book:a:": { title: "甲", kind: "book", parts: { 2: 22 } } },
    hours: { "13": 46 },
  };
  const a = yearData(
    { "2025-12-31": row, "2026-01-01": row, "2026-02-01": row },
    {},
    { "anime:x:": { status: "看过" } },
    ["2026-1-2", "2026-1-1"],
    "2026",
    true,
  );
  assert.equal(a.days, 3);
  assert.equal(a.read, 58);
  assert.equal(a.watch, 34);
  assert.equal(a.books.length, 1);
  assert.equal(a.hour, 13);
  assert.equal(a.awards[1][1], 3);
  assert.equal(a.awards[3][1], 1);
});
test("timed text accepts multiple timestamps, ignores metadata, applies offset", () => {
  assert.deepEqual(
    parseLrc("[offset:100]\n[00:01.10][01:00.10]测试\n[00:78.5]末尾").map(
      (x) => x.at,
    ),
    [1, 60],
  );
});
