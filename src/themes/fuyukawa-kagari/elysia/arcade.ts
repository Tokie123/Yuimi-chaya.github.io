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
    desc: "滑动合并相同的数字，给下一步多留一个空格。",
    author: "Gabriele Cirulli",
    repo: "https://github.com/gabrielecirulli/2048",
    url: "https://classic.play2048.co/",
    colors: ["#d56b54", "#f4b656", "#ffecb1"],
    external: false,
  },
  {
    id: "kano",
    name: "吃掉小鹿乃",
    group: "音乐",
    duration: "20 秒",
    level: "入门",
    input: "触屏",
    tag: "新概念音游",
    desc: "从最底下一排开始，试试 20 秒能点中多少次。",
    author: "arcxingye",
    repo: "https://github.com/arcxingye/EatKano",
    url: "https://lyrain.cn/arcade/kano/",
    colors: ["#9760c7", "#ff9cb3", "#ffedbc"],
    external: false,
  },
  {
    id: "hextris",
    name: "六边形消除",
    group: "益智",
    duration: "3 分钟",
    level: "进阶",
    input: "触屏",
    tag: "旋转消除",
    desc: "点按屏幕左右两侧旋转六边形，让同色方块连成三块以上消除。",
    author: "Hextris",
    repo: "https://github.com/Hextris/hextris",
    url: "https://lyrain.cn/arcade/hextris/",
    colors: ["#26324a", "#3d7ea6", "#f2c94c"],
    external: false,
  },
  {
    id: "tower",
    name: "盖楼大作战",
    group: "街机",
    duration: "2 分钟",
    level: "入门",
    input: "触屏",
    tag: "节奏垒楼",
    desc: "看准吊臂摆动的节奏，把城市一层层垒向云端。",
    author: "iamkun",
    repo: "https://github.com/iamkun/tower_game",
    url: "https://lyrain.cn/arcade/tower/",
    colors: ["#335da0", "#6ac9d7", "#ffdda6"],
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
    author: "Nebez Briefkani",
    repo: "https://github.com/nebez/floppybird",
    url: "https://lyrain.cn/arcade/flappy/",
    colors: ["#3aa6b9", "#79c7c5", "#e8dc9b"],
    external: false,
  },
  {
    id: "pacman",
    name: "吃豆人",
    group: "街机",
    duration: "3 分钟",
    level: "入门",
    input: "触屏",
    tag: "经典迷宫",
    desc: "经典迷宫吃豆人：吃掉所有豆子，躲开四只幽灵，能量豆还能反追。",
    author: "mumuy",
    repo: "https://github.com/mumuy/pacman",
    url: "https://lyrain.cn/arcade/pacman/",
    colors: ["#090b1c", "#16245c", "#f6c744"],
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
export const picks = ["2048", "kano", "hextris"] as const satisfies readonly Game["id"][];
