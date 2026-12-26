// Only public NetEase chart titles, artists and IDs. No accounts or audio requests.
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
const charts = [
  ["热歌", 3778678],
  ["新歌", 3779629],
  ["飙升", 19723756],
  ["原创", 2884035],
  ["国风", 5059642708],
  ["民谣", 5059661515],
  ["说唱", 991319590],
  ["摇滚", 5059633707],
  ["网络热歌", 6723173524],
  ["ACG", 71385702],
  ["游戏", 3001795926],
  ["KTV", 21845217],
  ["中文 DJ", 6886768100],
  ["人气", 12911589513],
  ["好评", 12768855486],
  ["热搜", 6688069460],
  ["潜力", 5338990334],
];
const tidy = (t) =>
  String(t || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
export function parseCloud(html) {
  const json = html.match(
    /<textarea\b[^>]*>\s*(\[\{[\s\S]*?\}\])\s*<\/textarea>/i,
  )?.[1];
  if (!json) return [];
  const links = new Set(
    [...html.matchAll(/href="\/song\?id=(\d+)"/g)].map((m) => m[1]),
  );
  return JSON.parse(json)
    .flatMap((s) => {
      const title = tidy(s.name),
        artist = tidy(s.artists?.map((a) => a.name).join("、"));
      if (!title || !artist || !links.has(String(s.id))) return [];
      return [[String(s.id), title, artist]];
    })
    .slice(0, 500);
}
async function refresh() {
  const build = process.argv.includes("--build");
  const file = new URL("../public/cn-charts.json", import.meta.url);
  const snapshot = await readFile(file, "utf8")
    .then(JSON.parse)
    .catch(() => ({ lists: {} }));
  const now = Date.now();
  if (build && now - snapshot.updated < 86400000) return;
  const deadline = AbortSignal.timeout(28000);
  const lists = {};
  let failures = 0;
  for (const [genre, id] of charts) {
    const old = snapshot.lists[id];
    try {
      if (failures >= 3 || deadline.aborted) throw Error("stopped");
      const r = await fetch("https://music.163.com/discover/toplist?id=" + id, {
        redirect: "error",
        headers: { Accept: "text/html" },
        signal: AbortSignal.any([deadline, AbortSignal.timeout(5000)]),
      });
      if (!r.ok || !r.headers.get("content-type")?.includes("text/html"))
        throw Error("unavailable");
      const entries = parseCloud(await r.text());
      if (
        entries.length < 10 ||
        (old && entries.length < old.entries.length * 0.75)
      )
        throw Error("incomplete");
      lists[id] = {
        genre,
        date: new Date().toISOString().slice(0, 10),
        entries,
      };
      failures = 0;
      await wait(550);
    } catch {
      failures++;
      if (old) lists[id] = old;
      console.warn("Retaining available metadata:", id);
    }
  }
  if (!Object.keys(lists).length) throw Error("No usable charts");
  await writeFile(
    build ? new URL("../dist/cn-charts.json", import.meta.url) : file,
    JSON.stringify({ updated: now, lists }) + "\n",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await refresh().catch((e) => {
    console.warn(e.message);
    if (!process.argv.includes("--build")) process.exitCode = 1;
  });
}
