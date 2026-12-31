import assert from "node:assert/strict";
import { test } from "node:test";
import { letters } from "../src/features/letters.js";
import {
  letterNumber,
  todayNumber,
  turnLetter,
  letterLink,
  matches,
  letterStars,
} from "../src/features/letter-state.js";
import { wrapNote } from "../src/features/postcard.js";
import { toggleSaved, parseHistory } from "../src/features/watchlist-state.js";
import { mergeRecords } from "../src/library/records.js";

test("flower links identify one of the 31 letters and contain no personal text", () => {
  for (let i = 1; i <= letters.length; i++) {
    const link = new URL(
      letterLink("https://lyrain.cn/elysia/?name=private#album", i),
    );
    assert.equal(link.pathname, "/elysia/");
    assert.equal(link.hash, "#letter");
    assert.equal(link.search, "?flower=" + i);
    assert.equal(letterNumber(link.searchParams.get("flower")), i);
  }
  for (const bad of [
    null,
    "0",
    "32",
    "2.1",
    "1e1",
    "-1",
    "🐾",
    "3abc",
    "",
    "0x8",
  ])
    assert.equal(letterNumber(bad), null);
});
test("the daily letter follows local midnight, turning wraps in both directions", () => {
  const night = todayNumber(new Date(2026, 11, 31, 23, 59));
  assert.equal(turnLetter(night, 1), todayNumber(new Date(2027, 0, 1, 0, 1)));
  assert.equal(turnLetter(31, 1), 1);
  assert.equal(turnLetter(1, -1), 31);
  assert.equal(todayNumber(new Date(1969, 11, 31)), 31);
});
test("letter collection ignores unknown numbers and searches the body", () => {
  assert.deepEqual([...letterStars('[1,1,"2",7,42,0,31,null]')], [1, 7, 31]);
  assert.throws(() => letterStars("{}"));
  const first = letters[0].join(" ");
  assert.ok(matches(first, "洋桔梗　纸飞机"));
  assert.ok(!matches(first, "洋桔梗　小雏菊"));
});
test("each note fits the postcard at full Chinese character width", () => {
  for (const [flower, , note] of letters) {
    const lines = wrapNote(note, (s: string) => [...s].length * 44, 809);
    assert.equal(lines.join(""), note);
    assert.ok(lines.length <= 4, flower);
    assert.ok(
      lines.every((l: string) => !/^[，。？、！；：」”）》…]/.test(l)),
      flower,
    );
  }
});
test("theme list favorites survive library export without inventing play time", () => {
  const key = "anime:夏日口袋:2025";
  const history = toggleSaved({}, key, "夏日口袋", 100);
  const merged = mergeRecords({}, { format: "lyrain-history-1", history });
  assert.equal(merged[key].at, 0);
  assert.equal(merged[key].status, "想看");
  assert.equal(merged[key].saved, true);
});
test("editing a bookmark retains progress, playback data and other works", () => {
  const key = "anime:夏日口袋:2025";
  const info = {
    at: 1024,
    pos: 220,
    index: 5,
    episodeLog: { "ep:10": 13 },
    source: "本地",
    label: "第六集",
    status: "在看",
  };
  const other = { saved: true };
  const original = { [key]: info, other };
  const newer = toggleSaved(original, key, "夏日口袋", 3000);
  assert.deepEqual(newer[key], {
    ...info,
    title: "夏日口袋",
    saved: true,
    changed: 3000,
  });
  const removed = toggleSaved(newer, key, "夏日口袋", 3200);
  assert.equal(removed[key].saved, false);
  assert.equal(removed[key].pos, 220);
  assert.deepEqual(removed[key].episodeLog, info.episodeLog);
  assert.equal(removed.other, other);
  assert.deepEqual(original[key], info);
});
test("malformed stored histories never become an empty replacement", () => {
  assert.deepEqual(parseHistory(null), {});
  for (const bad of ["invalid", "0", "[]", "null"])
    assert.throws(() => parseHistory(bad));
  assert.throws(() => toggleSaved({ "anime:no": 17 }, "anime:no", "no", 1));
});
