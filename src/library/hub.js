import { baseTitle, normalize } from "./catalog.js";

// Keep unrelated works by different authors apart, even for very short titles.
export function editionFamily(book) {
  const author =
    book.author === "Feng, Menglong, 1574-1646" ? "冯梦龙" : book.author || "";
  return [baseTitle(book.title), normalize(author), book.year || ""].join("|");
}
export function groupEditions(books) {
  const families = new Map();
  for (const b of books) {
    if (b.kind !== "book") continue;
    const id = editionFamily(b);
    if (!families.has(id)) families.set(id, []);
    families.get(id).push(b);
  }
  for (const group of families.values()) {
    if (group.length < 2) continue;
    group.sort(
      (a, b) =>
        Number(!!b.complete) - Number(!!a.complete) ||
        Number(!!a.external) - Number(!!b.external),
    );
    for (const b of group) b.versions = group;
  }
}
export function uniqueWorks(items) {
  const seen = new Set(),
    matches = new Set(items);
  return items.flatMap((item) => {
    if (!item.versions) return [item];
    if (seen.has(item.versions)) return [];
    seen.add(item.versions);
    return [item.versions.find((v) => matches.has(v))];
  });
}

export function chapterNumber(text) {
  if (/^\d{1,6}$/.test(text)) return Number(text);
  const digits = "零一二三四五六七八九";
  let value = 0,
    last = 0;
  for (const ch of text.replace(/[〇○]/g, "零").replaceAll("两", "二")) {
    const multiplier = { 十: 10, 百: 100, 千: 1000 }[ch];
    if (multiplier) {
      value += (last || 1) * multiplier;
      last = 0;
    } else {
      if (!digits.includes(ch)) return NaN;
      last = last * 10 + digits.indexOf(ch);
    }
  }
  return value + last;
}
export function chapterGaps(parts) {
  const gaps = new Map();
  let previous;
  for (const [index, part] of parts.entries()) {
    const title = part.title.normalize("NFKC").trim();
    const m =
      /^第\s*([〇○零一二三四五六七八九十百千两\d]+)\s*([回章话节卷])/.exec(
        title,
      ) || /^chapter\s+(\d+)\b/i.exec(title);
    if (!m) {
      previous = null;
      continue;
    }
    const number = chapterNumber(m[1]),
      unit = m[2] || "章";
    if (previous?.unit === unit && number > previous.number + 1) {
      const start = previous.number + 1;
      gaps.set(
        index,
        "疑似缺少第 " +
          start +
          (number > start + 1 ? "–" + (number - 1) : "") +
          " " +
          unit,
      );
    }
    previous = { number, unit };
  }
  return gaps;
}

export function bookState(parts, gaps, restricted = false) {
  if (!parts.length) return "来源失效";
  let ok = 0,
    failed = 0;
  for (const p of parts) {
    if (p.partial || p.unreadable) failed++;
    else if (
      p.blocks?.some((b) =>
        typeof b === "string" ? b.trim() : b.image || b.bytes,
      ) ||
      p.loaded
    )
      ok++;
  }
  if (!ok) return failed || restricted ? "仅目录" : "正文待验证";
  if (failed || gaps.size || restricted) return "部分可读";
  return ok === parts.length ? "全文可读" : "已读章节可用";
}
export function matchesSeason(i, year, season, floor, dates, quarters) {
  if (year && String(i.year) !== year) return false;
  if (floor && !(i.score >= Number(floor))) return false;
  if (!season) return true;
  const date = i.date || dates[i.id] || "";
  const month = date.startsWith(i.year + "-") ? Number(date.slice(5, 7)) : 0;
  const quarter = month ? Math.ceil(month / 3) : quarters[i.id];
  return Number(season) === quarter;
}
export function recommended(items, record, limit) {
  const weights = new Map();
  const tags = (i) =>
    (i.tags || []).filter(
      (t) =>
        t &&
        !/^(番剧|小说|日韩|国创|TV|多线路|站内阅读|在线提取|站内全文|\d+)$/.test(
          t,
        ),
    );
  const candidates = [];
  for (const item of items) {
    const r = record(item);
    if (r.at || r.saved) {
      if (!["弃番", "弃读"].includes(r.status))
        for (const tag of tags(item))
          weights.set(tag, (weights.get(tag) || 0) + (r.saved ? 2 : 1));
    } else candidates.push(item);
  }
  return candidates
    .map((i) => [
      i,
      tags(i).reduce((s, t) => s + (weights.get(t) || 0), 0) +
        (i.complete ? 1 : (i.score || 0) / 10),
    ])
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([i]) => i);
}
export function reminderText(item, rec, today) {
  if (!rec.saved || ["弃番", "搁置", "看过"].includes(rec.status)) return "";
  if (rec.total && item.size > rec.total)
    return "已收录至第 " + item.size + " 集";
  if (today) return "今日排期";
  return "";
}
