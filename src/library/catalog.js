// Count distinct titles after the same normalization used by browser history.
export const normalize = (value) =>
  String(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
export const workKey = (kind, title, year) => [kind, normalize(title), year || ""].join(":");
export const animeRoutes = ["非凡", "电影天堂", "红牛", "魔都", "无尽", "最大"];
export const animeSites = ["DM84", "aafun"];
// Only remove the labels that our complete local editions actually use.
export const baseTitle = title => normalize(title.replace(/（(?:古登堡|汉川草庐)版）$/, ""));
export function resultRank(title, needle, first, full, label) {
  if (full && baseTitle(label) === needle) return 4;
  if (title === needle) return 3;
  if (title.startsWith(needle)) return 2;
  return Number(title.includes(first));
}
export function eligible(shows, books, ao) {
  const pools = new Map();
  function count(name, title) {
    if (!pools.has(name)) pools.set(name, new Set());
    pools.get(name).add(normalize(title));
  }
  for (const item of shows)
    for (const source of [...item.sources, ...Object.keys(item.sites || {})])
      count(source, item.title);
  for (const b of books) count(b.name, b.title);
  for (const [title] of ao) {
    count("青空文库", title);
    count("青空文库 CDN", title);
  }
  return Object.fromEntries(
    [...pools]
      .filter(([, set]) => set.size >= 500)
      .map(([k, set]) => [k, set.size]),
  );
}

export function calendarRows(rows, snapshot) {
  if (
    !Array.isArray(rows) ||
    rows.length !== 7 ||
    rows.some((d) => !Array.isArray(d.items) || !d.items.length)
  )
    return snapshot;
  const known = new Map(snapshot.flat().map(([id, , meta]) => [id, meta]));
  const days = rows.map((d) =>
    d.items
      .filter(
        (i) =>
          Number.isInteger(i.id) && typeof (i.name_cn || i.name) === "string",
      )
      .map((i) => {
        const old = known.get(i.id) || {};
        const src = i.images?.large
          ?.replace(/^http:/, "https:")
          .replace("lain.bgm.tv/pic/", "lain.bgm.tv/r/200/pic/");
        return [
          i.id,
          (i.name_cn || i.name).replace(/&amp;/gi, "&"),
          {
            ...old,
            original: i.name?.replace(/&amp;/gi, "&") || old.original,
            cover:
              old.cover || (/^https:\/\/lain\.bgm\.tv\//.test(src) ? src : ""),
            date: i.air_date || old.date,
            score: i.rating?.score ?? old.score,
            rank: i.rank || i.rating?.rank || old.rank,
            count: i.rating?.total ?? old.count,
          },
        ];
      }),
  );
  return days.every((d) => d.length) ? days : snapshot;
}

export const chinaDay = (now = Date.now()) =>
  (new Date(now + 28800000).getUTCDay() + 6) % 7;
export function orderDay(day, prefs, lookup) {
  return day
    .map(([id, title, data]) => ({ id, title, data, item: lookup(id, title, data) }))
    .filter(
      ({ item }) =>
        !(prefs.dropped && item?.status === "弃番") &&
        !(prefs.done && item?.status === "看过"),
    )
    .sort(({ data: a }, { data: b }) =>
      prefs.order === "date"
        ? (a.date || "9999").localeCompare(b.date || "9999")
        : prefs.order === "score"
          ? (b.score || 0) - (a.score || 0) || (b.count || 0) - (a.count || 0)
          : (b.count || 0) - (a.count || 0),
    );
}
