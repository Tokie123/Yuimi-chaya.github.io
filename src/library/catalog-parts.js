import { workKey } from "./catalog.js";

export const partCount = 6;

// Keep requests at the level of public catalog files, without putting a
// visitor's titles or local identifiers into URLs.
export function partFor(id) {
  let n = 0;
  for (const c of id) n = (31 * n + c.codePointAt(0)) >>> 0;
  return n % partCount;
}

export function splitCatalog(shows) {
  const parts = Array.from({ length: partCount }, () => []);
  shows.forEach((show, ordinal) => {
    const id = workKey("anime", show.title, show.year);
    parts[partFor(id)].push({ ...show, ordinal });
  });
  return parts;
}

export function catalogParts(versions, ids) {
  if (
    !ids?.length ||
    versions?.length !== partCount ||
    ids.some((id) => id.startsWith("anime:bgm:"))
  ) {
    return Array.from({ length: partCount }, (_, i) => i);
  }
  return [...new Set(ids.map(partFor))];
}

export function inCatalogOrder(parts) {
  return parts.flat().sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0));
}

// Group like fields before gzip. Public row order and the source-specific
// index are distinct, even though they agree for almost all entries.
export function packCatalog(rows) {
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const columns = {};
  for (const key of keys) {
    if (key === "ordinal") continue;
    columns[key] = rows.map((row, i) => {
      const value = row[key];
      if (key === "index") {
        const gap = row.ordinal - (rows[i - 1]?.ordinal || 0);
        return row.ordinal === value ? gap : [gap, value];
      }
      if (key === "sites" && value) {
        return Object.fromEntries(
          Object.entries(value).map(([site, entry]) => [
            site,
            entry.length === 2 && entry[1] === row.title ? entry[0] : entry,
          ]),
        );
      }
      return value;
    });
  }
  return columns;
}

export function unpackCatalog(columns) {
  if (Array.isArray(columns)) return columns;
  const keys = Object.keys(columns);
  let ordinal = 0;
  return columns.title.map((title, i) => {
    const row = {};
    for (const k of keys) {
      const v = columns[k][i];
      if (v != null && k !== "__proto__") row[k] = v;
    }
    const index = row.index;
    ordinal += Array.isArray(index) ? index[0] : index;
    row.ordinal = ordinal;
    row.index = Array.isArray(index) ? index[1] : ordinal;
    if (row.sites) {
      for (const [site, entry] of Object.entries(row.sites)) {
        if (typeof entry === "string") row.sites[site] = [entry, title];
      }
    }
    return row;
  });
}
