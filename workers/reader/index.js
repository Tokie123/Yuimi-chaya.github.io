// Deploy as a small, read-only Worker. The build injects a fixed chapter manifest.
const books = /*MANIFEST*/ {};
const profiles = {
  "www.linovelib.com": ["#TextContent p", "#TextContent img"],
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
  "www.gushiwen.cn": [".contson p", ".contson img"],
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
    throw Error("unavailable");
  const blocks = [];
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
    .on(profile[0] + " br", { element: flush })
    .on(profile[1], {
      element(el) {
        const src =
          el.getAttribute("data-src") ||
          el.getAttribute("data-original") ||
          el.getAttribute("src");
        if (!src) return;
        const pic = new URL(decode(src), u);
        if (
          !/^(?:www\.linovelib\.com|(?:img\d*|i)\.readpai\.com|rs\.sfacg\.com|[a-z0-9.-]+\.mitemin\.net|[a-z0-9.-]+\.17k\.com|[a-z0-9.-]+\.zongheng\.com|www\.gushiwen\.cn)$/i.test(
            pic.hostname,
          ) ||
          !/^https?:$/.test(pic.protocol) ||
          pic.username ||
          pic.password ||
          pic.port ||
          !/\.(?:png|jpe?g|webp|avif)$/i.test(pic.pathname)
        )
          return;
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
    throw Error("unavailable");
  return { blocks, next };
}
export default {
  async fetch(req) {
    const u = new URL(req.url);
    if (
      req.method !== "GET" ||
      u.search ||
      !["lyrain.cn", "localhost"].includes(u.hostname)
    )
      return response({}, 404);
    const match = u.pathname.match(/^\/library\/api\/read\/(\d+)\/(\d+)$/);
    const href = match && books[match[1]]?.[match[2]];
    if (!href) return response({}, 404);
    try {
      const blocks = [];
      let next = href;
      for (let i = 0; next && i < 6; i++) {
        const data = await extract(next);
        blocks.push(...data.blocks);
        next = data.next;
      }
      if (next) throw Error("incomplete");
      return response({ href, blocks });
    } catch {
      return response(
        { error: "本章暂时无法读取，请在原站确认是否公开。" },
        502,
      );
    }
  },
};
