import { namesFor, releaseKey } from "../src/library/airing.js";
import { programMatch, providers } from "../workers/reader/programs.js";

const categories = {
  非凡: [29, 30, 31],
  电影天堂: [29, 30, 31, 37],
  魔都: [1, 2, 3, 5],
  红牛: [36, 37, 38, 20],
  无尽: [29, 30, 31, 33],
  最大: [29, 30, 31, 39],
};

// Refresh recent animation listings in batches, including western series and
// movies. Missing pages leave the last verified snapshot intact.
export async function recentListings(get) {
  const input = {};
  await Promise.all(
    Object.entries(categories).map(async ([name, types]) => {
      const [host] = providers[name];
      const entries = (input[name] = []);
      for (const t of types) {
        try {
          const url =
            "https://" +
            host +
            "/api.php/provide/vod/?ac=detail&pg=1&pagesize=100&t=" +
            t;
          const list = JSON.parse(await get(url)).list;
          if (Array.isArray(list))
            entries.push(
              ...list.filter((v) => v && typeof v.vod_name === "string"),
            );
        } catch {
          console.warn("Retained snapshot:", name, t);
        }
      }
    }),
  );
  return input;
}

export function indexPrograms({ shows, days, read, write, entries }) {
  const byID = new Map(shows.map((i) => [i.id, i]));
  const changes = new Map();
  let next = Math.max(...shows.map((i) => i.index)) + 1,
    updates = 0;
  for (const row of days.flat()) {
    const [id, title, data] = row;
    const item = byID.get(id);
    const index = item?.index ?? next;
    const file = "routes-" + (index % 96);
    const routes = [];
    const aliases = new Set(namesFor(id, title, data));
    for (const [name, list] of Object.entries(entries)) {
      const matches = new Map();
      for (const entry of list) {
        const parts = programMatch(name, entry, row);
        if (parts) matches.set(parts[0][1], [parts, entry.vod_name]);
      }
      if (matches.size !== 1) continue;
      const [parts, alias] = [...matches.values()][0];
      if (parts.length) aliases.add(alias.replace(/&amp;/gi, "&"));
      routes.push([name, parts]);
    }
    if (!item && !routes.length) continue;
    if (
      !item &&
      shows.some(
        (i) =>
          releaseKey(i.title) === releaseKey(title) &&
          i.year === data.date?.slice(0, 4),
      )
    )
      continue;
    const show = item || {
      id,
      title,
      year: data.date?.slice(0, 4),
      index,
      cover: data.cover,
      score: data.score,
      count: data.count,
      tags: [],
      sources: [],
      size: 0,
    };
    if (!item) {
      next++;
      shows.push(show);
      byID.set(id, show);
    }
    if (!item) show.alias = [...aliases].filter((a) => a !== title).join(" ");
    for (const [name, parts] of routes) {
      const shard = changes.get(file) || read(file);
      const list = (shard[index] ||= []);
      const prev = list.find(([n]) => n === name);
      if (prev) {
        if (
          parts.length <= prev[1].length ||
          !prev[1].every(
            ([label, url], j) => label === parts[j][0] && url === parts[j][1],
          )
        )
          continue;
        prev[1] = parts;
      } else {
        list.push([name, parts]);
        show.sources.push(name);
      }
      show.size = Math.max(show.size, parts.length);
      changes.set(file, shard);
      updates++;
    }
    const list = changes.get(file)?.[index];
    if (list?.length) {
      list.sort((a, b) => b[1].length - a[1].length);
      show.sources = list.map(([name]) => name);
      show.size = list[0][1].length;
    }
  }
  for (const [file, shard] of changes) write(file, shard);
  return updates;
}
