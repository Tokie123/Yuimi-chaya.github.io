import { upstreamImage } from "../../src/library/art.js";
const agent = {
  "User-Agent": "Tokie123/lyrain-library (https://lyrain.cn/library/)",
};
export function animeEndpoint(path) {
  const img = upstreamImage(path);
  if (img) return { url: img, image: true, ttl: 604800 };
  if (path === "/library/api/read/bgm/calendar")
    return { url: "https://api.bgm.tv/calendar", ttl: 3600 };
  const page = path.match(
    /^\/library\/api\/read\/bgm\/([1-9]\d{0,8})\/comments\/(0|[1-9]\d{0,5})$/,
  );
  if (page) {
    const offset = Number(page[2]) * 15;
    return {
      url:
        "https://next.bgm.tv/p1/subjects/" +
        page[1] +
        "/comments?limit=15&offset=" +
        offset,
      offset,
      ttl: 300,
    };
  }
  const m = path.match(
    /^\/library\/api\/read\/bgm\/([1-9]\d{0,8})(?:\/(characters|persons|subjects|comments))?$/,
  );
  if (!m) return;
  const [, id, section] = m;
  if (section === "comments")
    return {
      url: "https://next.bgm.tv/p1/subjects/" + id + "/comments?limit=15",
      comments: true,
      ttl: 1800,
    };
  return {
    url:
      "https://api.bgm.tv/v0/subjects/" + id + (section ? "/" + section : ""),
    ttl: 21600,
  };
}
export function comments(data) {
  if (!Array.isArray(data?.data)) throw Error();
  return data.data
    .filter((x) => x?.comment && Number.isFinite(x.updatedAt))
    .slice(0, 15)
    .map((x) => [
      String(x.user?.nickname || "匿名").slice(0, 80),
      Number(x.rate) || 0,
      String(x.comment).slice(0, 1500),
      x.updatedAt,
    ]);
}
export function commentPage(value, offset) {
  const rows = comments(value);
  const end = offset + value.data.length;
  return {
    rows,
    more:
      value.data.length === 15 &&
      (!Number.isFinite(value.total) || end < value.total),
  };
}
export async function animeResponse(path, ctx) {
  const endpoint = animeEndpoint(path);
  if (!endpoint) return new Response(null, { status: 404 });
  const key = "https://lyrain.cn" + path;
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch(endpoint.url, {
      signal: AbortSignal.timeout(5500),
      headers: agent,
      redirect: "manual",
    });
    if (!r.ok || Number(r.headers.get("content-length")) > 4000000)
      throw Error();
    const type = r.headers.get("content-type")?.split(";")[0];
    const headers = {
      "Cache-Control": "public, max-age=" + endpoint.ttl,
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    };
    let result;
    if (endpoint.image) {
      if (!/^image\/(?:jpeg|png|webp|avif)$/i.test(type)) throw Error();
      result = new Response(r.body, {
        headers: { ...headers, "Content-Type": type },
      });
    } else {
      const value = await r.json();
      if (!value || value.error) throw Error();
      result = Response.json(
        endpoint.offset !== undefined
          ? commentPage(value, endpoint.offset)
          : endpoint.comments
            ? comments(value)
            : value,
        {
          headers,
        },
      );
    }
    const save = cache.put(key, result.clone()).catch(() => {});
    if (ctx) ctx.waitUntil(save);
    else await save;
    return result;
  } catch {
    return new Response(null, {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
