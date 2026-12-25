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
