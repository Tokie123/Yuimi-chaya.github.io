import { readFileSync } from "node:fs";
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
export const script = read("index.js").replace(/\/\*MANIFEST\*\/\s*\{\}/, () =>
  JSON.stringify(manifest),
);
if (!script.includes("https://www.linovelib.com/novel/"))
  throw Error("Missing chapter manifest");
