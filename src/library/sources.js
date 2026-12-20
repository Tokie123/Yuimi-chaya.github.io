export function url(value, base = location.href) {
  if (typeof value !== "string" || !value.trim()) throw Error("缺少资源地址");
  const u = new URL(value, base);
  if (
    (u.protocol !== "https:" &&
      !(u.protocol === "http:" && u.origin === location.origin)) ||
    u.username ||
    u.password
  )
    throw Error("请使用 HTTPS 地址");
  return u.href;
}
export async function resource(address, signal) {
  const r = await fetch(url(address), {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: signal || AbortSignal.timeout(18000),
  });
  if (!r.ok) throw Error("来源响应 " + r.status);
  return r;
}
export const json = async (address, signal) =>
  (await resource(address, signal)).json();
export function splitText(str) {
  const txt = str.replaceAll("\r", "").trim();
  const m = [
    ...txt.matchAll(
      /^[ \t　]*(?:第[〇零一二三四五六七八九十百千两○Ｏ0-9]+[章回节卷话]|楔子|序章|后记|尾声|Chapter +(?:\d+|[IVXLCDM]+))(?:[ \t:：、.　][^\n]{0,70}|$)/gim,
    ),
  ].filter((v) => !v[0].includes("\n"));
  // Printed tables of contents often repeat the chapter numbers without any body text.
  const first = m[0]?.[0].trim().match(/^chapter +(\d+|[IVXLCDM]+)\b/i)?.[1];
  if (first && txt.includes("PROJECT GUTENBERG")) {
    const repeat = m.findIndex(
      (v, i) =>
        i > 0 &&
        v[0]
          .trim()
          .match(/^chapter +(\d+|[IVXLCDM]+)\b/i)?.[1]
          ?.toUpperCase() === first.toUpperCase(),
    );
    if (
      repeat > 0 &&
      txt
        .slice(m[0].index, m[repeat].index)
        .split("\n")
        .filter((s) => s.trim()).length <=
        repeat * 2
    )
      m.splice(0, repeat);
  }
  if (!m.length) return [{ title: "正文", blocks: [txt] }];
  const parts = m.map((v, i) => ({
    title: v[0].trim(),
    blocks: [txt.slice(v.index + v[0].length, m[i + 1]?.index).trim()],
  }));
  if (m[0].index > 200)
    parts.unshift({ title: "序", blocks: [txt.slice(0, m[0].index)] });
  return parts;
}
export function validate(data, address) {
  if (
    !data?.name?.trim() ||
    !Array.isArray(data.items) ||
    !data.items.length ||
    data.items.length > 10000
  )
    throw Error("请检查源名称和 items 目录");
  const items = data.items.map((v) => {
    if (
      !["anime", "book"].includes(v.kind) ||
      !v.title?.trim() ||
      !Array.isArray(v.parts) ||
      !v.parts.length
    )
      throw Error("每部作品需要 kind、title 和 parts");
    const parts = v.parts.map((p, i) => {
      const title = String(p.title || i + 1);
      if (p.url) return { title, url: url(p.url, address) };
      if (v.kind !== "book" || !p.blocks?.length)
        throw Error("章节缺少 url 或 blocks");
      return {
        title,
        blocks: p.blocks.map((b) =>
          typeof b === "string"
            ? b
            : {
                image: url(b.image, address),
                caption: String(b.caption || ""),
              },
        ),
      };
    });
    return {
      kind: v.kind,
      title: v.title.trim(),
      author: String(v.author || ""),
      cover: v.cover ? url(v.cover, address) : null,
      year: String(v.year || ""),
      parts,
    };
  });
  return { name: data.name.trim(), address, items };
}
export async function readFile(file) {
  if (file.size > 60 * 1024 ** 2)
    throw Error("文件过大，请使用 60 MB 以内的文件");
  const title = file.name.replace(/\.[^.]+$/, "");
  if (/\.json$/i.test(file.name))
    return validate(JSON.parse(await file.text()));
  const parts = /\.epub$/i.test(file.name)
    ? await epub(file)
    : splitText(await file.text());
  return {
    name: "本地 · " + title,
    items: [{ kind: "book", title, author: "本地导入", parts }],
  };
}
async function epub(file) {
  const { unzipSync, strFromU8 } = await import("fflate");
  let total = 0;
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if ((total += f.originalSize) > 140 * 1024 ** 2)
        throw Error("解压后超过 140 MB");
      return /\.(xml|opf|x?html?|jpe?g|png|gif|webp|avif)$/i.test(f.name);
    },
  });
  function doc(path) {
    if (!zip[path]) throw Error("找不到 EPUB 文件 " + path);
    return new DOMParser().parseFromString(
      strFromU8(zip[path]),
      "application/xml",
    );
  }
  const path = (base, href) =>
    decodeURIComponent(
      new URL(href, "https://book.local/" + base).pathname.slice(1),
    );
  const root = doc("META-INF/container.xml")
    .querySelector("rootfile")
    ?.getAttribute("full-path");
  const opf = doc(root),
    entries = new Map(
      [...opf.querySelectorAll("manifest item")].map((n) => [
        n.id,
        path(root, n.getAttribute("href")),
      ]),
    );
  const parts = [];
  for (const ref of opf.querySelectorAll("spine itemref")) {
    const file = entries.get(ref.getAttribute("idref"));
    if (!file || !zip[file]) continue;
    const page = doc(file),
      blocks = [];
    for (const n of page.querySelectorAll(
      "body p,body h1,body h2,body h3,body li,body img,body image,body div",
    )) {
      if (["img", "image"].includes(n.localName)) {
        const src =
          n.getAttribute("src") ||
          n.getAttribute("href") ||
          n.getAttribute("xlink:href");
        if (!src) continue;
        const key = path(file, src),
          ext = key.split(".").pop().toLowerCase().replace("jpg", "jpeg");
        if (zip[key] && /^(png|jpeg|webp|gif|avif)$/.test(ext))
          blocks.push({
            bytes: zip[key],
            mime: "image/" + ext,
            caption: n.getAttribute("alt") || "",
          });
      } else if (!n.querySelector("p,h1,h2,h3,li,div") && n.textContent.trim())
        blocks.push(n.textContent.trim());
    }
    const title =
      page.querySelector("h1,h2,h3,title")?.textContent?.trim() ||
      "第 " + (parts.length + 1) + " 节";
    if (blocks.length) parts.push({ title, blocks });
  }
  if (!parts.length) throw Error("未能读取正文，请使用无 DRM 的标准 EPUB");
  return parts;
}
export function database(action, item) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("lyrain-library", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("sources", { keyPath: "name" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        t = db.transaction("sources", "readwrite"),
        store = t.objectStore("sources");
      const op =
        action === "get"
          ? store.getAll()
          : action === "put"
            ? store.put(item)
            : store.delete(item);
      t.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      t.onabort = () => {
        db.close();
        reject(t.error);
      };
    };
  });
}

