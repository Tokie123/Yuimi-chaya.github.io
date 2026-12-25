const aliases = {
  哔哩哔哩番剧: "b站 bilibili b站追番 看动漫 追番",
  哔哩哔哩漫画: "b站 bilibili b站漫画",
  pixiv: "p站 画师 找画师 插画师",
  SauceNAO: "找画师 图片出处 反向搜图",
  搜图bot酱: "找画师 以图搜图",
  Wallhaven: "找壁纸 桌面背景",
  动漫图片和壁纸: "找壁纸",
  Bangumi: "bgm 番组计划 追番 时间表",
  GitHub: "代码 开源 github 代码仓库",
  trace: "以图搜番 截图找番",
  网易云音乐: "网易云 网易 听歌 歌单",
  "QQ 音乐": "qq音乐 听歌",
  "Apple Music": "苹果音乐 听歌",
  Spotify: "听歌 歌单",
};
const clean = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
export function searchKey(name, extra, url) {
  return [name, extra, url, Object.hasOwn(aliases, name) ? aliases[name] : ""]
    .map(clean)
    .join("|");
}
export function words(text) {
  return text.trim().split(/\s+/).map(clean).filter(Boolean);
}
export function siteUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw.length > 2048 || /[\u0000-\u001f\\]/.test(raw)) return "";
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(raw) && !/^[\w.-]+:\d+(?:\/|$)/.test(raw)
        ? raw
        : "https://" + raw,
    );
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      !url.hostname ||
      url.href.length > 2048
    )
      return "";
    return url.href;
  } catch {
    return "";
  }
}
export function movePin(rows, from, to) {
  const out = [...rows];
  if (from >= 0 && from < out.length && to >= 0 && to < out.length)
    out.splice(to, 0, ...out.splice(from, 1));
  return out;
}
export function statusLabel(code) {
  if (code === 404 || code === 410) return "链接异常";
  if (code >= 500 && code <= 599) return "服务异常";
  if (code === 0) return "检测超时";
  if (code === -1) return "无法连接";
  return "";
}
