// Artwork is built locally. Self-hosted games live under /arcade/<id>/ so they
// open quickly without a proxy or external CDN; third-party games load only
// when the player starts one.
// Old identifiers keep previous visitors' journal time and stored hearts intact.
export const retiredIds = [
  "song",
  "patatap",
  "frog",
  "garden",
  "maze",
  "n0",
  "clips",
  "trimps",
  "rhythm",
  "teyvat",
  "endfield",
  "toho",
  "bird",
  "h1",
  "candy",
  "animedle",
  "ztype",
  "net",
  "bridge",
  "solo",
  "flandre",
  "fire",
  "hextris",
  "tower",
  "pacman",
];
export const games = [
  {
    id: "2048",
    name: "2048",
    group: "益智",
    duration: "5 分钟",
    level: "进阶",
    input: "触屏",
    tag: "数字合并",
    desc: "原版 2048：滑动合并相同的数字，拼出 2048 方块。",
    author: "Gabriele Cirulli",
    repo: "https://github.com/gabrielecirulli/2048",
    url: "https://lyrain.cn/arcade/2048/",
    colors: ["#d56b54", "#f4b656", "#ffecb1"],
    external: false,
  },
  {
    id: "kano",
    name: "吃掉小鹿乃",
    group: "音乐",
    duration: "10 秒",
    level: "入门",
    input: "触屏",
    tag: "新概念音游",
    desc: "从最底下一排开始，试试 10 秒能点中多少次。",
    author: "arcxingye",
    repo: "https://github.com/arcxingye/EatKano",
    url: "https://lyrain.cn/arcade/kano/",
    colors: ["#9760c7", "#ff9cb3", "#ffedbc"],
    external: false,
  },
  {
    id: "flappy",
    name: "像素鸟",
    group: "街机",
    duration: "1 分钟",
    level: "进阶",
    input: "触屏",
    tag: "点击飞行",
    desc: "轻点屏幕让小鸟拍动翅膀，穿过一根根水管。",
    author: "Ellison Leão",
    repo: "https://github.com/ellisonleao/clumsy-bird",
    url: "https://lyrain.cn/arcade/flappy/",
    colors: ["#3aa6b9", "#79c7c5", "#e8dc9b"],
    external: false,
  },
  {
    id: "trust",
    name: "信任的进化",
    group: "故事",
    duration: "30 分钟",
    level: "入门",
    input: "鼠标",
    desc: "合作还是背叛？与不同性格的对手反复交锋。",
    author: "Nicky Case",
    repo: "https://github.com/ncase/trust",
    url: "https://dccxi.com/trust/",
    colors: ["#b2506a", "#ef9882", "#ffe8a5"],
    external: false,
  },
  {
    id: "liferestart",
    name: "人生重开模拟器",
    group: "故事",
    duration: "3 分钟",
    level: "入门",
    input: "触屏",
    tag: "文字人生",
    desc: "抽三个天赋、分配属性点，看看这一次能活出怎样的人生。",
    author: "Vick Scarlet",
    repo: "https://github.com/VickScarlet/lifeRestart",
    url: "https://lyrain.cn/arcade/liferestart/",
    colors: ["#3f3566", "#b06a9a", "#ffd9a8"],
    external: false,
  },
  {
    id: "adx",
    name: "舞萌模拟器 ADX",
    group: "音乐",
    duration: "1 分钟",
    level: "进阶",
    input: "触屏",
    tag: "八键音游",
    desc: "环形八键触屏音游：点按、长按、沿箭头滑动，内置原创合成曲与三级难度谱面，可导入或下载 JSON 谱面。",
    author: "Lyrain Lab",
    repo: "https://github.com/Tokie123/Yuimi-chaya.github.io",
    url: "https://lyrain.cn/arcade/adx/",
    colors: ["#1d0f45", "#5a1c7c", "#ff6fb5"],
    external: false,
  },
] as const satisfies readonly {
  id: string;
  name: string;
  group: string;
  tag?: string;
  duration: string;
  level: "入门" | "进阶";
  input: "触屏" | "鼠标" | "键盘" | "键鼠";
  desc: string;
  author: string;
  repo: string;
  url: `https://${string}`;
  colors: readonly [string, string, string];
  external: boolean;
}[];

export type Game = (typeof games)[number];
export const picks = ["2048", "kano", "flappy"] as const satisfies readonly Game["id"][];
