import { dayKey, monthReport } from "../library/moments.js";

export const storageKey = "lyrain-notebook-v1";
export const kinds = ["碎碎念", "看番", "读书", "开发", "喜欢"];
export const validDate = (value) =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  value >= "1900-01-01" &&
  value <= "9999-12-31" &&
  dayKey(new Date(value + "T12:00:00")) === value;

export function parseNotes(text) {
  const rows = JSON.parse(text);
  const ids = new Set();
  if (!Array.isArray(rows) || rows.length > 5000)
    throw Error("手帐文件格式不正确或超过 5000 条。");
  return rows.map(({ id, date, kind, body }) => {
    if (
      !validDate(date) ||
      !kinds.includes(kind) ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 500 ||
      typeof id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(id) ||
      ids.has(id)
    )
      throw Error("手帐里有无法识别的记录。");
    ids.add(id);
    return { id, date, kind, body };
  });
}
export function importNotes(existing, json) {
  const backup = JSON.parse(json);
  if (backup?.format !== storageKey)
    throw Error("请选择从花庭手帐导出的 JSON 文件。");
  const incoming = parseNotes(JSON.stringify(backup.notes));
  const ids = new Set(existing.map((n) => n.id));
  return parseNotes(
    JSON.stringify([...existing, ...incoming.filter((n) => !ids.has(n.id))]),
  );
}
export function changeMonth(month, step) {
  const date = new Date(month + "-01T12:00:00");
  date.setMonth(date.getMonth() + step);
  return dayKey(date).slice(0, 7);
}
export function recap(stats, hearts, month) {
  // Ignore damaged records from old clients. Never modify the library's source data.
  const clean = {};
  for (const [date, value] of Object.entries(stats || {})) {
    if (!date.startsWith(month + "-") || !validDate(date)) continue;
    const items = {};
    for (const [id, item] of Object.entries(value?.items || {})) {
      if (
        !["book", "anime"].includes(item?.kind) ||
        !id.startsWith(item.kind + ":") ||
        typeof item.title !== "string"
      )
        continue;
      items[id] = { ...item, parts: item.parts || {} };
    }
    const seconds = (n) => (Number.isFinite(n) && n >= 0 ? n : 0);
    clean[date] = {
      book: seconds(value?.book),
      anime: seconds(value?.anime),
      items,
    };
  }
  const result = monthReport(clean, hearts || {}, month);
  result.likes = result.likes.filter((x) => typeof x.title === "string");
  return result;
}
