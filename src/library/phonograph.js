const commons = "https://commons.wikimedia.org/wiki/File:";
export const records = [
  [
    "pu-tian-yue.ogg",
    137.515,
    "普天乐",
    "1914 · Victor 军乐团",
    commons + "Pu_Tian_Yue.ogg",
  ],
  [
    "victor-242261.mp3",
    145.397,
    "中国声乐 · 二重唱",
    "1902 · Victor 7183D",
    "https://www.loc.gov/item/jukebox-242261/",
  ],
  [
    "victor-312598.mp3",
    173.061,
    "中国声乐与器乐合奏 · 第二段",
    "1903 · Victor 7134B",
    "https://www.loc.gov/item/jukebox-312598/",
  ],
  [
    "victor-312589.mp3",
    173.949,
    "中国声乐与器乐合奏 · 第六段",
    "1903 · Victor 7127F",
    "https://www.loc.gov/item/jukebox-312589/",
  ],
  [
    "gong-jinou.ogg",
    63.263,
    "巩金瓯",
    "1914 · 清末乐曲",
    commons + "Cup_of_Solid_Gold_1914.ogg",
  ],
  [
    "beka-223.ogg",
    178.625,
    "Yu Wang Tan Ming",
    "约 1920 · Beka 223",
    commons + "Yu_Wang_Tan_Ming_(c._1920).ogg",
  ],
].map(([name, duration, title, artist, source]) => ({
  id: "disc:" + name,
  duration,
  title,
  artist,
  source,
  src: "/phonograph/" + name,
}));
