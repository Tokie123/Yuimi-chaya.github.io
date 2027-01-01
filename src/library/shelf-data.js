import { dayKey } from "./moments.js";

export function shelfProgress(item, row, finishedEpisode = false) {
  const book = item.kind === "book";
  const done = ["看过", "读完"].includes(row.status);
  const pending = ["弃番", "弃读", "搁置"].includes(row.status);
  const active =
    !["想看", "想读"].includes(row.status) &&
    (!!row.at || ["在看", "在读"].includes(row.status));
  const state = done ? "完成" : pending ? "暂放" : active ? "进行中" : "待开始";
  const unit = book ? "章" : "集";
  const index = Math.max(0, Math.trunc(row.index || 0));
  const total = row.total || item.size || 0;
  const pos = Math.max(0, row.pos || 0);
  const portion = book
    ? pos
    : finishedEpisode
      ? 1
      : row.duration
        ? pos / row.duration
        : 0;
  const fraction = Math.min(1, portion);
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  const time = pad(pos / 60) + ":" + pad(pos % 60);
  const detail = book
    ? "本章 " + Math.round(fraction * 100) + "%"
    : finishedEpisode
      ? "本集已看完"
      : time;
  return {
    state,
    value: done
      ? 1
      : !row.at
        ? 0
        : total > index
          ? (index + fraction) / total
          : fraction,
    label: row.at
      ? (row.label || "第 " + (index + 1) + " " + unit) + " · " + detail
      : total
        ? "共 " + total + " " + unit
        : book
          ? "小说"
          : "番剧",
  };
}

export function shelfDay(at, now = new Date()) {
  const date = new Date(at);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(date) === dayKey(now)) return "今天";
  if (dayKey(date) === dayKey(yesterday)) return "昨天";
  return date.toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

// A folder stores references only. Dropping one never touches progress or bookmarks.
export function shelfSettings(data) {
  const ids = (list) =>
    Array.isArray(list)
      ? [
          ...new Set(
            list.filter(
              (v) => typeof v === "string" && /^(book|anime):/.test(v),
            ),
          ),
        ]
      : [];
  const folders = new Map();
  if (Array.isArray(data?.folders)) {
    for (const pair of data.folders) {
      if (!Array.isArray(pair) || typeof pair[0] !== "string") continue;
      const name = pair[0].trim().slice(0, 24);
      if (name) folders.set(name, ids(pair[1]));
    }
  }
  return {
    folders,
    pinned: new Set(ids(data?.pinned)),
    list: data?.list !== false,
  };
}

export function sortShelf(rows, pinned, order, recent) {
  const changed = (a) => a.row.changed || a.row.at || 0;
  return rows.sort((a, b) => {
    if (recent) return b.row.at - a.row.at;
    const priority = Number(pinned.has(b.id)) - Number(pinned.has(a.id));
    if (priority) return priority;
    if (order === "title")
      return a.item.title.localeCompare(b.item.title, "zh-CN", {
        numeric: true,
      });
    if (order === "progress" && a.value !== b.value) return b.value - a.value;
    return changed(b) - changed(a);
  });
}
