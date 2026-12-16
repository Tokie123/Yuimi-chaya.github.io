// Shared, pure rules for the local arcade journal and its three challenges.
export const modes = [
  {
    id: "bell",
    name: "花音节拍",
    goal: "12 拍中命中 8 拍",
    hint: "光圈与花心重合时点按，也可以按空格。每拍只判一次。",
    target: 8,
  },
  {
    id: "pair",
    name: "花笺配对",
    goal: "14 次内找齐 6 对",
    hint: "翻开两张相同的花笺即可收集。翻两张算一次。",
    target: 6,
  },
  {
    id: "echo",
    name: "星光回声",
    goal: "连续复现 4 组旋律",
    hint: "听音或看亮起的数字，等提示后按原顺序点亮。可用数字键 1 到 4。",
    target: 4,
  },
];
export const dayOf = (now = Date.now()) =>
  Math.floor((now + 8 * 3600000) / 86400000);
export const daily = (day) => modes[day % modes.length];
export function readJournal(value, games) {
  const obj = value && typeof value === "object" ? value : {};
  const natural = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const history = {};
  for (const { id } of [...games, ...modes]) {
    const row = obj.history?.[id];
    if (natural(row?.at) && row.at < 8640000000000000)
      history[id] = {
        at: row.at,
        ms: Number.isFinite(row.ms) ? natural(Math.round(row.ms)) : 0,
        count: natural(row.count),
      };
  }
  const best = {};
  for (const { id } of modes) best[id] = natural(obj.best?.[id]);
  return {
    history,
    best,
    won: natural(obj.won),
    awards: natural(obj.awards),
    medals: Array.isArray(obj.medals)
      ? obj.medals.filter((x) => typeof x === "string")
      : [],
    failures: natural(obj.failures),
  };
}
export function scoreLabel(id, score) {
  if (!score) return "暂无";
  if (id === "pair") return 21 - score + " 次配齐";
  return score + (id === "bell" ? " 拍" : " 组");
}
export function complete(journal, id, score, startDay, today) {
  const mode = modes.find((m) => m.id === id);
  const passed = score >= mode.target;
  const improved = score > journal.best[id];
  if (improved) journal.best[id] = score;
  journal.failures = passed ? 0 : journal.failures + 1;
  const award =
    passed &&
    startDay === today &&
    daily(today).id === id &&
    journal.won < today;
  if (award) {
    journal.won = today;
    journal.awards++;
  }
  return { passed, improved, award };
}
export function candidates(list, history, filters) {
  return list.filter(
    (g) =>
      (!filters.has("可触屏") || g.input === "触屏") &&
      (!filters.has("三分钟内") || /^(\d+ 秒|[1-3] 分钟)$/.test(g.duration)) &&
      (!filters.has("没玩过") || !history[g.id]) &&
      (!filters.has("轻松入门") || g.level === "入门") &&
      (!filters.has("进阶挑战") || g.level === "进阶"),
  );
}
export function aggregate(state, games) {
  const opened = games.filter((g) => state.history[g.id]);
  const groups = new Map();
  for (const g of opened) {
    const { ms } = state.history[g.id];
    groups.set(g.group, (groups.get(g.group) || 0) + ms);
  }
  return {
    opened: opened.length,
    categories: groups.size,
    genre: [...groups].sort((a, b) => b[1] - a[1])[0]?.[0] || "待探索",
    ms: Object.values(state.history).reduce((n, row) => n + row.ms, 0),
  };
}
export function achievements(state, games, count) {
  const stats = aggregate(state, games);
  const badges = [
    [
      "初入花庭",
      "首次打开游戏或参加挑战",
      Object.keys(state.history).length > 0,
    ],
    ["弦音回响", "花音节拍命中 8 拍", state.best.bell >= 8],
    ["水晶收藏家", `收藏全部 ${games.length} 款游戏`, games.length > 0 && count >= games.length],
    [
      "星夜漫游",
      "夜间 20 点至 6 点进入游戏",
      Object.values(state.history).some((row) => {
        const hour = new Date(row.at).getHours();
        return hour >= 20 || hour < 6;
      }),
    ],
    [
      "蝴蝶效应",
      "打开过全部类型游戏",
      stats.categories === new Set(games.map((g) => g.group)).size,
    ],
    ["心有灵犀", "完成花笺配对", state.best.pair > 0],
    ["繁星入梦", "星光回声通过 4 组", state.best.echo >= 4],
    ["花庭的常客", "完成 3 天每日挑战", state.awards >= 3],
  ];
  const done = (name, _, ok) => ok || state.medals.includes(name);
  badges.push([
    "永世的旅人",
    "解锁其他全部成就",
    badges.every((b) => done(...b)),
  ]);
  return badges.map(([name, desc, ok]) => ({
    name,
    desc,
    unlocked: done(name, desc, ok),
  }));
}
export function beatAt(elapsed, period) {
  const beat = Math.round(elapsed / period);
  if (beat < 1 || beat > 12) return null;
  return { beat, hit: Math.abs(elapsed - period * beat) <= 170 };
}
