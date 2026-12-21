// Treat saved documents as data only. Never insert their DOM into the page.
export function savedChapter(source, base) {
  const node = document.createElement("template");
  node.innerHTML = source;
  const body = node.content.querySelector(
    ".article-text,#TextContent,#ChapterBody,.p-novel__body,#readArea .p,.content[data-prescription='0'],.contson,article,main",
  );
  if (!body) throw Error("没有找到章节正文");
  body
    .querySelectorAll(
      "script,style,button,form,nav,iframe,ins,svg,rt,rp,noscript,.copy,.dag,[hidden]",
    )
    .forEach((n) => n.remove());
  const blocks = [];
  let text = "";
  function flush() {
    const line = text.trim();
    text = "";
    if (line) blocks.push(line);
  }
  function walk(n) {
    if (n.nodeType === Node.TEXT_NODE) {
      text += n.textContent;
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    if (n.localName === "img") {
      const src =
        n.getAttribute("data-src") ||
        n.getAttribute("data-original") ||
        n.getAttribute("data-url") ||
        n.getAttribute("data-lazy-src") ||
        n.getAttribute("src");
      if (!src) return;
      try {
        const u = new URL(src, base);
        if (
          !/^https?:$/.test(u.protocol) ||
          u.username ||
          u.password ||
          u.port ||
          !/\.(webp|avif|jpg|jpeg|gif|png)(?:!min\d{2,4}jpg)?$/i.test(u.pathname)
        )
          return;
        if (
          u.origin !== new URL(base).origin &&
          !/^(rin\.linovel\.net|(?:img\d*|i)\.readpai\.com|rs\.sfacg\.com|[\w.-]+\.mitemin\.net|[\w.-]+\.17k\.com|[\w.-]+\.zongheng\.com)$/.test(
            u.hostname,
          )
        )
          return;
        u.protocol = "https:";
        flush();
        blocks.push({
          image: u.href,
          caption: (n.getAttribute("alt") || "").slice(0, 90),
        });
      } catch {}
      return;
    }
    const block = /^(p|div|br|li|h[1-6])$/.test(n.localName);
    if (block) flush();
    n.childNodes.forEach(walk);
    if (block) flush();
  }
  walk(body);
  flush();
  if (
    !blocks.length ||
    blocks.some((t) => typeof t === "string" && /[\uE000-\uF8FF]/.test(t))
  )
    throw Error("此文件没有可读的公开正文");
  return blocks;
}
