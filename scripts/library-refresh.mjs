// Refresh public listings in the Pages artifact. Never delete an existing chapter.
import fs from "node:fs";
const root = process.argv[2] || "dist/library";
const read = (n) => JSON.parse(fs.readFileSync(root + "/" + n + ".json"));
const write = (n, v) =>
  fs.writeFileSync(root + "/" + n + ".json", JSON.stringify(v));
const fetchText = async (u) => {
  const r = await fetch(u, {
    signal: AbortSignal.timeout(5000),
    headers: {
      "User-Agent": "Tokie123/lyrain-library (https://lyrain.cn/library/)",
    },
  });
  if (!r.ok) throw Error(String(r.status));
  return r.text();
};
let days = read("schedule");
try {
  const data = JSON.parse(await fetchText("https://api.bgm.tv/calendar"));
  if (data.length === 7 && data.every((d) => d.items?.length)) {
    days = data.map((d) =>
      d.items
        .filter((i) => Number.isInteger(i.id))
        .map((i) => [i.id, i.name_cn || i.name]),
    );
    write("schedule", days);
  }
} catch {
  console.warn("Using local calendar");
}
const shows = read("shows"),
  books = read("web"),
  today = new Set(days.flat().map(([id]) => id));
let total = 0;
const tasks = [];
for (const s of shows.filter((s) => today.has(s.id))) {
  const host = { 非凡: "api.ffzyapi.com", 电影天堂: "caiji.dyttzyapi.com" }[
    s.sources[0]
  ];
  if (!host) continue;
  tasks.push(async () => {
    const data = JSON.parse(
      await fetchText(
        "https://" +
          host +
          "/api.php/provide/vod/?ac=detail&wd=" +
          encodeURIComponent(s.title),
      ),
    );
    const entry = data.list.find(
      (v) =>
        v.vod_name === s.title &&
        v.vod_year === s.year &&
        /动漫|动画/.test(v.type_name),
    );
    if (!entry) return;
    const n = "routes-" + (s.index % 96),
      all = read(n),
      route = all[s.index][0],
      old = route[1];
    for (const group of entry.vod_play_url.split("$$$")) {
      const parts = group.split("#").map((p) => p.split("$"));
      if (
        parts.length <= old.length ||
        !old.every(([t, u], j) => parts[j][0] === t && parts[j][1] === u)
      )
        continue;
      if (
        !parts.every(
          ([t, u]) =>
            t &&
            /^https:\/\/[\w.-]+\/[\w./-]+\.m3u8$/.test(u) &&
            new URL(u).host === new URL(old[0][1]).host,
        )
      )
        continue;
      route[1] = parts;
      s.size = parts.length;
      write(n, all);
      total++;
      break;
    }
  });
}
for (const b of books.filter(
  (b) =>
    b.name === "番茄小说" && b.page.startsWith("https://fanqienovel.com/page/"),
)) {
  tasks.push(async () => {
    const str = await fetchText(b.page),
      n = b.web.slice(0, -5),
      old = read(n);
    const rows = Array.from(
      str.matchAll(
        /href="(\/reader\/\d+)" class="chapter-item-title" target="_blank">([^<]+)/g,
      ),
      (m) => [m[2], "https://fanqienovel.com" + m[1]],
    );
    if (rows.length > old.length && old.every((p, i) => p[1] === rows[i][1])) {
      write(n, rows);
      b.size = rows.length;
      total++;
    }
  });
}
async function run() {
  while (tasks.length) {
    try {
      await tasks.shift()();
    } catch {
      console.warn("Listing unavailable, retained snapshot");
    }
    await new Promise((r) => setTimeout(r, 400));
  }
}
await Promise.all([run(), run()]);
write("web", books);
write("shows", shows);
console.log("Updated listings:", total);

// Independent compressed parts let the browser keep useful results on a slow connection.
import { gzipSync } from "node:zlib";
for (let i = 0; i < 6; i++) {
  const stride = Math.ceil(shows.length / 6);
  fs.writeFileSync(
    root + "/catalog-" + i + ".bin",
    gzipSync(JSON.stringify(shows.slice(stride * i, stride * (i + 1))), {
      level: 9,
    }),
  );
}
