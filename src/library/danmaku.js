import SparkMD5 from "spark-md5";
import { json } from "./sources.js";

// Only a public video identifier is sent automatically, not signed media URLs.
export function videoId(address) {
  return SparkMD5.hash(address);
}
export function mergeComments(...sets) {
  const seen = new Set(),
    out = [];
  for (const [time, value] of sets.flat()) {
    const t = Number(time),
      text = typeof value === "string" ? value.trim() : "";
    if (
      !Number.isFinite(t) ||
      t < 0 ||
      !text ||
      text.length > 150 ||
      /^(请大家遵守弹幕礼仪|请遵守弹幕礼仪|一条弹幕都没有|请文明发送弹幕)/.test(
        text,
      )
    )
      continue;
    const key = Math.floor(t) + ":" + text;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([t, text]);
    if (out.length >= 12000) break;
  }
  return out.sort((a, b) => a[0] - b[0]);
}
export function parseDanmaku(data, provider = "zxz") {
  if (provider === "qq") {
    if (!Array.isArray(data?.barrage_list)) throw Error("腾讯弹幕分段不可用");
    return mergeComments(
      data.barrage_list.map((v) => [Number(v.time_offset) / 1000, v.content]),
    );
  }
  if (
    !Array.isArray(data?.danmuku) ||
    data.code !== (provider === "247" ? 23 : 200)
  )
    throw Error("弹幕响应无效");
  return mergeComments(
    data.danmuku.map((v) =>
      provider === "247" ? [v[0], v[4]] : [v.time, v.text],
    ),
  );
}
export function platformId(value) {
  if (/^[a-f0-9]{32}$/i.test(value)) return value.toLowerCase();
  const link = new URL(value);
  if (
    link.protocol !== "https:" ||
    link.username ||
    link.password ||
    !["v.qq.com", "www.iqiyi.com", "www.mgtv.com", "v.youku.com"].includes(
      link.host,
    ) ||
    !link.pathname.endsWith(".html")
  )
    throw Error("请填写公开单集网址或 32 位视频 ID");
  return link.origin + link.pathname;
}
const cache = new Map();
async function cached(path, parse) {
  const old = cache.get(path);
  if (old && Date.now() - old.at < 900000) return old.promise;
  const promise = json(path, AbortSignal.timeout(6400))
    .then(parse)
    .catch((e) => {
      cache.delete(path);
      throw e;
    });
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(path, { at: Date.now(), promise });
  return promise;
}
export async function onlineComments(id, source = "auto", seconds = 0) {
  id = platformId(id);
  const qq = id.match(
    /^https:\/\/v\.qq\.com\/(?:[^/]+\/)*(\w{11})\.html$/,
  )?.[1];
  const get = async (name) => {
    if (name === "qq") {
      if (!qq) throw Error("需要腾讯视频的单集链接");
      const domain = "https://dm.video.qq.com/barrage/";
      const map = await cached(domain + "base/" + qq, (v) =>
        Object.values(v.segment_index || {})
          .filter((s) => /^t\/v\d+\/\d+\/\d+$/.test(s.segment_name))
          .sort((a, b) => a.segment_start - b.segment_start),
      );
      const i = map.findLastIndex(
        (s) => Number(s.segment_start) <= seconds * 1000,
      );
      if (i < 0) throw Error("无弹幕分段");
      const parts = await Promise.allSettled(
        map
          .slice(i, i + 2)
          .map((s) =>
            cached(domain + "segment/" + qq + "/" + s.segment_name, (v) =>
              parseDanmaku(v, name),
            ),
          ),
      );
      if (parts.every((r) => r.status === "rejected"))
        throw Error("分段请求失败");
      return mergeComments(...parts.map((r) => r.value || []));
    }
    const base =
      name === "247"
        ? "https://dmk.247kan.com/?ac=dm&" +
          (id.startsWith("https:") ? "url=" : "id=")
        : "https://danmu.zxz.ee/?mode=artplayer&type=json&id=";
    return cached(base + encodeURIComponent(id), (v) => parseDanmaku(v, name));
  };
  if (source === "auto" && qq) source = "qq";
  if (source !== "auto") return get(source);
  const services = ["247", "zxz"].map(get);
  try {
    return await Promise.any(
      services.map(async (job) => {
        const list = await job;
        if (!list.length) throw Error();
        return list;
      }),
    );
  } catch {
    const done = await Promise.allSettled(services);
    if (done.some((r) => r.status === "fulfilled")) return [];
    throw Error("弹幕暂不可用");
  }
}
