import { readFile, stat, readdir } from "node:fs/promises";

const root = new URL("../dist/", import.meta.url);
const site = "https://lyrain.cn";
const checked = new Set();
const errors = [];
async function verify(value, source) {
  const url = new URL(value.replaceAll("&amp;", "&"), new URL(source, site));
  if (url.origin !== site || checked.has(url.pathname)) return;
  checked.add(url.pathname);
  const file = new URL("." + url.pathname, root);
  let data = await stat(file).catch(() => null);
  if (data?.isDirectory()) data = await stat(new URL(file.href.replace(/\/?$/, "/index.html"))).catch(() => null);
  if (!data?.isFile()) errors.push(source + " → " + url.pathname);
}

for (const path of await readdir(root, {recursive:true})) {
  const key = path.replaceAll("\\", "/");
  if (!key.endsWith(".html") || key.startsWith("arcade/")) continue;
  const html = await readFile(new URL(key, root), "utf8");
  for (const [, href] of html.matchAll(/<(?:a|link|img|script)\s[^>]*?\b(?:href|src|data-near)="([^"]+)"/g)) {
    if (href.startsWith("#") || href.startsWith("data:")) continue;
    await verify(href, "/" + key);
  }
}
const catalog = JSON.parse(await readFile(new URL("lab-index.json", root), "utf8"));
const anchors = new Map();
for (const [, name, href] of catalog) {
  const target = new URL(href, site);
  if (target.origin === site && target.hash && target.pathname.endsWith("/")) {
    if (!anchors.has(target.pathname)) {
      const file = new URL("." + target.pathname + "index.html", root);
      const html = await readFile(file, "utf8");
      anchors.set(target.pathname, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
    }
    if (!anchors.get(target.pathname).has(decodeURIComponent(target.hash.slice(1))))
      errors.push("Missing search destination: " + name + " → " + href);
  }
  if (!/^https?:$/.test(target.protocol)) throw new Error("Unsupported URL for " + name);
  await verify(href, "/lab-index.json");
}
if (errors.length) throw new Error(errors.join("\n"));
console.log("PASS", checked.size, "local targets and", catalog.length, "search entries");
