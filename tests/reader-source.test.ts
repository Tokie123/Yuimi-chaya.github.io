import test from "node:test";
import assert from "node:assert/strict";
import { readerHeaders } from "../workers/reader/index.js";
import { canFrameChapter, fetchChapter } from "../src/library/fetch-chapter.js";

const book = "https://www.linovel.net/book/106740.html";
const chapter = "https://www.linovel.net/book/106740/76307.html";
const jp = "https://ncode.syosetu.com/n2267be/";

test("public chapter requests identify the reader on metadata-sensitive sources", () => {
  for (const href of [
    book,
    chapter,
    jp,
    "https://m.zongheng.com/chapter/1/2",
  ]) {
    const headers = readerHeaders(href);
    assert.match(headers["User-Agent"], /^LyrainReader\//);
    assert.match(headers["Accept-Language"], href === jp ? /^ja/ : /^zh/);
    assert.deepEqual(Object.keys(headers).sort(), [
      "Accept",
      "Accept-Language",
      "User-Agent",
    ]);
  }
  assert.deepEqual(readerHeaders("https://www.linovelib.com/novel/1/2.html"), {
    Accept: "text/html",
  });
});

test("only exact original chapter links for the selected book can be framed", () => {
  assert.ok(canFrameChapter(book, chapter));
  assert.ok(canFrameChapter(jp, jp + "2/"));
  for (const href of [
    chapter + "?next=x",
    chapter + "#x",
    chapter.replace("106740", "1"),
    chapter.replace(".net/", ".net.example/"),
    chapter.replace("https:", "http:"),
    jp + "2/",
    "javascript:void(0)",
    "//www.linovel.net/book/106740/76307.html",
  ]) {
    assert.equal(canFrameChapter(book, href), false);
  }
  assert.equal(canFrameChapter(jp, jp + "0/"), false);
  assert.equal(canFrameChapter(jp, jp.replace("2267", "0001") + "2/"), false);
  assert.equal(canFrameChapter("https://example.org/", chapter), false);
});
test("slow and denied chapters return a distinct reason without a second request", async () => {
  for (const reason of ["timeout", "refused", "restricted"]) {
    let requests = 0;
    await assert.rejects(
      fetchChapter("916106740", 1, chapter, null, async () => {
        requests++;
        return Response.json({ reason }, { status: 502 });
      }),
      { message: reason },
    );
    assert.equal(requests, 1);
  }
});
