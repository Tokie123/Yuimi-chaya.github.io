import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  groupEditions,
  uniqueWorks,
  chapterGaps,
  bookState,
  matchesSeason,
  reminderText,
  recommended,
} from "../src/library/hub.js";
import { mergeRecords, pack } from "../src/library/records.js";

test("search keeps the readable edition, author distinctions and the animation", () => {
  const novel = { kind: "book", title: "封神演义", author: "许仲琳" };
  const edition = { ...novel, title: "封神演义（古登堡版）", complete: true };
  const other = { ...novel, author: "其他作者" };
  const anime = { kind: "anime", title: "霸穹 封神演义" };
  const all = [novel, anime, edition, other];
  groupEditions(all);
  assert.deepEqual(uniqueWorks(all), [edition, anime, other]);
  assert.deepEqual(uniqueWorks([novel]), [novel]);
});
test("detect adjacent chapter jumps without treating volume changes as gaps", () => {
  const parts = [
    "第一百零一章",
    "第一百零三章",
    "下卷",
    "第一章",
    "第 3 章",
    "第七卷",
    "Chapter 2",
    "Chapter 4",
  ].map((title) => ({ title }));
  assert.deepEqual([...chapterGaps(parts).keys()], [1, 4, 7]);
  const novel = JSON.parse(readFileSync("public/library/23910.json", "utf8"));
  assert.equal(chapterGaps(novel).size, 0);
  assert.equal(bookState(novel, new Map()), "全文可读");
});
test("directory and partial bodies are not evidence of a complete text", () => {
  const gaps = new Map();
  const full = { blocks: ["正文"] };
  assert.equal(bookState([], gaps), "来源失效");
  assert.equal(bookState([{}], gaps), "正文待验证");
  assert.equal(bookState([{ unreadable: true }], gaps), "仅目录");
  assert.equal(bookState([full, {}], gaps), "已读章节可用");
  assert.equal(bookState([full, { ...full, partial: true }], gaps), "部分可读");
  assert.equal(bookState([full], new Map([[3, "缺章"]])), "部分可读");
});
test("quarter, year and rating filters compose and exclude unknowns", () => {
  const item = { year: "2023", score: 8.5, id: 400602 };
  const quarters = JSON.parse(
    readFileSync("public/library/seasons.json", "utf8"),
  );
  assert.ok(matchesSeason(item, "2023", "3", "8", {}, quarters));
  assert.ok(!matchesSeason(item, "2023", "3", "9", {}, quarters));
  assert.ok(!matchesSeason(item, "2024", "3", "", {}, quarters));
  assert.ok(!matchesSeason(item, "", "3", "", {}, {}));
  assert.ok(matchesSeason(item, "", "4", "", { "400602": "2023-10-01" }, {}));
});
test("reminders follow saved shows and suppress dropped shows", () => {
  assert.equal(
    reminderText({ size: 10 }, { saved: true, total: 9 }, false),
    "已收录至第 10 集",
  );
  assert.equal(
    reminderText({ size: 10 }, { saved: true, total: 10 }, true),
    "今日排期",
  );
  assert.equal(
    reminderText({ size: 10 }, { saved: true, status: "弃番" }, true),
    "",
  );
});
test("recommendations use local interests and omit seen works", () => {
  const seen = { tags: ["治愈"] },
    other = { tags: ["推理"] },
    match = { tags: ["治愈"] };
  assert.deepEqual(
    recommended(
      [seen, other, match],
      (i: unknown) => ({ saved: i === seen }),
      1,
    ),
    [match],
  );
});
test("unread favorites and episode progress survive a backup round trip", () => {
  const data = {
    "book:one:": { saved: true, changed: 12 },
    "anime:two:": {
      saved: true,
      at: 13,
      index: 4,
      label: "05",
      source: "线路",
      pos: 150,
      total: 12,
      duration: 1300,
    },
  };
  const merged = mergeRecords({}, JSON.parse(pack(data)));
  assert.equal(merged["book:one:"].saved, true);
  assert.equal(merged["anime:two:"].duration, 1300);
  assert.equal(merged["anime:two:"].total, 12);
});
