import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { sites, sections, artNotes } from "../src/features/shelf.js";
import {
  storageKey,
  changeMonth,
  parseNotes,
  importNotes,
  recap,
  validDate,
} from "../src/features/notebook.js";
import { featuredIssue, weekDate } from "../src/features/week.js";
const issues = JSON.parse(fs.readFileSync("src/features/issues.json", "utf8"));

test("cabinet sections have distinct stable keys and map to site or art", () => {
  const ids = new Set<string>();
  assert.equal(sections.length, 6);
  for (const [slug, name, title, keys] of sections) {
    assert.ok(slug && name && title);
    for (const id of keys.split(" ")) {
      assert.ok(!ids.has(id));
      ids.add(id);
      if (slug === "walls") {
        for (const tail of [".webp", "-card.webp", "-mobile.webp"])
          assert.ok(fs.existsSync("public/elysia/" + id + tail));
      } else if (slug === "artists")
        assert.ok(
          artNotes.some(([key]) => id === "artist-" + key.toLowerCase()),
        );
      else {
        const [label, url, tag, note] = sites[id as keyof typeof sites];
        assert.ok(label && tag && note.length > 18);
        assert.match(url, /^(https:\/\/|\/games\/)/);
      }
    }
  }
  assert.equal(ids.size, 30);
});

test("weekly issues have usable anchors, different destinations and writing prompts", () => {
  assert.equal(issues.length, 12);
  const ids = new Set();
  for (const { id, left, right, local, task } of issues) {
    assert.match(id, /^[a-z]+$/);
    assert.ok(!ids.has(id));
    ids.add(id);
    for (const [key, desc] of [left, right]) {
      assert.ok(desc.length > 10);
      assert.equal(
        new URL(sites[key as keyof typeof sites][1]).protocol,
        "https:",
      );
    }
    assert.notEqual(left[0], right[0]);
    assert.match(local[0], /^\/[^/]/);
    assert.ok(task.length > 10);
  }
});

test("recommendation changes on Mondays at midnight in China, including the new year", () => {
  const t = Date.parse("2027-01-03T16:00:00Z");
  assert.equal(weekDate(t - 1), "2026-12-28");
  assert.equal(weekDate(t), "2027-01-04");
  assert.equal(featuredIssue(t - 1, 12), 0);
  assert.equal(featuredIssue(t, 12), 1);
  assert.equal(featuredIssue(t + 11 * 604800000, 12), 0);
});

const row = { date: "2026-12-30", id: "x-1", kind: "读书", body: "一封信" };
test("month navigation and local dates handle short months and leap years", () => {
  assert.equal(changeMonth("2026-12", 1), "2027-01");
  assert.equal(changeMonth("2026-01", -1), "2025-12");
  assert.equal(validDate("2024-02-29"), true);
  for (const date of ["2026-02-29", "2026-11-31", "2026-5-05", "", null])
    assert.equal(validDate(date), false);
});

test("new notes merge without replacement, duplicate import is harmless", () => {
  const file = JSON.stringify({
    format: storageKey,
    notes: [
      { ...row, body: "旧版" },
      { ...row, id: "x-2" },
    ],
  });
  const merged = importNotes([row], file);
  assert.equal(merged[0].body, "一封信");
  assert.equal(merged.length, 2);
  assert.deepEqual(importNotes(merged, file), merged);
});
test("invalid imports are rejected in full before writing", () => {
  for (const bad of [
    { id: "" },
    { body: "   " },
    { kind: "未知" },
    { date: "2026-02-30" },
    { body: "x".repeat(501) },
    { date: true },
  ]) {
    assert.throws(() =>
      parseNotes(JSON.stringify([row, { ...row, id: "x-2", ...bad }])),
    );
  }
  assert.throws(() => parseNotes(JSON.stringify([row, row])));
  for (const file of ["", "{}", '{"format":"test","notes":[]}'])
    assert.throws(() => importNotes([row], file));
});
test("monthly notebook reads saved library activity without writing to it", () => {
  const stats = {
    "2026-11-30": { book: 88, items: {} },
    "2026-12-16": {
      book: 120,
      anime: 70,
      items: {
        "book:a": { kind: "book", title: "夜行线", seconds: 120 },
        "anime:b": {
          kind: "anime",
          title: "夏日口袋",
          seconds: 70,
          parts: { 2: 1 },
        },
      },
    },
    "2026-12-17": { items: null, book: -1 },
  };
  const saved = JSON.stringify(stats);
  const report = recap(
    stats,
    { "2026-12": { "anime:b": { title: "夏日口袋", kind: "anime" } } },
    "2026-12",
  );
  assert.equal(report.book, 120);
  assert.equal(report.shows.length, 1);
  assert.equal(report.likes.length, 1);
  assert.equal(report.books[0].title, "夜行线");
  assert.equal(JSON.stringify(stats), saved);
});
