import assert from "node:assert/strict";
import test from "node:test";
import mirror from "../workers/mirror/index.js";

test("the static mirror only delegates reads to the existing library binding", async () => {
  const sent: string[] = [];
  const env = { READER: { fetch: (...args: string[]) => {
    sent.push(...args);
    return new Response("ok");
  }}};
  const origin = "https://mirror.lyrain.cn";
  const path = "/library/api/read/pg/23910";
  for (const [suffix, method] of [[path, "POST"], ["/admin", "GET"], [path + "?q=private","GET"]]) {
    const res = await mirror.fetch(new Request(origin + suffix, {method}), env);
    assert.equal(res.status, 404);
  }
  const res = await mirror.fetch(new Request(origin + path, {headers:{cookie:"private=1"}}), env);
  assert.equal(res.status, 200);
  assert.deepEqual(sent, ["https://lyrain.cn" + path]);
});

test("mirror serves bounded byte ranges for historical recordings", async () => {
  const url = "https://mirror.lyrain.cn/phonograph/pu-tian-yue.ogg";
  const env = {ASSETS: {fetch: (req: Request) => {
    assert.equal(req.url, url);
    return new Response("abcdef", {headers: {"Content-Type":"audio/ogg"}});
  }}};
  for (const [range, expected, span] of [
    ["bytes=0-1","ab","0-1"], ["bytes=4-","ef","4-5"],
    ["bytes=-3","def","3-5"], ["bytes=3-12","def","3-5"],
    ["bytes=6-","","*"], ["bytes=3-1","","*"]
  ]) {
    const result = await mirror.fetch(new Request(url, {headers:{range}}), env);
    assert.equal(result.status, expected ? 206 : 416);
    assert.equal(result.headers.get("Content-Range"), "bytes "+span+"/6");
    assert.equal(await result.text(), expected);
  }
  assert.equal((await mirror.fetch(new Request(url),env)).status,200);
});
