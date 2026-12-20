import { animeResponse } from "./anime.js";
import { programResponse } from "./programs.js";
// The build injects fixed chapter and calendar manifests.
const books = /*MANIFEST*/ {};
const programs = /*PROGRAMS*/ {};
const profiles = {
  "www.linovelib.com": ["#TextContent p", "#TextContent img, img.imagecontent"],
  "book.sfacg.com": ["#ChapterBody", "#ChapterBody img"],
  "ncode.syosetu.com": [
    ".p-novel__body .js-novel-text p",
    ".p-novel__body img",
  ],
  "www.17k.com": ["#readArea .p > p:not(.copy)", "#readArea .p img"],
  "m.zongheng.com": [
    "div.content[data-prescription='0'] p",
    "div.content[data-prescription='0'] img",
  ],
  "www.gushiwen.cn": [".contson[id^=contson]", ".contson img"],
};
const response = (obj, status = 200) =>
  Response.json(obj, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
function decode(t) {
  return t.replace(/&(amp|quot|lt|gt|nbsp|apos|#\d+|#x[\da-f]+);/gi, (_, s) =>
    s[0] === "#"
      ? String.fromCodePoint(
          Math.min(0x10ffff, Number(s.slice(1).replace(/^x/, "0x"))),
        )
      : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[s] ||
        " ",
  );
}
async function extract(url) {
  const u = new URL(url),
    profile = profiles[u.hostname];
  if (!profile || u.protocol !== "https:") throw Error("unsupported");
  const headers = { Accept: "text/html" };
  // Zongheng returns HTTP 500 to requests without client metadata.
  if (u.hostname === "m.zongheng.com") {
    headers["User-Agent"] = "LyrainReader/1.0 (+https://lyrain.cn/library/)";
    headers["Accept-Language"] = "zh-CN,zh;q=0.9";
  }
  const r = await fetch(u, {
    redirect: "manual",
    headers,
    signal: AbortSignal.timeout(9000),
  });
  if (
    !r.ok ||
    !r.headers.get("content-type")?.includes("text/html") ||
    Number(r.headers.get("content-length")) > 2000000
  )
    throw Error(r.status === 403 ? "refused" : "upstream");
  const blocks = [];
  let missing = 0;
  let text = "",
    next,
    skip = 0;
  function flush() {
    const value = decode(text).trim();
    text = "";
    if (value) blocks.push(value);
  }
  const parser = new HTMLRewriter()
    .on(profile[0], {
      element(el) {
        flush();
        el.onEndTag(flush);
      },
      text(chunk) {
        if (!skip) text += chunk.text;
      },
    })
    .on(profile[0] + " br, " + profile[0] + " p", { element: flush })
    .on(profile[1], {
      element(el) {
        const src =
          el.getAttribute("data-src") ||
          el.getAttribute("data-lazy-src") ||
          el.getAttribute("data-url") ||
          el.getAttribute("data-original") ||
          el.getAttribute("src");
        if (!src) {
          missing++;
          return;
        }
        let pic;
        try {
          pic = new URL(decode(src), u);
        } catch {
          return;
        }
        if (
          !/^(?:www\.linovelib\.com|(?:img\d*|i)\.readpai\.com|rs\.sfacg\.com|[a-z0-9.-]+\.mitemin\.net|[a-z0-9.-]+\.17k\.com|[a-z0-9.-]+\.zongheng\.com|www\.gushiwen\.cn)$/i.test(
            pic.hostname,
          ) ||
          !/^https?:$/.test(pic.protocol) ||
          pic.username ||
          pic.password ||
          pic.port ||
          !/\.(?:png|jpe?g|webp|avif)$/i.test(pic.pathname)
        ) {
          missing++;
          return;
        }
        pic.protocol = "https:";
        flush();
        blocks.push({
          image: pic.href,
          caption: (el.getAttribute("alt") || "").slice(0, 120),
        });
      },
    })
    .on(".mlfy_page a", {
      element(el) {
        const href = el.getAttribute("href");
        if (!href || u.hostname !== "www.linovelib.com") return;
        const page = new URL(href, u),
          base = u.pathname.replace(/(?:_\d+)?\.html$/, "");
        const suffix = page.pathname.slice(base.length).match(/^_(\d+)\.html$/);
        if (
          page.origin === u.origin &&
          page.pathname.startsWith(base) &&
          suffix &&
          Number(suffix[1]) ===
            Number(u.pathname.match(/_(\d+)\.html$/)?.[1] || 1) + 1
        )
          next = page.origin + page.pathname;
      },
    });
  for (const tag of ["script", "style", "noscript", "rt", "rp", "ins"])
    parser.on(tag, {
      element(el) {
        skip++;
        el.onEndTag(() => skip--);
      },
    });
  await parser.transform(r).arrayBuffer();
  flush();
  if (
    !blocks.length ||
    blocks.some(
      (b) =>
        typeof b === "string" &&
        /[\uE000-\uF8FF]|本章为VIP章节|本章需要订阅|付费解锁本章|请登录后阅读/.test(
          b,
        ),
    )
  )
    throw Error(blocks.length ? "restricted" : "empty");
  return { blocks, next, missing };
}
// Book IDs come from the deployment manifest. No client-supplied URLs.
export function directoryRows(page, html) {
  const origin = new URL(page).origin,
    rows = new Map();
  let pattern, prefix;
  if (origin === "https://www.linovelib.com") {
    pattern = /<a href="(\/novel\/\d+\/\d+\.html)">([^<]+)</g;
    prefix = page.slice(origin.length, -5) + "/";
  } else if (origin === "https://book.sfacg.com") {
    pattern = /href="(\/Novel\/\d+\/\d+\/\d+\/)" title="([^"]+)" class=""/g;
    prefix = new URL(page).pathname;
  } else if (origin === "https://www.17k.com") {
    pattern = /href="(\/chapter\/\d+\/\d+\.html)"\s+title="([^"&]+)/g;
    prefix = new URL(page).pathname
      .replace("/list/", "/chapter/")
      .replace(".html", "/");
  } else if (origin === "https://www.gushiwen.cn") {
    pattern = /href="(\/guwen\/bookv_\w+\.aspx)">([^<]+)</g;
    prefix = "/guwen/";
  } else return [];
  for (const [, path, label] of html.matchAll(pattern)) {
    const title = decode(label).trim();
    if (path.startsWith(prefix) && title && !/VIP|付费章节/i.test(title))
      rows.set(origin + path, title.slice(0, 160));
    if (rows.size >= 3000) break;
  }
  return Array.from(rows, ([href, title]) => [title, href]);
}
async function directory(page) {
  const path = page
    .replace(/(linovelib\.com\/novel\/\d+)\.html$/, "$1/catalog")
    .replace(/(sfacg\.com\/Novel\/\d+\/)$/, "$1MainIndex/");
  const key =
    "https://lyrain.cn/library/api/read/_directory/" + encodeURIComponent(path);
  const cached = await caches.default.match(key);
  if (cached) return cached.json();
  const res = await fetch(path, {
    redirect: "manual",
    signal: AbortSignal.timeout(7500),
  });
  if (
    !res.ok ||
    !res.headers.get("content-type")?.includes("text/html") ||
    Number(res.headers.get("content-length")) > 4000000
  )
    throw Error("directory");
  const rows = directoryRows(page, await res.text());
  if (!rows.length) throw Error("empty");
  await caches.default
    .put(
      key,
      Response.json(rows, {
        headers: { "Cache-Control": "public, max-age=3600" },
      }),
    )
    .catch(() => {});
  return rows;
}
export function chapterURL(entry, index) {
  if (entry?.narou)
    return Number.isInteger(index) && index >= 0 && index < entry.size
      ? "https://ncode.syosetu.com/" + entry.narou + "/" + (index + 1) + "/"
      : undefined;
  return entry?.[index];
}
export async function readPages(href, load = extract) {
  const blocks = [];
  let missing = 0;
  const start = Date.now();
  let next = href;
  for (let i = 0; next && i < 18; i++) {
    let data;
    try {
      if (i && Date.now() - start > 8500) break;
      data = await load(next);
    } catch (error) {
      if (!blocks.length) throw error;
      return {
        href,
        blocks,
        partial: true,
        next,
        reason: ["refused", "restricted", "empty"].includes(error.message)
          ? error.message
          : "temporary",
        missing,
      };
    }
    blocks.push(...data.blocks);
    missing += data.missing || 0;
    next = data.next;
  }
  return { href, blocks, partial: !!next, next, missing };
}
async function gutenberg(id, ctx) {
  const key = "https://lyrain.cn/library/api/read/pg/" + id;
  const hit = await caches.default.match(key);
  if (hit) return hit;
  const r = await fetch(
    "https://www.gutenberg.org/cache/epub/" + id + "/pg" + id + ".txt",
    { redirect: "manual", signal: AbortSignal.timeout(12000) },
  );
  if (
    !r.ok ||
    !r.headers.get("content-type")?.includes("text/plain") ||
    Number(r.headers.get("content-length")) > 9000000
  )
    return response({}, 502);
  const res = new Response(r.body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public,max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
  ctx.waitUntil(caches.default.put(key, res.clone()).catch(() => {}));
  return res;
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (
      req.method !== "GET" ||
      u.search ||
      !["lyrain.cn", "localhost"].includes(u.hostname)
    )
      return response({}, 404);
    if (/^\/library\/api\/read\/(?:art|bgm)\//.test(u.pathname))
      return animeResponse(u.pathname, ctx);
    const airing = u.pathname.match(
      /^\/library\/api\/read\/airing\/(\d{1,9}|c[0-9a-f]{1,8})$/,
    );
    if (airing) return programResponse(airing[1], programs);
    const pg = u.pathname.match(/^\/library\/api\/read\/pg\/(\d{1,7})$/);
    if (pg && books["pg" + pg[1]])
      return gutenberg(pg[1], ctx).catch(() => response({}, 502));
    const match = u.pathname.match(
      /^\/library\/api\/read\/(\d+)\/(index|\d{1,5})$/,
    );
    const entry = match && books[match[1]];
    if (!entry) return response({}, 404);
    try {
      let href;
      if (typeof entry === "string") {
        const rows = await directory(entry);
        if (match[2] === "index") return response(rows);
        href = rows[match[2]]?.[1];
      } else href = chapterURL(entry, Number(match[2]));
      if (!href) return response({}, 404);
      const data = await readPages(href);
      return response(data);
    } catch (error) {
      const reason = [
        "restricted",
        "refused",
        "empty",
        "directory",
        "upstream",
      ].includes(error.message)
        ? error.message
        : "temporary";
      return response(
        { reason, error: "本章暂时无法读取，请在原站确认是否公开。" },
        502,
      );
    }
  },
};
