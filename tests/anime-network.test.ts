import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { siteImage, upstreamImage } from "../src/library/art.js";
import {
  animeEndpoint,
  comments,
  commentPage,
} from "../workers/reader/anime.js";
test("All catalog posters resolve locally or through a bounded image path", () => {
  const shows = JSON.parse(readFileSync("public/library/shows.json", "utf8"));
  for (const s of shows) {
    const path = siteImage(s.cover);
    assert.ok(path.startsWith("/library/"));
    if (s.cover.startsWith("https://"))
      assert.equal(upstreamImage(path), s.cover);
    else assert.equal(path, s.cover);
  }
});
test("Anime cache accepts only known routes, image categories and fixed hosts", () => {
  const root = "/library/api/read/";
  assert.equal(
    animeEndpoint(root + "bgm/441795/persons")?.url,
    "https://api.bgm.tv/v0/subjects/441795/persons",
  );
  for (const path of [
    "bgm/2/private",
    "bgm/0",
    "bgm/1?url=x",
    "art/1/https://evil.example/file.png",
    "art/0/pic/user/l/00/00/me.png",
    "art/2/upload/vod/abc/file.html",
    "art/2/upload/vod/../foo.png",
  ])
    assert.equal(animeEndpoint(root + path), undefined);
  assert.equal(
    siteImage(
      "https://lain.bgm.tv/r/100/pic/crt/l/66/df/89169_prsn_CaF2f.jpg?r=123",
    ),
    root + "art/0/r/100/pic/crt/l/66/df/89169_prsn_CaF2f.jpg",
  );
});
test("Comment pages advance by raw rows and stop at the exact total", () => {
  const root = "/library/api/read/bgm/27364/comments/";
  assert.equal(
    animeEndpoint(root + "2")?.url,
    "https://next.bgm.tv/p1/subjects/27364/comments?limit=15&offset=30",
  );
  for (const key of ["-1", "00", "1/2", "1?offset=1", "1000000"])
    assert.equal(animeEndpoint(root + key), undefined);
  const data = Array.from({ length: 15 }, (_, i) => ({
    comment: i ? "test" : "",
    updatedAt: i,
  }));
  assert.equal(commentPage({ data, total: 30 }, 0).rows.length, 14);
  assert.equal(commentPage({ data, total: 30 }, 0).more, true);
  assert.equal(commentPage({ data, total: 30 }, 15).more, false);
  assert.equal(commentPage({ data: [], total: 30 }, 15).more, false);
});
test("Short reviews keep the displayed fields without user profiles", () => {
  assert.deepEqual(
    comments({
      data: [
        {
          comment: "好看",
          user: { nickname: "雨", username: "private" },
          rate: 9,
          updatedAt: 123,
        },
        {},
      ],
    }),
    [["雨", 9, "好看", 123]],
  );
});
