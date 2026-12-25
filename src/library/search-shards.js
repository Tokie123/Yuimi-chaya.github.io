import { normalize, workKey } from "./catalog.js";

// Partition by history key so favorites do not need to download an entire catalog.
export function bucket(id) {
  let n = 0;
  for (const c of id) n = (31 * n + c.codePointAt(0)) >>> 0;
  return (id.startsWith("anime:") ? 4 : 0) + (n % 4);
}
export function splitIndex({ books, anime }) {
  const lookup = Object.create(null);
  const chunks = Array.from({ length: 8 }, () => []);
  for (const [kind, rows] of [
    ["book", books],
    ["anime", anime],
  ]) {
    for (const row of rows) {
      const [name, desc, full] = row;
      const id = workKey(kind, name, kind === "book" ? "" : desc);
      const index = bucket(id);
      chunks[index].push(row);
      const text = normalize(
        (kind === "book" ? "小说" : "番剧") +
          name +
          desc +
          (full ? "站内全文" : ""),
      );
      for (const letter of new Set(text))
        lookup[letter] = (lookup[letter] || 0) | (1 << index);
    }
  }
  return { chunks, lookup };
}
export function neededBuckets(lookup, query, ids) {
  let mask = 255;
  if (ids) mask = ids.reduce((bits, id) => bits | (1 << bucket(id)), 0);
  if (lookup) for (const letter of query.join("")) mask &= lookup[letter] || 0;
  return Array.from({ length: 8 }, (_, i) => i).filter((i) => mask & (1 << i));
}
