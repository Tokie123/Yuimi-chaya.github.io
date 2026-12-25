// All dates use the reader's local calendar, including dates at month boundaries.
export function dayKey(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function durationLabel(seconds) {
  if (seconds < 60) return Math.floor(seconds) + " 秒";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + " 分";
  return (
    Math.floor(minutes / 60) +
    " 小时" +
    (minutes % 60 ? " " + (minutes % 60) + " 分" : "")
  );
}
export function addActivity(stats, date, work, part, seconds, extent) {
  const day = (stats[dayKey(date)] ??= {
    book: 0,
    anime: 0,
    items: {},
    hours: {},
  });
  const item = (day.items[work.key] ??= {
    title: work.title,
    kind: work.kind,
    parts: {},
  });
  item.seconds = (item.seconds || 0) + seconds;
  day[work.kind] += seconds;
  const hour = date.getHours();
  day.hours[hour] = (day.hours[hour] || 0) + seconds;
  item.parts[part] = Math.max(item.parts[part] || 0, extent);
}
export function monthReport(stats, favorites, month) {
  const entries = new Map(),
    days = [],
    episodes = new Set();
  let book = 0,
    anime = 0;
  for (const [date, day] of Object.entries(stats)) {
    if (!date.startsWith(month + "-")) continue;
    book += day.book || 0;
    anime += day.anime || 0;
    if (day.book || day.anime || Object.keys(day.items).length)
      days.push(+date.slice(-2));
    for (const [id, item] of Object.entries(day.items)) {
      const row = entries.get(id) || {
        id,
        kind: item.kind,
        title: item.title,
        days: 0,
        seconds: 0,
      };
      row.days++;
      row.seconds += item.seconds || 0;
      entries.set(id, row);
      if (item.kind === "anime")
        for (const n of Object.keys(item.parts)) episodes.add(id + "|" + n);
    }
  }
  const items = [...entries.values()].sort(
    (a, b) =>
      b.days - a.days ||
      b.seconds - a.seconds ||
      a.title.localeCompare(b.title, "zh"),
  );
  return {
    month,
    days,
    book,
    anime,
    episodes: episodes.size,
    books: items.filter((i) => i.kind === "book"),
    shows: items.filter((i) => i.kind === "anime"),
    likes: Object.entries(favorites[month] || {})
      .map(([id, v]) => ({ id, ...v }))
      .reverse(),
  };
}

// Use a day-specific ordering within the strongest matches. A reload does not roll the dice.
function dailyNumber(seed) {
  let h = 17;
  for (const s of seed) h = (Math.imul(h, 31) + s.codePointAt(0)) >>> 0;
  return ((Math.imul(h ^ (h >>> 16), 2654435761) >>> 0) % 10000) / 10000;
}
export const interests = [
  "治愈",
  "奇幻",
  "恋爱",
  "推理",
  "搞笑",
  "校园",
  "科幻",
  "热血",
  "日常",
  "冒险",
  "音乐",
  "悬疑",
  "战斗",
  "运动",
  "青春",
  "原创",
  "百合",
];
export function rankToday(items, record, day, chosen, muted, playable) {
  const affinity = new Map(),
    blocked = new Set(),
    choices = [];
  const series = (i) => (i.id ? "id:" + i.id : i.recordKey);
  const tags = (i) =>
    [...new Set(i.tags || [])].filter((t) => interests.includes(t));
  for (const i of items) {
    const r = record(i);
    const skip =
      ["弃番", "搁置", "弃读"].includes(r.status) || muted.has(i.recordKey);
    const seenBefore =
      r.at ||
      ["看过", "在看"].includes(r.status) ||
      Object.keys(r.episodeLog || {}).length;
    if (i.kind === "anime" && (seenBefore || skip)) blocked.add(series(i));
    if (skip || !(r.saved || seenBefore)) continue;
    for (const tag of tags(i)) {
      let entry = affinity.get(tag);
      const weight =
        (r.saved ? 4 : 0) +
        (seenBefore ? 2 : 0) +
        Math.min(Object.keys(r.episodeLog || {}).length, 5);
      if (!entry)
        affinity.set(tag, (entry = { total: 0, title: i.title, best: 0 }));
      entry.total += weight;
      if (weight > entry.best) {
        entry.best = weight;
        entry.title = i.title;
      }
    }
  }
  for (const i of items) {
    if (i.kind !== "anime" || blocked.has(series(i)) || !playable(i)) continue;
    const r = record(i);
    const labels = tags(i),
      matches = labels.filter((t) => chosen.includes(t));
    if (chosen.length && !matches.length) continue;
    const related = labels
      .filter((t) => affinity.has(t))
      .sort((a, b) => affinity.get(b).total - affinity.get(a).total);
    const best = related[0],
      example = affinity.get(best);
    const personal = related.reduce(
      (n, t) => n + Math.log2(1 + affinity.get(t).total),
      0,
    );
    const quality =
      (i.score || 5) * 0.9 + Math.min(Math.log10(1 + (i.count || 0)), 4) * 0.55;
    const points =
      quality +
      Math.min(personal, 11) +
      matches.length * 5 +
      (r.saved ? 7 : 0) +
      dailyNumber(day + series(i)) * 2.8;
    let why = r.saved
      ? "从你的收藏里挑了一部还没看过的番。"
      : example
        ? "和《" + example.title + "》一样，都有「" + best + "」元素。"
        : matches.length
          ? "符合你选的「" + matches.join("、") + "」偏好。"
          : i.score
            ? "先从一部口碑不错的作品开始吧。"
            : "从当前可选的片单里，试试这一部。";
    choices.push({ item: i, labels, why, points });
  }
  const seen = new Set();
  return choices
    .sort((a, b) => b.points - a.points)
    .filter(({ item }) => {
      const k = series(item);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

// Weight distinct hues instead of averaging a multicolored image into neutral grey.
export function coverLight(pixels) {
  const bins = Array.from({ length: 24 }, () => ({
    weight: 0,
    red: 0,
    green: 0,
    blue: 0,
  }));
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i],
      g = pixels[i + 1],
      b = pixels[i + 2];
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b),
      delta = hi - lo;
    if (pixels[i + 3] < 160 || hi < 38 || delta < 19 || lo > 225) continue;
    const hue =
      hi === r
        ? (g - b) / delta
        : hi === g
          ? 2 + (b - r) / delta
          : 4 + (r - g) / delta;
    const bin = bins[(Math.round(hue * 4) + 24) % 24];
    const weight = Math.sqrt(delta) * Math.min(1, hi / 110);
    bin.weight += weight;
    bin.red += r * weight;
    bin.green += g * weight;
    bin.blue += b * weight;
  }
  const first = bins.reduce((a, b) => (a.weight > b.weight ? a : b));
  if (!first.weight) return null;
  const other = bins
    .filter(
      (b, i) =>
        Math.min(
          Math.abs(i - bins.indexOf(first)),
          24 - Math.abs(i - bins.indexOf(first)),
        ) >= 4,
    )
    .reduce((a, b) => (a.weight > b.weight ? a : b));
  const rgb = (bin) =>
    [bin.red, bin.green, bin.blue]
      .map((n) => Math.round(22 + (n / bin.weight) * 0.86))
      .join(" ");
  return [rgb(first), rgb(other.weight > first.weight * 0.08 ? other : first)];
}
