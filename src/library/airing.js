import { normalize } from "./catalog.js";

// Translations verified against this particular release. Never strip a season,
// cour, movie or mini-anime suffix just to find a result.
export const alternateNames = {
  634587: ["转生成哥布林有问题吗", "转生成哥布林但有疑问吗"],
  505550: ["黑暗机器", "Dark Machine The Animation"],
  513878: ["赛博朋克：边缘行者第二季"],
  584847: ["弹珠汽水瓶里的千岁同学第二季"],
  712926: ["都市古仙医第二季"],
  705980: ["熊出没之神奇宝物2"],
  538631: ["降世神通：七净土第一季"],
  701782: ["苍蓝传承 WELSH & SHEDAR", "Welsh & Shedar"],
  507820: ["大王饶命3"],
  617273: ["青蛙军曹☆", "青蛙军曹2026"],
  636512: ["顶点武装", "Vertex Force"],
  589775: ["异人旅馆第二季", "异人酒店2"],
  605533: [
    "大叔喜欢可爱小玩意动画版",
    "大叔喜欢可爱小玩意动漫",
    "大叔喜欢可爱小玩意2026",
  ],
  623249: ["七龙珠超：比鲁斯"],
  634210: ["魔法姐妹露露与莉莉2", "魔法姐妹露露与莉莉第二季"],
  664395: ["钻石王牌第四季 Part 2"],
};

const digits = "零一二三四五六七八九";
function ordinal(value) {
  if (/^\d+$/.test(value)) return Number(value);
  if (!value.includes("十")) return digits.indexOf(value);
  const [a, b] = value.split("十");
  return (a ? digits.indexOf(a) : 1) * 10 + (b ? digits.indexOf(b) : 0);
}
export function releaseKey(title) {
  return normalize(String(title).replace(/&amp;/gi, "&"))
    .replace(
      /第([0-9]{1,2}|[一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(季|期|部分|クール)/gu,
      (_, num, unit) => (/季|期/.test(unit) ? "season" : "part") + ordinal(num),
    )
    .replace(/(season|part)0+(\d)/g, "$1$2");
}

export function namesFor(id, title, data = {}) {
  return [
    ...new Set(
      [title, data.original, ...(alternateNames[id] || [])].filter(Boolean),
    ),
  ];
}

// A known different Bangumi ID is a veto, even if the titles look identical.
export function calendarLookup(items) {
  const byID = new Map(),
    byName = new Map();
  for (const item of items) {
    if (item.kind !== "anime") continue;
    if (item.id) {
      byID.set(item.id, item);
      continue;
    }
    const k = releaseKey(item.title);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(item);
  }
  return (id, title, data) => {
    if (byID.has(id)) return byID.get(id);
    const year = data?.date?.slice(0, 4);
    const choices = new Set(
      namesFor(id, title, data)
        .flatMap((t) => byName.get(releaseKey(t)) || [])
        .filter((i) => !year || !i.year || String(i.year) === year),
    );
    if (choices.size === 1) return [...choices][0];
  };
}

// Stable across catalog reordering. Different dubs or titles can share a
// Bangumi id, so a non-calendar lookup uses the actual title and year.
export function catalogKey({ title, year, index }) {
  if (!Number.isInteger(index) || !title || !/^\d{4}$/.test(year)) return null;
  let key = 2166136261;
  for (const c of title + "|" + year)
    key = Math.imul(key ^ c.codePointAt(0), 16777619);
  return "c" + (key >>> 0).toString(16);
}

// Keep working snapshot routes when a catalog times out or lags behind.
export function combineRoutes(saved, live, enabled) {
  const routes = new Map(saved || []);
  for (const [name, parts] of live) {
    if (
      !enabled.includes(name) ||
      !Array.isArray(parts) ||
      !parts.length ||
      !parts.every(
        (p) =>
          Array.isArray(p) &&
          typeof p[0] === "string" &&
          /^https:\/\/[\w.-]+\/[\w./-]+\.m3u8$/.test(p[1]),
      )
    )
      continue;
    if (parts.length >= (routes.get(name)?.length || 0))
      routes.set(name, parts);
  }
  return [...routes].sort((a, b) => b[1].length - a[1].length);
}
