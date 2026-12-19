import SparkMD5 from "spark-md5";
import { json } from "./sources.js";

// This public library uses an MD5 of the playback URL as a video ID.
// Never forward the original playback URL or send comments on a user's behalf.
export function videoId(address) {
  return SparkMD5.hash(address);
}
export function parseDanmaku(data) {
  if (data?.code !== 200 || !Array.isArray(data.danmuku))
    throw Error("弹幕服务响应异常");
  const seen = new Set(),
    out = [];
  for (const { time, text } of data.danmuku) {
    const t = Number(time);
    if (
      !Number.isFinite(t) ||
      t < 0 ||
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 150 ||
      /^请遵守弹幕礼仪/.test(text)
    )
      continue;
    const id = Math.floor(t) + ":" + text.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push([t, text.trim()]);
    if (out.length >= 12000) break;
  }
  return out.sort((a, b) => a[0] - b[0]);
}
const cache = new Map();
export async function onlineComments(id) {
  const previous = cache.get(id);
  if (previous && Date.now() - previous.time < 300000) return previous.comments;
  const comments = parseDanmaku(
    await json(
      "https://danmu.zxz.ee/?mode=artplayer&type=json&id=" +
        encodeURIComponent(id),
      AbortSignal.timeout(7000),
    ),
  );
  if (cache.size > 15) cache.delete(cache.keys().next().value);
  cache.set(id, { comments, time: Date.now() });
  return comments;
}
export function platformId(value) {
  if (/^[a-f0-9]{32}$/i.test(value)) return value.toLowerCase();
  const link = new URL(value);
  if (
    link.protocol !== "https:" ||
    link.username ||
    link.password ||
    !["v.qq.com", "www.iqiyi.com", "www.mgtv.com", "v.youku.com"].includes(
      link.hostname,
    ) ||
    !link.pathname.endsWith(".html")
  )
    throw Error();
  return link.origin + link.pathname;
}
