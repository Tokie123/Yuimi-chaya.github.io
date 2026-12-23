import { readFileSync } from "node:fs";
import { eligible } from "./catalog.js";
export const listing = (file: string) =>
  JSON.parse(readFileSync("public/library/" + file + ".json", "utf8"));
export const shows = listing("shows"),
  web = listing("web");
export const counts = eligible(
  shows,
  web.concat(listing("extra-books"), listing("editions")),
  listing("aozora"),
);

// A small, manually checked collection, independent of bulk source thresholds.
export const curated = listing("linovel");
counts["轻之文库"] = new Set(curated.map((b: { page: string }) => b.page)).size;
export const complete = listing("complete");
for (const { name } of complete) counts[name] = (counts[name] || 0) + 1;
counts["纵横中文网"] = web.filter(
  (b: { name: string }) => b.name === "纵横中文网",
).length;
// These locally stored editions have complete, ordered chapter lists.
for (const b of listing("editions")) {
  if (!["23910", "23835", "24239", "25124", "25376"].includes(b.pg)) continue;
  const parts = listing(b.pg);
  complete.push({
    ...b,
    size: parts.length,
    unit: b.pg === "24239" ? "卷" : "回",
  });
}
