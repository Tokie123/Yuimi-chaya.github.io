// Start the active page's module graph with the HTML. Keep optional dialogs,
// viewers and other routes out of the cold-load queue.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { posix } from "node:path";
import vm from "node:vm";
import { transformSync } from "esbuild";
import { pathToFileURL } from "node:url";

const root = new URL("../dist/", import.meta.url);
const assets = new URL("_astro/", root);

// The first-paint scripts are inline so there is no network hop. Astro leaves
// them verbatim. Keep data blocks, modules and marked scripts byte-for-byte.
export function compactBootstrap(html) {
  return html.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (tag, attributes, source) => {
      if (attributes.trim() || !/\}\)\(\);\s*$/.test(source)) return tag;
      const { code } = transformSync(source, {
        minify: true,
        charset: "utf8",
        target: "es2020",
        legalComments: "inline",
      });
      if (
        /<\/script/i.test(code) ||
        Buffer.byteLength(code) >= Buffer.byteLength(source)
      )
        return tag;
      return "<script>" + code.trim() + "</script>";
    },
  );
}

// A cached document can outlive its hashed module on Pages. Check only a
// failed, local startup resource. A slow/offline request must never reload.
export function recoverStartup() {
  const page = new URL(location.href);
  const flag = "_ui_retry";
  const retried = page.searchParams.has(flag);
  if (retried) {
    page.searchParams.delete(flag);
    history.replaceState(history.state, "", page);
  }
  let checking = false;
  let edited = false;
  const protect = () => { edited = true; };
  const failed = async ({ target }) => {
    if (checking || !target?.matches?.(
      'script[type="module"][src^="/_astro/"],link[rel="modulepreload"][href^="/_astro/"]'
    )) return;
    const file = new URL(target.src || target.href);
    if (file.origin !== page.origin) return;
    checking = true;
    try {
      const response = await fetch(file, {method:"HEAD", cache:"no-store", credentials:"omit", referrerPolicy:"no-referrer"});
      if (![404,410].includes(response.status) || page.href !== location.href) return;
      if (!retried && !edited) {
        page.searchParams.set(flag, "1");
        location.replace(page.href);
        return;
      }
      const notify = () => {
        const a = document.createElement("a");
        a.textContent = "页面已更新，点此重新打开";
        a.href = page.href;
        a.style.cssText = "position:fixed;inset:10px 12px auto;z-index:99999;background:#81345b;color:white;text-align:center;padding:12px;border-radius:14px";
        document.body.prepend(a);
      };
      if (document.body) notify();
      else addEventListener("DOMContentLoaded",notify,{once:true});
    } catch {
      // Connection failures and offline visits keep the original page intact.
    }
  };
  addEventListener("input",protect,{once:true,capture:true});
  addEventListener("error",failed,true);
  addEventListener("load",()=>removeEventListener("error",failed,true),{once:true});
}

export function insertHints(html, files) {
  const unique = [...new Set(files)].filter(
    (file) =>
      /^[\w.-]+\.js$/.test(file) &&
      !html.includes('rel="modulepreload" href="/_astro/' + file + '"'),
  );
  if (!unique.length) return html;
  const links = unique
    .map((file) => '<link rel="modulepreload" href="/_astro/' + file + '">')
    .join("");
  return html.replace("</head>", links + "</head>");
}

// Only inline small build outputs whose URLs stay valid at the page URL.
export async function embedStyles(html, readCss) {
  const links = [
    ...html.matchAll(
      /<link rel="stylesheet" href="\/_astro\/([\w.-]+\.css)">/g,
    ),
  ];
  let size = 0;
  for (const [link, name] of links) {
    const css = await readCss(name);
    const unsafe =
      /<\/style|@import/i.test(css) ||
      [...css.matchAll(/url\(\s*['"]?([^'")]+)/gi)].some(
        ([, u]) => !u.startsWith("/") && !u.startsWith("data:"),
      );
    if (unsafe || size + Buffer.byteLength(css) > 75000) continue;
    size += Buffer.byteLength(css);
    html = html.replace(
      link,
      () => "<style data-page-theme>" + css + "</style>",
    );
  }
  return html;
}
// The ticket button must work on first paint, even when connections to
// static assets stall. Only the short, self-contained story entry qualifies.
export async function embedRide(html, readCode) {
  const match = html.match(/<script type="module" src="\/_astro\/(Ride\.[\w.-]+\.js)"><\/script>/);
  if (!match) throw Error("Missing Night Line entry");
  const code = await readCode(match[1]);
  if (Buffer.byteLength(code) > 8000 || /<\/script|\bimport\b/i.test(code))
    throw Error("Review Night Line module before embedding");
  return html.replace(match[0], () => '<script type="module">' + code + '</script>');
}

async function prime() {
  const names = await readdir(assets);
  const rides = JSON.parse(await readFile(new URL("../src/station/episodes.json", root), "utf8"));
  for (const { href } of rides) {
    const page = new URL(href.slice(1) + "index.html", root);
    const html = await readFile(page, "utf8");
    const asset = name => readFile(new URL(name, assets), "utf8");
    await writeFile(page, await embedRide(await embedStyles(html, asset), asset));
  }
  const graph = new Map();
  async function collect(name, out) {
    if (out.has(name)) return;
    if (!names.includes(name)) throw Error("Missing entry dependency " + name);
    out.add(name);
    if (!graph.has(name)) {
      const code = await readFile(new URL(name, assets), "utf8");
      graph.set(name, new vm.SourceTextModule(code).dependencySpecifiers);
    }
    for (const specifier of graph.get(name)) {
      if (/^\.\/[\w.-]+\.js$/.test(specifier))
        await collect(posix.basename(specifier), out);
    }
  }
  for (const [page, immediate] of [
    ["index.html", "dashboard"],
    ["nav/index.html", "garden-mode"],
    ["library/index.html", null],
    ["journal/index.html", null],
    ["elysia/index.html", null],
    ["library/picks/index.html", null],
  ]) {
    const file = new URL(page, root);
    const html = await readFile(file, "utf8");
    const files = new Set();
    for (const [, name] of html.matchAll(
      /<script\b[^>]*\bsrc="\/_astro\/((?:Layout|library|journal|index|picks)\.[\w.-]+\.js)"/g,
    )) {
      await collect(name, files);
    }
    // These dynamic imports run on every visit to the respective page.
    const extra =
      immediate &&
      names.find((n) => n.startsWith(immediate + ".") && n.endsWith(".js"));
    if (extra) await collect(extra, files);
    if (files.size > 7) throw Error("Review initial module graph for " + page);
    const output =
      page === "index.html"
        ? html
        : await embedStyles(html, (name) =>
            readFile(new URL(name, assets), "utf8"),
          );
    const guarded = output.replace(/<meta charset="utf-8"\s*\/?>/i, (tag) =>
      tag + "<script>(" + recoverStartup.toString() + ")();</script>"
    );
    if (guarded === output) throw Error("Missing early charset in " + page);
    await writeFile(file, insertHints(compactBootstrap(guarded), files));
    console.log(page, files.size, "early modules");
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await prime();
