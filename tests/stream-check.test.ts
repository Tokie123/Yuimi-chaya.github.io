import test from "node:test";
import assert from "node:assert/strict";
import { probeHls, bestStream } from "../src/library/stream-check.js";

const url = "https://media.example/show/master.m3u8";
test("Probe follows relative playlists and checks the resume segment", async () => {
  const calls: string[] = [];
  const packet = new Uint8Array(376);
  packet[0] = packet[188] = 71;
  const r = await probeHls(url, 7, async (path: string) => {
    calls.push(path);
    if (path === url)
      return new Response(
        "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=40000\nhd/v.m3u8",
      );
    if (path.endsWith(".m3u8"))
      return new Response("#EXTM3U\n#EXTINF:6,\n1.ts\n#EXTINF:6,\n2.ts");
    return new Response(packet, { status: 206 });
  });
  assert.equal(r.status, "ok");
  assert.equal(calls[2], "https://media.example/show/hd/2.ts");
});
test("HTTP 200 does not validate a challenge page or dead segment", async () => {
  for (const body of ["", "<html>blocked", '{"error":403}']) {
    const response = await probeHls(
      url,
      0,
      async (path: string) =>
        new Response(path === url ? "#EXTM3U\n#EXTINF:5,\n1.ts" : body),
    );
    assert.equal(response.status, "failed");
  }
  assert.equal(
    (await probeHls(url, 0, async () => new Response("<html>"))).status,
    "failed",
  );
  assert.equal(
    (
      await probeHls(url, 0, async () => {
        throw Error();
      })
    ).status,
    "unknown",
  );
});
test("Verified bytes beat a fast failure, a slow unverified route and a recently broken route", async () => {
  const entry = (status: string, score: number) => ({
    score,
    result: { status },
    check: Promise.resolve(),
  });
  const best = entry("ok", 400);
  const rows = [
    entry("failed", 1),
    entry("unknown", 2),
    entry("ok", 6100),
    best,
  ];
  assert.equal(await bestStream(rows, (c: any) => c.score), best);
  assert.equal(await bestStream([], (c: any) => c.score), null);
});
test("A stalled host cannot block selection indefinitely", async () => {
  const stalled = { check: new Promise(() => {}) };
  const ok = { result: { status: "ok" }, check: Promise.resolve() };
  assert.equal(await bestStream([stalled, ok], () => 20, 10), ok);
});
