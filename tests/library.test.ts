import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { splitText, validate } from "../src/library/sources.js";

const catalog = (name: string) =>
  JSON.parse(readFileSync("public/library/" + name + ".json", "utf8"));
test("Text import keeps the chapter boundaries", () => {
  const parts = splitText("第一章 晴空\r\n开篇\r\n第二章　夜读\n尾声之外");
  assert.equal(parts.length, 2);
  assert.equal(parts[1].blocks[0], "尾声之外");
});
test("Subscriptions resolve relative illustrations but reject script sources", () => {
  const data = catalog("example");
  const link = data.items[0].parts[0].blocks[1];
  link.image = "./cover.jpg";
  assert.equal(
    validate(data, "https://example.org/feed/list.json").items[0].parts[0]
      .blocks[1].image,
    "https://example.org/feed/cover.jpg",
  );
  link.image = "javascript:alert(1)";
  assert.throws(() => validate(data, "https://example.org/list.json"));
});
test("Anime catalog matches its route files and contains playable HTTPS links", () => {
  const chunks = Array.from({ length: 96 }, (_, i) => catalog("routes-" + i));
  for (const show of catalog("shows")) {
    const routes = chunks[show.index % chunks.length][show.index];
    assert.deepEqual(
      routes.map(([name]: string[]) => name),
      show.sources,
    );
    assert.equal(routes[0][1].length, show.size);
    for (const [, episodes] of routes) {
      assert.ok(episodes.length);
      for (const [, address] of episodes)
        assert.match(address, /^https:\/\/.+\.m3u8$/i);
    }
    if (show.score) assert.ok(show.id && show.count > 0 && show.score <= 10);
  }
});
test("Built-in novel chapters and images are present", () => {
  for (const book of catalog("books").items) {
    const parts = book.volume
      ? JSON.parse(readFileSync("public" + book.volume, "utf8"))
      : book.parts;
    assert.ok(parts.length);
    for (const p of parts) {
      if (p.url) assert.ok(readFileSync("public" + p.url, "utf8").trim());
      else
        for (const block of p.blocks) {
          if (typeof block === "string") assert.ok(block.trim());
          else assert.ok(readFileSync("public" + block.image).length);
        }
    }
  }
});

test("Web book indexes link only to chapters on their platform", () => {
  const origins = new Set([
    "https://www.linovelib.com",
    "https://ncode.syosetu.com",
    "https://www.gushiwen.cn",
    "https://fanqienovel.com",
    "https://www.ciweimao.com",
    "https://book.sfacg.com",
    "https://m.zongheng.com",
    "https://www.17k.com",
  ]);
  for (const book of catalog("web")) {
    const host = new URL(book.page).origin;
    assert.ok(origins.has(host));
    const rows = catalog(book.web.replace(".json", ""));
    assert.equal(rows.length, book.size);
    for (const [label, href] of rows) {
      assert.ok(label.trim());
      assert.equal(new URL(href).origin, host);
    }
  }
});
test("Comment cards resolve to the matching Bangumi subject", () => {
  const comments = catalog("comments");
  for (const item of catalog("shows").filter(
    (i: { preview?: boolean }) => i.preview,
  )) {
    assert.ok(comments[item.id].length);
    for (const [name, score, text, at] of comments[item.id]) {
      assert.ok(
        name && text && Number.isFinite(at) && score >= 0 && score <= 10,
      );
    }
  }
});

import { sameEpisode } from "../src/library/connections.js";

test("Failover matches the same episode even if a special changed the order", () => {
  const parts = ["SP", "第1集", "第2集", "第10集"].map((title) => ({ title }));
  assert.equal(sameEpisode(parts, "第０１话"), 1);
  assert.equal(sameEpisode(parts, "EP. 02"), 2);
  assert.equal(sameEpisode(parts, "SP"), 0);
  assert.equal(sameEpisode(parts, "第3集"), -1);
  assert.equal(sameEpisode(parts, "SP 01"), -1);
});

import { mergeRecords, pack, syncDav } from "../src/library/records.js";

