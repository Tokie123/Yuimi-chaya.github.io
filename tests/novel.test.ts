import { splitText } from "../src/library/sources.js";
test("printed chapter list does not create empty chapters", () => {
  const parts = splitText(
    "PROJECT GUTENBERG\n CHAPTER I. First\n CHAPTER II. Second\nCHAPTER I.\nStart\nCHAPTER II.\nNext",
  );
  assert.deepEqual(
    parts.map((p) => p.blocks[0]),
    ["Start", "Next"],
  );
});
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchChapter } from "../src/library/fetch-chapter.js";
import { readPages, chapterURL } from "../workers/reader/index.js";
const href = "https://www.linovelib.com/novel/123/456.html";
const next = href.replace(".html", "_2.html");
test("a rejected page keeps earlier text and illustration in order", async () => {
  const blocks = ["text", { image: "https://rs.sfacg.com/img.jpg" }];
  const partial = await readPages(href, async (page: string) => {
    if (page === next) throw Error("refused");
    return { blocks, next };
  });
  assert.deepEqual(partial.blocks, blocks);
  assert.equal(partial.partial, true);
  assert.equal(partial.next, next);
  assert.equal(partial.reason, "refused");
});
test("transient failures get one retry and refused pages are not retried", async () => {
  let n = 0;
  const result = await fetchChapter("24", 1, href, null, async () =>
    ++n === 1
      ? Response.json({}, { status: 502 })
      : Response.json({ href, blocks: ["chapter"] }),
  );
  assert.equal(n, 2);
  assert.deepEqual(result.blocks, ["chapter"]);
  await assert.rejects(
    fetchChapter("24", 1, href, null, async () => {
      n++;
      return Response.json({ reason: "refused" }, { status: 502 });
    }),
  );
  assert.equal(n, 3);
});
test("reconcile chapter order and reject foreign continuation links", async () => {
  const result = await fetchChapter(
    "24",
    1,
    href,
    async () => [["wanted", href]],
    async (path: string) =>
      Response.json({
        href: path.endsWith("/0") ? href : next,
        blocks: ["a"],
        partial: true,
        next: "https://example.org/",
      }),
  );
  assert.equal(result.next, null);
  assert.equal(chapterURL({ narou: "n1234ab", size: 3 }, 3), undefined);
});
