// Artwork is built locally. Third-party games load only when the player starts one.
// Old identifiers keep previous visitors' journal time and stored hearts intact.
// Games hosted on GitHub Pages (and other sites unreachable from the mainland
// without a proxy) were retired on 2026-12-16.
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
  "kano",
  "tower",
  "bird",
  "h1",
  "candy",
];
export const games = [
  {
    id: "animedle",
    name: "看图猜番",
    group: "推理",
    duration: "3 分钟",
    level: "入门",
    input: "触屏",
    tag: "每日猜番",
    desc: "从局部封面猜出番名，或用分类提示排除答案。每日题之外还能无限练习。",
    author: "AnimeConsensus",
    repo: "",
    url: "https://animeconsensus.com/zh-CN/animedle",
    colors: ["#3c478d", "#9989dd", "#ffbc92"],
    external: false,
  },
  {
    id: "flandre",
    name: "东方芙一把",
    group: "推理",
    duration: "3 分钟",
    level: "进阶",
    input: "触屏",
    tag: "角色推理",
    desc: "用八次机会推理东方角色。比较种族、作品和发色，逐步缩小范围。",
    author: "jachinzhang1",
    repo: "https://github.com/jachinzhang1/TouhouFlandre",
    url: "https://touhouflandre.com/",
    colors: ["#5c2152", "#dd5974", "#ffa581"],
    external: false,
  },
  {
    id: "2048",
    name: "2048",
    group: "益智",
    duration: "5 分钟",
    level: "进阶",
    input: "触屏",
    tag: "数字合并",
    desc: "滑动合并相同的数字，给下一步多留一个空格。",
    author: "Gabriele Cirulli",
    repo: "https://github.com/gabrielecirulli/2048",
    url: "https://classic.play2048.co/",
    colors: ["#d56b54", "#f4b656", "#ffecb1"],
    external: false,
  },
  {
    id: "fire",
    name: "小黑屋",
    group: "冒险",
    duration: "长线",
    level: "入门",
    input: "键鼠",
    desc: "先在寒夜里生一团火。林子深处的故事，从这里开始。",
    author: "Doublespeak Games",
    repo: "https://github.com/doublespeakgames/adarkroom",
    url: "https://adarkroom.doublespeakgames.com/",
    colors: ["#151832", "#57518a", "#ff9c79"],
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
    id: "net",
    name: "连通星网",
    group: "益智",
    duration: "5 分钟",
    level: "进阶",
    input: "鼠标",
    desc: "旋转线路，让每一个端点都接通中央的电源。",
    author: "Simon Tatham",
    repo: "",
    url: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/js/net.html",
    colors: ["#193c79", "#246594", "#5bcac3"],
    external: false,
  },
  {
    id: "ztype",
    name: "ZType",
    group: "街机",
    duration: "3 分钟",
    level: "进阶",
    input: "键盘",
    desc: "在单词落下前准确敲出字母，守住自己的星空。",
    author: "PhobosLab",
    repo: "",
    url: "https://zty.pe/",
    colors: ["#111633", "#433870", "#a2569d"],
    external: false,
  },
  {
    id: "bridge",
    name: "岛屿架桥",
    group: "益智",
    duration: "5 分钟",
    level: "进阶",
    input: "鼠标",
    desc: "根据数字搭桥，让所有岛屿连在一起，桥梁不能交叉。",
    author: "Simon Tatham",
    repo: "",
    url: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/js/bridges.html",
    colors: ["#10658c", "#37b0ad", "#ffe49c"],
    external: false,
  },
  {
    id: "solo",
    name: "数独",
    group: "益智",
    duration: "10 分钟",
    level: "进阶",
    input: "鼠标",
    desc: "填好每行、每列和每宫，数字不能重复。",
    author: "Simon Tatham",
    repo: "",
    url: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/js/solo.html",
    colors: ["#77527a", "#b88597", "#f6cda0"],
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
export const picks = [
  "flandre",
  "animedle",
  "2048",
] as const satisfies readonly Game["id"][];
