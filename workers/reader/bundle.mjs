import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";
import { catalogKey } from "../../src/library/airing.js";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const manifest = {};
for (const book of JSON.parse(read("../../public/library/web.json"))) {
  if (
    ![
      "Linovelib",
      "菠萝包 SF",
      "小説家になろう",
      "17K 小说网",
      "纵横中文网",
      "古文岛",
    ].includes(book.name)
  )
    continue;
  const id = book.web.match(/^web-(\d+)\.json$/)[1];
  manifest[id] = JSON.parse(read("../../public/library/" + book.web)).map(
    ([, url]) => {
      const u = new URL(url);
      if (
        u.origin !== new URL(book.page).origin ||
        u.protocol !== "https:" ||
        u.username ||
        u.password
      )
        throw Error("Invalid catalog link");
      return url;
    },
  );
}
const snapshots = JSON.parse(read("linovel-index.json"));
for (const { serial, page } of JSON.parse(
  read("../../public/library/linovel.json"),
)) {
  const id = page.match(
    /^https:\/\/www\.linovel\.net\/book\/(\d+)\.html$/,
  )?.[1];
  if (!id || serial !== "916" + id || manifest[serial])
    throw Error("Invalid Linovel directory");
  const rows = snapshots[serial];
  if (!rows?.length) throw Error("Missing Linovel snapshot");
  manifest[serial] = {
    page,
    rows: rows.map(([title, chapter]) => {
      if (!title || !/^\d+$/.test(chapter)) throw Error("Invalid chapter");
      return [title, page.slice(0, -5) + "/" + chapter + ".html"];
    }),
  };
}
for (const { serial, page } of JSON.parse(
  read("../../public/library/extra-books.json"),
)) {
  if (
    !/^\d+$/.test(serial) ||
    manifest[serial] ||
    !/^https:\/\/(?:www\.linovelib\.com\/novel\/\d+\.html|book\.sfacg\.com\/Novel\/\d+\/|www\.17k\.com\/list\/\d+\.html|www\.gushiwen\.cn\/guwen\/book_\w+\.aspx)$/.test(
      page,
    )
  )
    throw Error("Invalid or duplicate directory");
  manifest[serial] = page;
}
for (const { pg, serial, narou, size } of JSON.parse(
  read("../../public/library/editions.json"),
)) {
  if (pg && /^\d+$/.test(pg)) {
    manifest["pg" + pg] = true;
    continue;
  }
  if (
    !/^915\d+$/.test(serial) ||
    manifest[serial] ||
    !/^n\d{4}[a-z]+$/.test(narou) ||
    !Number.isInteger(size) ||
    size < 1 ||
    size > 50000
  )
    throw Error("Invalid edition");
  manifest[serial] = { narou, size };
}
const programs = Object.fromEntries(
  JSON.parse(read("../../public/library/schedule.json"))
    .flat()
    .map(([id, title, { date, eps, original }]) => [
      id,
      [title, date, eps, original],
    ]),
);
for (const show of JSON.parse(read("../../public/library/shows.json"))) {
  const key = catalogKey(show);
  if (!key) continue;
  if (
    programs[key] &&
    (programs[key][0] !== show.title || programs[key][1] !== show.year)
  )
    throw Error("Ambiguous series lookup");
  programs[key] = [show.title, show.year, 0];
}
const source = read("index.js")
  .replace(/\/\*MANIFEST\*\/\s*\{\}/, () => JSON.stringify(manifest))
  .replace(/\/\*PROGRAMS\*\/\s*\{\}/, () => JSON.stringify(programs));
export const script = buildSync({
  stdin: {
    contents: source,
    resolveDir: fileURLToPath(new URL(".", import.meta.url)),
  },
  platform: "browser",
  bundle: true,
  write: false,
  format: "esm",
  target: "es2022",
  minify: true,
}).outputFiles[0].text;
if (!script.includes("https://www.linovelib.com/novel/"))
  throw Error("Missing chapter manifest");
