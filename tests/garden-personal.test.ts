import test from "node:test";
import assert from "node:assert/strict";
import {
  searchKey,
  words,
  siteUrl,
  movePin,
  statusLabel,
} from "../src/themes/fuyukawa-kagari/elysia/garden-data.js";
import { checkSite } from "../workers/garden/probe.js";

test("garden aliases cover common requests and full-width input", () => {
  for (const [name, q] of [
    ["哔哩哔哩漫画", "Ｂ站 漫画"],
    ["pixiv", "找画师"],
    ["网易云音乐", "听歌"],
    ["Bangumi", "追番"],
    ["Wallhaven", "找壁纸"],
    ["constructor", "constructor"],
  ]) {
    const text = searchKey(name, "", "https://example.org");
    assert.ok(words(q).every((word) => text.includes(word)));
  }
});
test("personal URLs require a web origin without credentials", () => {
  assert.equal(siteUrl("Example.COM/a"), "https://example.com/a");
  assert.equal(siteUrl("localhost:8080"), "https://localhost:8080/");
  for (const raw of [
    "file:///x",
    "javascript:alert(1)",
    "data:text/html,x",
    "https://u:p@example.org/",
    "not a url",
    "",
  ])
    assert.equal(siteUrl(raw), "");
});
test("moving a pin never overwrites a neighbour", () => {
  const rows = ["a", "b", "c"];
  assert.deepEqual(movePin(rows, 0, 2), ["b", "c", "a"]);
  assert.deepEqual(movePin(rows, 2, 0), ["c", "a", "b"]);
  assert.deepEqual(movePin(rows, 0, -1), rows);
  assert.deepEqual(rows, ["a", "b", "c"]);
});
test("public checks confirm a missing page and stop at redirects", async () => {
  const calls: string[] = [];
  const url = "https://example.org/test";
  const request = async (href: string, init: RequestInit) => {
    assert.equal(href, url);
    assert.equal(init.redirect, "manual");
    calls.push(init.method!);
    return new Response(null, { status: init.method === "HEAD" ? 404 : 200 });
  };
  assert.equal(await checkSite(url, request), 200);
  assert.deepEqual(calls, ["HEAD", "GET"]);
  assert.equal(
    await checkSite(url, async () => new Response(null, { status: 302 })),
    302,
  );
  assert.equal(
    await checkSite(url, async () => {
      throw Error();
    }),
    -1,
  );
});
test("redirects, rate limits and automated access restrictions are not broken links", () => {
  for (const code of [200, 302, 401, 403, 429])
    assert.equal(statusLabel(code), "");
  assert.equal(statusLabel(404), "链接异常");
  assert.equal(statusLabel(0), "检测超时");
});