// A public MacCMS detail feed can contain several routes and unrelated media.
// Keep only animation rows with directly playable HTTPS episodes.
export async function subscribe(address) {
  const endpoint = url(address);
  const res = await resource(endpoint);
  if (/\.(txt|epub)$/i.test(new URL(endpoint).pathname)) {
    const name = decodeURIComponent(
      new URL(endpoint).pathname.split("/").pop(),
    );
    const s = await readFile(new File([await res.blob()], name));
    return { ...s, address: endpoint, name: "订阅 · " + s.items[0].title };
  }
  const data = await res.json();
  if (!Array.isArray(data.list)) return validate(data, endpoint);
  const items = [];
  for (const row of data.list) {
    if (!/动漫|动画|番剧/.test(row.type_name) || !row.vod_play_url) continue;
    const groups = row.vod_play_url.split("$$$").map((group) =>
      group
        .split("#")
        .map((ep) => ep.split("$"))
        .filter(([, src]) =>
          /^https:\/\/.+\.(m3u8|mp4|webm)($|[?#])/i.test(src),
        ),
    );
    const episodes = groups.sort((a, b) => b.length - a.length)[0];
    if (!episodes?.length) continue;
    items.push({
      kind: "anime",
      title: row.vod_name,
      year: row.vod_year,
      cover: row.vod_pic?.startsWith("https://") ? row.vod_pic : null,
      parts: episodes.map(([title, url]) => ({ title, url })),
    });
  }
  if (!items.length)
    throw Error(
      "当前页没有可用的动画直链，请使用含 vod_play_url 的 ac=detail 动漫分类地址",
    );
  return validate({ name: new URL(endpoint).hostname, items }, endpoint);
}
