import { url } from "./sources.js";
import { checkEndpoint } from "./connections.js";

const recent = new Map();
const opts = { credentials: "omit", referrerPolicy: "no-referrer" };
// Read only as far as the segment containing the resume point. A server
// ignoring Range must not force downloads of entire videos for a probe.
async function prefix(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const data = new Uint8Array(limit);
  let used = 0;
  try {
    while (used < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      const n = Math.min(limit - used, value.length);
      data.set(value.subarray(0, n), used);
      used += n;
    }
    return data.subarray(0, used);
  } finally {
    void reader.cancel().catch(() => {});
  }
}
export async function probeHls(href, pos = 0, request = fetch) {
  const signal = AbortSignal.timeout(4800);
  const started = performance.now();
  const result = (status) => ({
    status,
    latency: Math.round(performance.now() - started),
  });
  try {
    for (let level = 0; level < 3; level++) {
      const response = await request(href, { ...opts, signal });
      if (!response.ok) {
        void response.body?.cancel();
        return result("failed");
      }
      const base = response.url || href;
      const raw = new TextDecoder()
        .decode(await prefix(response, 256 * 1024))
        .trim();
      if (!/^#EXTM3U(?:\s|$)/.test(raw)) return result("failed");
      // Prefer a low-bandwidth video rendition over an audio-only stream.
      const variants = [
        ...raw.matchAll(/^#EXT-X-STREAM-INF:([^\r\n]*)\r?\n([^#\r\n]+)/gm),
      ]
        .map(([, attrs, path]) => ({
          path: path.trim(),
          bandwidth:
            Number(attrs.match(/(?:^|,)BANDWIDTH=(\d+)/)?.[1]) || Infinity,
          video: /RESOLUTION=|avc[13]|hev1|hvc1|vp09|av01/i.test(attrs),
        }))
        .sort(
          (a, b) =>
            Number(b.video) - Number(a.video) || a.bandwidth - b.bandwidth,
        );
      if (variants.length) {
        href = url(variants[0].path, base);
        continue;
      }
      let elapsed = 0,
        duration,
        child,
        segment;
      for (const line of raw.split(/\r?\n/).map((s) => s.trim())) {
        if (line.startsWith("#EXTINF:")) duration = parseFloat(line.slice(8));
        else if (line && !line.startsWith("#")) {
          if (duration == null) {
            child = url(line, base);
            break;
          }
          segment = url(line, base);
          elapsed += duration;
          if (elapsed > pos) break;
          duration = undefined;
        }
      }
      if (child) {
        href = child;
        continue;
      }
      if (!segment) return result("failed");
      let part = await request(segment, {
        ...opts,
        signal,
        headers: { Range: "bytes=0-1023" },
      });
      if ([400, 405, 416].includes(part.status)) {
        void part.body?.cancel();
        part = await request(segment, { ...opts, signal });
      }
      if (!part.ok) {
        void part.body?.cancel();
        return result("failed");
      }
      const bytes = await prefix(part, 1024);
      const text = new TextDecoder().decode(bytes).trimStart();
      if (
        !bytes.length ||
        /^(?:<|[{[]|#EXTM3U|access denied|forbidden|not found)/i.test(text)
      )
        return result("failed");
      const ts = bytes[0] === 71 && bytes[188] === 71;
      const mp4 = /^(?:ftyp|styp|moof|sidx|mdat)/.test(text.slice(4));
      // Unknown containers can still work in a native player.
      return result(ts || mp4 ? "ok" : "unknown");
    }
  } catch {
    /* A timeout or CORS failure is inconclusive on native HLS. */
  }
  return result("unknown");
}
export function checkStream(address, { fresh = false, pos = 0 } = {}) {
  if (!/\.m3u8($|[?#])/i.test(address))
    return checkEndpoint(address, { fresh });
  const key = address + "|" + Math.floor(pos / 10);
  const cached = recent.get(key);
  if (!fresh && cached && Date.now() - cached.at < cached.ttl)
    return cached.value;
  if (recent.size >= 100) recent.delete(recent.keys().next().value);
  const value = probeHls(address, pos);
  const entry = { at: Date.now(), value, ttl: 30000 };
  recent.set(key, entry);
  value.then(({ status }) => {
    if (status !== "ok") entry.ttl = 5000;
  });
  return value;
}

// Prefer a verified stream without waiting for every slow host to time out.
export async function bestStream(candidates, score, budget = 2200) {
  if (!candidates.length) return null;
  const known = (c) => c.result?.status === "ok";
  const pending = candidates.map((c) => c.check);
  let timer, grace;
  try {
    await Promise.race([
      Promise.all(pending),
      Promise.any(
        pending.map(async (check, i) => {
          await check;
          if (!known(candidates[i]) || score(candidates[i]) >= 5000)
            throw Error();
        }),
      ).then(
        () =>
          new Promise((resolve) => {
            grace = setTimeout(resolve, 140);
          }),
        () => {},
      ),
      new Promise((resolve) => {
        timer = setTimeout(resolve, budget);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    clearTimeout(grace);
  }
  const rank = (c) =>
    (known(c) ? 0 : c.result?.status === "failed" ? 40000 : 20000) + score(c);
  return candidates.slice().sort((a, b) => rank(a) - rank(b))[0];
}