test("Cloud records merge by latest change without overwriting newer progress", () => {
  const k = "book:晴空:",
    r = {
      at: 1,
      index: 1,
      label: "灯",
      pos: 0.2,
      source: "花庭",
      changed: 100,
      saved: true,
    };
  const local = { [k]: r };
  assert.equal(
    mergeRecords(
      local,
      JSON.parse(pack({ [k]: { ...r, changed: 90, pos: 0 } })),
    )[k].pos,
    0.2,
  );
  assert.equal(
    mergeRecords(
      local,
      JSON.parse(pack({ [k]: { ...r, changed: 110, pos: 0.4 } })),
    )[k].pos,
    0.4,
  );
  assert.throws(() =>
    mergeRecords(local, JSON.parse(pack({ [k]: { ...r, index: -1 } }))),
  );
  assert.throws(() => mergeRecords(local, {}));
});
test("Private sync refuses plaintext and protects concurrent changes", async (t) => {
  const calls: RequestInit[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (_: string, options: RequestInit) => {
      calls.push(options);
      if (options.method === "GET")
        return new Response(pack({}), { headers: { etag: '"version1"' } });
      return new Response("", { status: 412 });
    },
  );
  await assert.rejects(
    syncDav("http://example.invalid", "demo", "example", {}),
  );
  assert.equal(calls.length, 0);
  await assert.rejects(
    syncDav("https://example.invalid", "demo", "example", {}),
    /文件已更新/,
  );
  assert.equal(new Headers(calls[1].headers).get("if-match"), '"version1"');
  assert.equal(calls[0].redirect, "error");
});
test("Seven days of calendar data use Bangumi identifiers and text", () => {
  const days = catalog("schedule");
  assert.equal(days.length, 7);
  for (const day of days)
    for (const [id, name] of day)
      assert.ok(
        Number.isInteger(id) && id > 0 && typeof name === "string" && name,
      );
});

import { parseDanmaku, platformId, videoId } from "../src/library/danmaku.js";
test("Online danmaku keeps timing, filters service banners and rejects unrelated links", () => {
  const rows = [
    { time: 10, text: "后" },
    { time: 1, text: "请遵守弹幕礼仪，祝您观影愉快~" },
    { time: 0.2, text: "前" },
    { time: -1, text: "错" },
    { time: 10, text: "后" },
  ];
  assert.deepEqual(parseDanmaku({ code: 200, danmuku: rows }), [
    [0.2, "前"],
    [10, "后"],
  ]);
  assert.match(videoId("https://video.example/a.m3u8"), /^[a-f0-9]{32}$/);
  assert.throws(() => platformId("https://example.net/episode.html"));
  assert.equal(
    platformId("https://v.qq.com/x/cover/episode.html?tracking=1"),
    "https://v.qq.com/x/cover/episode.html",
  );
});
test("Illustrated light novel filter has an actual illustration entry in each book", () => {
  const entries = catalog("web").filter((i: { tags?: string[] }) =>
    i.tags?.includes("插画轻小说"),
  );
  assert.ok(entries.length >= 19);
  for (const b of entries) {
    assert.equal(b.external, false);
    assert.ok(
      catalog(b.web.slice(0, -5)).some(([t]: string[]) =>
        /插图|彩插|彩页/.test(t),
      ),
    );
  }
});

import { mergeComments } from "../src/library/danmaku.js";
test("247 and Tencent use seconds after normalization and filter empty-library notices", () => {
  assert.deepEqual(
    parseDanmaku(
      {
        code: 23,
        danmuku: [
          [0, "top", "#fff", "", "请大家遵守弹幕礼仪，文明发送弹幕"],
          [2, "right", "", 0, "晨光"],
        ],
      },
      "247",
    ),
    [[2, "晨光"]],
  );
  assert.deepEqual(
    parseDanmaku(
      { barrage_list: [{ content: "晨光", time_offset: "2000" }] },
      "qq",
    ),
    [[2, "晨光"]],
  );
  assert.deepEqual(
    mergeComments(
      [[2, "晨光"]],
      [
        [2.3, "晨光"],
        [1, "早"],
      ],
    ),
    [
      [1, "早"],
      [2, "晨光"],
    ],
  );
});
test("Native editions keep chapter order and include actual illustrations", () => {
  for (const n of [104, 105, 107]) {
    const list = catalog("web-" + n),
      body = catalog("text-" + n);
    assert.deepEqual(
      body.map((i) => i.title),
      list.map((i) => i[0]),
    );
    assert.ok(body.every((i) => i.blocks.length > 0));
  }
  const alice = catalog("wonderland");
  assert.equal(alice.length, 10);
  const pictures = alice.flatMap((i) => i.blocks).filter((i) => i.image);
  assert.ok(pictures.length >= 20);
  for (const i of pictures)
    assert.ok(readFileSync("public" + i.image).length > 500);
});
