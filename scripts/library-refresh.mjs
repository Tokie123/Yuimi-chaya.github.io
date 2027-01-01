import { indexPrograms, recentListings } from "./airing.mjs";
// Refresh public listings in the Pages artifact. Never delete an existing chapter.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
  partCount,
  splitCatalog,
  packCatalog,
  unpackCatalog,
} from "../src/library/catalog-parts.js";
import { calendarRows } from "../src/library/catalog.js";
const root = process.argv[2] || "dist/library";
const read = (n) => JSON.parse(fs.readFileSync(root + "/" + n + ".json"));
const write = (n, v) =>
  fs.writeFileSync(root + "/" + n + ".json", JSON.stringify(v));
const fetchText = async (u) => {
  const r = await fetch(u, {
    signal: AbortSignal.timeout(5000),
    headers: {
      "User-Agent": "Tokie123/lyrain-library (https://lyrain.cn/library/)",
    },
  });
  if (!r.ok) throw Error(String(r.status));
  return r.text();
};
let days = read("schedule");
try {
  const data = JSON.parse(await fetchText("https://api.bgm.tv/calendar"));
  if (data.length === 7 && data.every((d) => d.items?.length)) {
    days = calendarRows(data, days);
    write("schedule", days);
  }
} catch {
  console.warn("Using local calendar");
}
const shows = read("shows"),
  books = read("web");
let total = indexPrograms({
  shows,
  days,
  read,
  write,
  entries: await recentListings(fetchText),
});
const tasks = [];
for (const b of books.filter(
  (b) =>
    b.name === "番茄小说" && b.page.startsWith("https://fanqienovel.com/page/"),
)) {
  tasks.push(async () => {
    const str = await fetchText(b.page),
      n = b.web.slice(0, -5),
      old = read(n);
    const rows = Array.from(
      str.matchAll(
        /href="(\/reader\/\d+)" class="chapter-item-title" target="_blank">([^<]+)/g,
      ),
      (m) => [m[2], "https://fanqienovel.com" + m[1]],
    );
    if (rows.length > old.length && old.every((p, i) => p[1] === rows[i][1])) {
      write(n, rows);
      b.size = rows.length;
      total++;
    }
  });
}
async function run() {
  while (tasks.length) {
    try {
      await tasks.shift()();
    } catch {
      console.warn("Listing unavailable, retained snapshot");
    }
    await new Promise((r) => setTimeout(r, 400));
  }
}
await Promise.all([run(), run()]);
write("web", books);
write("shows", shows);
console.log("Updated listings:", total);

// Independent compressed parts let the browser keep useful results on a slow connection.
import { gzipSync } from "node:zlib";
for (const name of ["extra-books", "editions"]) {
  const original = fs.readFileSync(root + "/" + name + ".json");
  fs.writeFileSync(
    root + "/" + name + ".bin",
    gzipSync(original, { level: 9 }),
  );
}
// Keep serving the sequential layout to tabs running the previous bundle.
const stride = Math.ceil(shows.length / partCount);
const versions = splitCatalog(shows).map((rows, i) => {
  const legacy = shows.slice(stride * i, stride * (i + 1));
  fs.writeFileSync(
    root + "/catalog-" + i + ".bin",
    gzipSync(JSON.stringify(legacy), { level: 9 }),
  );
  // Validate against the same public JSON a legacy client would see.
  // If upstream adds nullable fields, keep the original rows for this part.
  const source = JSON.stringify(rows);
  const published = JSON.parse(source);
  let packed = JSON.stringify(packCatalog(published));
  if (!isDeepStrictEqual(unpackCatalog(JSON.parse(packed)), published)) {
    console.warn("Preserving original fields for catalog part " + i);
    packed = source;
  }
  const bytes = gzipSync(packed, { level: 9 });
  fs.writeFileSync(root + "/catalog-v2-" + i + ".bin", bytes);
  return createHash("sha256").update(bytes).digest("hex").slice(0, 16);
});
// The HTML is built before the listings refresh. Bind it to the final bytes
// so a design-only redeploy doesn't invalidate every cached catalog file.
const htmlPath = root + "/index.html";
if (fs.existsSync(htmlPath)) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const next = html.replace(
    /"partVersions":(?:null|\[[\da-f",]*\])/,
    '"partVersions":' + JSON.stringify(versions),
  );
  fs.writeFileSync(htmlPath, next);
}
