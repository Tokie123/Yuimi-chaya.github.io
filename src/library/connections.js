import { url } from "./sources.js";

const cache = new Map();
const expiry = 5 * 60_000;

export function checkEndpoint(address, { fresh = false, opaque = false } = {}) {
  const href = url(address);
  const key = href + "|" + opaque;
  const previous = cache.get(key);
  if (!fresh && previous && Date.now() - previous.at < expiry)
    return previous.result;
  const result = (async () => {
    const started = performance.now();
    try {
      const res = await fetch(href, {
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        headers: { Range: "bytes=0-1023" },
        signal: AbortSignal.timeout(6000),
      });
      const latency = Math.round(performance.now() - started);
      void res.body?.cancel().catch(() => {});
      return { status: res.ok ? "ok" : "failed", latency };
    } catch {
      // An opaque response only tells us that the browser reached the origin.
      if (opaque) {
        try {
          const res = await fetch(href, {
            mode: "no-cors",
            credentials: "omit",
            cache: "no-store",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.timeout(3500),
          });
          return { status: res.type === "opaque" ? "opaque" : "unknown" };
        } catch {}
      }
      return { status: "unknown" };
    }
  })();
  cache.set(key, { at: Date.now(), result });
  return result;
}

const normalize = (label) =>
  label.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
function number(label) {
  const match = normalize(label).match(
    /^(?:第|ep\.?|episode)?0*(\d+)(?:集|话|話|期)?$/,
  );
  return match ? Number(match[1]) : null;
}
export function episodeKey(title) {
  const n = number(title);
  return n === null ? "title:" + normalize(title) : "ep:" + n;
}
export function sameEpisode(parts, title) {
  const normalized = normalize(title);
  const exact = parts.findIndex((p) => normalize(p.title) === normalized);
  if (exact >= 0) return exact;
  const episode = number(title);
  return episode === null
    ? -1
    : parts.findIndex((p) => number(p.title) === episode);
}
