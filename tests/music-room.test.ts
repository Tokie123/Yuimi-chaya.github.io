import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  catalog,
  cloudUrl,
  collectFiles,
  filterMusic,
  playlistId,
} from "../src/library/cn-catalog.js";
import { records } from "../src/library/phonograph.js";
import { parseCloud } from "../scripts/music-charts.mjs";
test("Music room accepts NetEase playlist shares without forwarding user tracking", () => {
  for (const text of [
    "375",
    "https://music.163.com/#/playlist?id=375&uid=123",
    "https://y.music.163.com/m/playlist?id=375",
  ])
    assert.equal(playlistId(text), "375");
  for (const text of [
    "https://evil.org/playlist?id=375",
    "https://music.163.com.evil.org/playlist?id=375",
    "https://music.163.com/song?id=375",
    "https://music.163.com/#//evil.org/playlist?id=375",
    "javascript:alert(1)",
    "0",
    "375&x=1",
  ])
    assert.equal(playlistId(text), null);
  assert.equal(cloudUrl("song", "-1"), null);
  assert.equal(
    cloudUrl("playlist", "375"),
    "https://music.163.com/playlist?id=375",
  );
  assert.ok(cloudUrl("search", "A&B").endsWith("A%26B"));
});
test("Chart parser extracts only visible identifiers and descriptions", () => {
  const hidden = [
    { id: 1234, name: " 曲 ", artists: [{ name: "歌手" }], other: "extra" },
    { id: 7, name: "hidden", artists: [{ name: "unknown" }] },
  ];
  assert.deepEqual(
    parseCloud(
      '<a href="/song?id=1234"></a><textarea>' +
        JSON.stringify(hidden) +
        "</textarea>",
    ),
    [["1234", "曲", "歌手"]],
  );
  assert.deepEqual(parseCloud("<p>error</p>"), []);
});
test("Chart search deduplicates IDs and preserves rank per chart", () => {
  const a = ["1", "春 天", "A乐团"],
    b = ["2", "夏天", "B"];
  const rows = catalog({ 1: { entries: [a, b] }, 2: { entries: [b, a] } });
  assert.equal(rows.length, 2);
  assert.equal(filterMusic(rows, "春天 ａ", "2")[0].id, "1");
  assert.equal(filterMusic(rows, "", "2")[0].id, "2");
  const cloud = JSON.parse(readFileSync("public/cn-charts.json", "utf8"));
  assert.equal(Object.keys(cloud.lists).length, 17);
  assert.ok(catalog(cloud.lists).length > 100);
});
test("Local library pairs sibling lyrics, skips duplicates and encrypted files", () => {
  const file = (s: string) => ({
    name: s.split("/").at(-1),
    webkitRelativePath: s,
    size: 8,
    lastModified: 10,
  });
  const song = file("1/A - B.mp3"),
    lrc = file("1/A - B.LRC");
  const added = collectFiles(
    [song, song, lrc, file("2/A - B.lrc"), file("1/C.ncm")],
    [],
  );
  assert.equal(added.length, 1);
  assert.equal(added[0].artist, "A");
  assert.equal(added[0].title, "B");
  assert.equal(added[0].lyric, lrc);
  assert.deepEqual(collectFiles([song], added), []);
});
test("Historical recordings are local and source links are documented", () => {
  const credits = readFileSync("public/phonograph/sources.txt", "utf8");
  assert.equal(new Set(records.map((r) => r.id)).size, 6);
  for (const r of records) {
    assert.ok(credits.includes(r.source));
    const file = readFileSync("public" + r.src);
    assert.match(file.subarray(0, 4).toString(), /^(ID3|OggS)/);
  }
});
