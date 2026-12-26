import { monthReport, dayKey } from "./moments.js";
export function yearData(
  stats,
  hearts,
  history,
  visits,
  year,
  late,
  now = new Date(),
) {
  const months = Array.from({ length: 12 }, (_, i) =>
    monthReport(stats, hearts, year + "-" + String(i + 1).padStart(2, "0")),
  );
  const days = [
    ...new Set(
      [...visits, ...Object.keys(stats)]
        .filter((s) => typeof s === "string")
        .map((s) =>
          s
            .split("-")
            .map((n) => n.padStart(2, "0"))
            .join("-"),
        ),
    ),
  ].sort();
  let prev,
    streak = 0,
    best = 0,
    allRead = 0;
  for (const day of days) {
    const t = Date.parse(day);
    streak = t - prev === 86400000 ? streak + 1 : 1;
    best = Math.max(best, streak);
    prev = t;
  }
  const hours = Array(24).fill(0);
  for (const [d, row] of Object.entries(stats)) {
    allRead += row.book;
    if (d.startsWith(year + "-"))
      for (const [h, n] of Object.entries(row.hours)) hours[h] += n;
  }
  const sum = (k) => months.reduce((a, b) => a + b[k], 0);
  const unique = (k) => [
    ...new Map(
      months.flatMap((m) => m[k].map((x) => [x.id, x.title])),
    ).values(),
  ];
  const completed = Object.entries(history).filter(
    ([k, r]) =>
      k.startsWith("anime:") &&
      (r.status === "看过" ||
        (r.total > 0 &&
          Object.values(r.episodeLog || {}).filter((v) => v === -1).length >=
            r.total)),
  ).length;
  const inYear = days.filter((d) => d.startsWith(year + "-"));
  const awards = [
    ["初见花庭", days.length, 1, "个到访日"],
    ["花影相随", best, 7, "天连续到访"],
    ["书海旅人", Math.floor(allRead / 3600), 100, "小时阅读"],
    ["光影收藏家", completed, 50, "部已看完"],
    ["深夜来客", late ? 1 : 0, 1, "次凌晨到访"],
    [
      "四季相伴",
      Math.max(0, (Date.parse(dayKey(now)) - Date.parse(days[0])) / 86400000) ||
        0,
      365,
      "天相识",
    ],
  ];
  return {
    months,
    days: inYear.length,
    read: sum("book"),
    watch: sum("anime"),
    books: unique("books"),
    shows: unique("shows"),
    likes: unique("likes"),
    hour: Math.max(...hours) > 0 ? hours.indexOf(Math.max(...hours)) : null,
    awards,
  };
}
