// Shares the library's history format. A bookmark never counts as a play.
export function parseHistory(raw) {
  const value = JSON.parse(raw ?? "{}");
  if (!value || Array.isArray(value) || typeof value !== "object")
    throw new TypeError("收藏记录格式无效");
  return value;
}
export function toggleSaved(history, key, title, now) {
  const old = history[key] ?? {};
  if (
    !key.startsWith("anime:") ||
    typeof old !== "object" ||
    Array.isArray(old)
  )
    throw new TypeError("番剧记录格式无效");
  const saved = !old.saved;
  return {
    ...history,
    [key]: {
      ...old,
      title,
      saved,
      status: saved ? old.status || (old.at ? "" : "想看") : "",
      changed: now,
    },
  };
}
