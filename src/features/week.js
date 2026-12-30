// Monday at 00:00 China Standard Time, starting with the first publication week.
const week = 7 * 86400000,
  start = Date.UTC(2026, 11, 27, 16);
export function featuredIssue(now, count) {
  return Math.max(0, Math.floor((now - start) / week)) % count;
}
export function weekDate(now) {
  return new Date(start + Math.floor((now - start) / week) * week + 8 * 3600000)
    .toISOString()
    .slice(0, 10);
}
