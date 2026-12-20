import { releaseKey, namesFor } from "../../src/library/airing.js";

// Fixed catalog endpoints only. The browser can request a catalog key, never a
// remote URL. Only return episode labels and public HLS links, no upstream HTML.
export const providers = {
  非凡: [
    "api.ffzyapi.com",
    /^(?:ffzy-(?:play[s0-9]*|online\d*|ting|bofang)|feifei-(?:kan|online))\.com$/,
  ],
  电影天堂: [
    "caiji.dyttzyapi.com",
    /^(?:dyttplay1|dyttzyv|dytt-(?:cinema|hot|cine|luck|network|play|see|tv|kan|film))\.com$/,
  ],
  魔都: ["caiji.moduapi.cc", /^modujx1[0-7]\.com$/],
  红牛: ["www.hongniuzy2.com", /^bfvvs\.com$/],
  无尽: ["api.wujinapi.me", /^ppqrrs\.com$/],
  最大: ["api.zuidapi.com", /^zuidazym3u8\.com$/],
};
export function partsOf(name, raw) {
  if (
    !Object.hasOwn(providers, name) ||
    typeof raw !== "string" ||
    raw.length > 350000
  )
    return [];
  for (const g of raw.split("$$$")) {
    const parts = [];
    for (const part of g.split("#")) {
      if (!part.trim()) continue;
      const [label, link] = part.trim().split("$");
      if (
        !label ||
        label.length > 32 ||
        !/^https:\/\/[a-z0-9.-]+\/[\w./-]+\.m3u8$/i.test(link)
      )
        continue;
      const domain = link.split("/")[2].split(".").slice(-2).join(".");
      if (!providers[name][1].test(domain)) continue;
      if (
        !/^(?:第)?\d{1,4}(?:集|话|話)?$|^(?:HD|正片|全集|1080P|720P|中字|国语|日语|高清)/i.test(
          label,
        )
      )
        continue;
      parts.push([label, link]);
    }
    if (
      parts.length &&
      new Set(parts.map((p) => p[1])).size === parts.length &&
      parts.every(([label], idx) =>
        parts.length === 1 && !/^(第|\d+$)/.test(label)
          ? true
          : Number(label.match(/\d+/)?.[0]) === idx + 1,
      )
    )
      return parts;
  }
  return [];
}

// Verified first episode of this cour inside a continuous provider listing.
// Never infer offsets from the season number or the current length.
const continuous = {
  712000: ["牧神记", "2024", 105, 26],
  664395: ["钻石王牌第四季", "2026", 14, 12],
  664389: ["夜樱家的大作战第二季", "2026", 13, 12],
};
export function programMatch(name, entry, [id, title, data]) {
  if (
    !/动漫|动画/.test(entry.type_name) ||
    /里番|解说|有声|预告/.test(
      entry.type_name + entry.vod_name + entry.vod_remarks,
    )
  )
    return;
  const key = releaseKey(entry.vod_name);
  const year = String(entry.vod_year).slice(0, 4);
  const combined = continuous[id];
  if (combined && key === releaseKey(combined[0]) && year === combined[1]) {
    const offset = combined[2] - 1;
    const parts = partsOf(name, entry.vod_play_url).slice(
      offset,
      offset + combined[3],
    );
    if (!parts.length) return;
    return parts.map(([, href], idx) => ["第" + (idx + 1) + "集", href]);
  }
  if (!data.date || year !== data.date.slice(0, 4)) return;
  if (!key || !namesFor(id, title, data).some((t) => releaseKey(t) === key))
    return;
  const parts = partsOf(name, entry.vod_play_url);
  if (!parts.length || (data.eps > 0 && parts.length > data.eps)) return;
  return parts;
}

function queryTerm([id, title]) {
  const name = continuous[id]?.[0] || namesFor(id, title)[1] || title;
  return (
    name
      .replace(/第.{1,3}(?:季|期|部分).*|\s+(?:Part|Season)\s*\d.*$/i, "")
      .split(/[：:！!，,～\s]/)[0]
      .slice(0, 28) || name.slice(0, 28)
  );
}

export async function searchPrograms(row, fetcher = fetch) {
  const query = encodeURIComponent(queryTerm(row));
  return Promise.all(
    Object.entries(providers).map(async ([name, [host]]) => {
      try {
        const r = await fetcher(
          "https://" + host + "/api.php/provide/vod/?ac=detail&wd=" + query,
          {
            redirect: "manual",
            signal: AbortSignal.timeout(4800),
          },
        );
        if (!r.ok || Number(r.headers.get("content-length")) > 3000000)
          throw Error();
        const data = await r.json();
        if (!Array.isArray(data.list)) throw Error();
        const matches = data.list
          .map((v) => programMatch(name, v, row))
          .filter(Boolean);
        if (matches.length === 1) return [name, matches[0]];
        return [name, []];
      } catch {
        return [name, null];
      }
    }),
  );
}

// The calendar may roll over before the next deploy. Only accept titles from
// the current schedule, never client-provided search terms or arbitrary URLs.
async function currentWeek() {
  const key = "https://lyrain.cn/library/api/read/_airing/calendar";
  const hit = await caches.default.match(key);
  if (hit) return hit.json();
  const r = await fetch("https://api.bgm.tv/calendar", {
    headers: {
      "User-Agent": "Tokie123/LyrainLab (https://lyrain.cn/library/)",
    },
    redirect: "manual",
    signal: AbortSignal.timeout(2600),
  });
  if (!r.ok) throw Error();
  const week = await r.json();
  const rows = Object.fromEntries(
    week
      .flatMap((d) => d.items)
      .filter((i) => Number.isInteger(i.id) && i.air_date && i.name)
      .map((i) => [i.id, [i.name_cn || i.name, i.air_date, 0, i.name]]),
  );
  await caches.default
    .put(
      key,
      Response.json(rows, {
        headers: { "Cache-Control": "public, max-age=1800" },
      }),
    )
    .catch(() => {});
  return rows;
}
export async function programResponse(id, programs) {
  const key = "https://lyrain.cn/library/api/read/_airing/v1/" + id;
  const cached = await caches.default.match(key);
  if (cached) return cached;
  if (!Object.hasOwn(programs, id)) {
    if (id.startsWith("c")) return Response.json({}, { status: 404 });
    try {
      programs = await currentWeek();
    } catch {
      return Response.json({}, { status: 503 });
    }
  }
  if (!Object.hasOwn(programs, id)) return Response.json({}, { status: 404 });
  const [title, date, eps, original] = programs[id];
  const rows = await searchPrograms([
    id.startsWith("c") ? 0 : Number(id),
    title,
    { date, eps, original },
  ]);
  const ttl = rows.some(([, parts]) => !parts) ? 90 : 900;
  const res = Response.json(rows, {
    headers: {
      "Cache-Control": "public, max-age=" + ttl,
      "X-Content-Type-Options": "nosniff",
    },
  });
  await caches.default.put(key, res.clone()).catch(() => {});
  return res;
}
