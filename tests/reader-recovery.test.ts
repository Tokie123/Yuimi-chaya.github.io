import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  directoryRows,
  extendsSnapshot,
  illustrationURLs,
  readPages,
  resumeURL,
} from "../workers/reader/index.js";
import { fetchChapter } from "../src/library/fetch-chapter.js";
import { probeHls } from "../src/library/stream-check.js";

const href = "https://www.linovelib.com/novel/2139/76674.html";
const next = "https://www.linovelib.com/novel/2139/76674_2.html";
test("resume only the selected chapter and preserve all prior blocks", async () => {
  assert.equal(resumeURL(href, 2), next);
  for (const n of [1, 2.1, 1000]) assert.equal(resumeURL(href, n), null);
  assert.equal(resumeURL("https://example.org/novel/1/2.html", 2), null);
  const prior = { blocks: ["first"], next, missing: true };
  const result = await fetchChapter(
    "36",
    2,
    href,
    null,
    async (path: string) => {
      assert.equal(path, "/library/api/read/36/2/page/2");
      const page = await readPages(
        href,
        async (address: string) => {
          assert.equal(address, next);
          return { blocks: ["second"] };
        },
        2,
      );
      return Response.json({ ...page, startPage: 2 });
    },
    prior,
  );
  assert.deepEqual(result.blocks, ["first", "second"]);
  assert.equal(result.missing, true);
  assert.equal(result.partial, false);
  assert.deepEqual(prior.blocks, ["first"]);
  await assert.rejects(
    fetchChapter(
      "36",
      2,
      href,
      null,
      async () => Response.json({ href, blocks: ["first"] }),
      prior,
    ),
  );
});
test("bounded pagination reports the exact next page", async () => {
  let page = 1;
  const data = await readPages(href, async () => ({
    blocks: [String(page)],
    next: resumeURL(href, ++page),
  }));
  assert.equal(data.reason, "budget");
  assert.equal(data.next, resumeURL(href, 19));
  assert.equal(data.blocks.length, 18);
});
test("lazy images skip placeholders and untrusted hosts and keep a second rendition", () => {
  const get = (attrs: Record<string, string>) =>
    illustrationURLs(
      {
        getAttribute: (k: string) => attrs[k],
      },
      new URL(href),
    );
  const pic = "https://img3.readpai.com/2/2139/129550/224341.jpg";
  const backup =
    "https://rin.linovel.net/attachment/118455/test.jpg!min1200jpg";
  assert.deepEqual(get({ "data-src": pic, src: "/images/sloading.svg" }), [
    pic,
  ]);
  assert.deepEqual(
    get({
      "data-src": "https://evil.example/x.jpg",
      "data-srcset": pic + " 1x, " + backup + " 2x",
      src: "/blank.gif",
    }),
    [pic, backup],
  );
  assert.deepEqual(
    get({ src: "https://img3.readpai.com.evil.example/a.png" }),
    [],
  );
});
test("live updates cannot shift the curated chapter indexes", () => {
  const original = [["序章", "https://www.linovel.net/book/1/2.html"]];
  const added = ["新章", "https://www.linovel.net/book/1/3.html"];
  assert.ok(extendsSnapshot([...original, added], original));
  assert.ok(!extendsSnapshot([added, ...original], original));
  assert.ok(!extendsSnapshot([], original));
});
test("curated directories ignore recommendations, locked entries and other books", () => {
  const rows = JSON.parse(readFileSync("public/library/linovel.json", "utf8"));
  assert.ok(rows.length >= 14);
  assert.equal(new Set(rows.map((b: any) => b.serial)).size, rows.length);
  const html =
    '<a href="/book/118455/9.html">最近更新</a>' +
    '<div class="chapter"><a href="/book/118455/1.html">序</a></div>' +
    '<div class="chapter"><a href="/book/118455/2.html">VIP</a></div>' +
    '<div class="chapter"><a href="/book/111/2.html">其他</a></div>';
  assert.deepEqual(
    directoryRows("https://www.linovel.net/book/118455.html", html),
    [["序", "https://www.linovel.net/book/118455/1.html"]],
  );
});
test("probe selects low bandwidth video instead of audio or the first HD variant", async () => {
  const paths: string[] = [];
  const r = await probeHls(
    "https://video.test/start.m3u8",
    0,
    async (u: string) => {
      paths.push(u);
      if (paths.length === 1)
        return new Response(
          '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080\nhd.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=64000,CODECS="mp4a.40.2"\na.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=500000,RESOLUTION=640x360\nsd.m3u8',
        );
      if (paths.length === 2) return new Response("#EXTM3U\n#EXTINF:4,\nx.ts");
      return new Response(new Uint8Array(376).fill(71));
    },
  );
  assert.equal(paths[1], "https://video.test/sd.m3u8");
  assert.equal(r.status, "ok");
});
