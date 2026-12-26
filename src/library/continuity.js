import { chapterNumber } from "./hub.js";
const titleKey = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·:，、。]/g, "");
export function section(s) {
  const m = /^第([〇○零一二三四五六七八九十百千两\d]+)([回章话节])/.exec(
    titleKey(s),
  );
  return m ? [chapterNumber(m[1]), m[2], titleKey(s).slice(m[0].length)] : null;
}
export function locate(parts, title) {
  if (!title) return -1;
  const exact = parts.flatMap((x, i) =>
    titleKey(x.title) === titleKey(title) ? [i] : [],
  );
  if (exact.length) return exact.length === 1 ? exact[0] : -1;
  const target = section(title);
  if (!target) return -1;
  const found = parts.flatMap((p, i) => {
    const at = section(p.title);
    return at &&
      at[0] === target[0] &&
      at[1] === target[1] &&
      (!at[2] || !target[2] || at[2] === target[2])
      ? [i]
      : [];
  });
  return found.length === 1 ? found[0] : -1;
}
export function qualityWarning(blocks, previous, partial) {
  const content = (a) =>
    (a || [])
      .filter((i) => typeof i === "string")
      .join("")
      .replace(/\s/g, "");
  const t = content(blocks);
  if (!t) return blocks?.some((b) => b.image || b.bytes) ? "" : "正文为空";
  if (
    partial ||
    /(未完待续.{0,5}下一页|本章未完.{0,15}下[一1]页|点击下页继续阅读)/.test(
      t.slice(-80),
    )
  )
    return "本章可能未完整加载";
  if ((t.match(/\uFFFD/g) || []).length > Math.max(3, t.length * 0.01))
    return "疑似编码异常";
  if (t.length > 100 && t === content(previous)) return "与前一章正文重复";
  if (
    /<(!doctype|html|script)\b|请完成安全验证|开启验证码|访问过于频繁|下载.{0,8}APP.{0,8}继续阅读|请购买本章/i.test(
      t.slice(0, 600),
    )
  )
    return "疑似验证或推广页面";
  if (/记住本站域名|手机用户请浏览|本书首发域名/.test(t))
    return "疑似含推广文字";
  return "";
}
export function bufferPlan(c) {
  if (c?.saveData) return 10;
  if (/2g/.test(c?.effectiveType) || c?.downlink < 1.5) return 36;
  return c?.effectiveType === "4g" ? 18 : 24;
}
export function attachGestures(video, tools, make) {
  const label = make("small", "检测画质中");
  label.style.whiteSpace = "nowrap";
  tools.prepend(label);
  function show() {
    label.textContent = video.videoHeight
      ? video.videoWidth + " × " + video.videoHeight
      : "画质未知";
  }
  video.addEventListener("resize", show);
  video.addEventListener("loadedmetadata", show);
  let start,
    previous = 0,
    brightness = 1;
  video.addEventListener(
    "touchstart",
    (e) => {
      const t = e.touches[0],
        rect = video.getBoundingClientRect();
      start =
        e.touches.length === 1 && t.clientY < rect.bottom - 46
          ? {
              x: t.clientX,
              y: t.clientY,
              b: brightness,
              playing: !video.paused,
            }
          : null;
    },
    { passive: true },
  );
  video.addEventListener(
    "touchmove",
    (e) => {
      if (!start || e.touches.length !== 1) {
        start = null;
        return;
      }
      const dy = start.y - e.touches[0].clientY;
      if (
        Math.abs(dy) < 15 ||
        Math.abs(dy) < 1.5 * Math.abs(start.x - e.touches[0].clientX)
      )
        return;
      if (e.cancelable) e.preventDefault();
      brightness = Math.max(
        0.35,
        Math.min(1.6, start.b + dy / video.clientHeight),
      );
      video.style.filter = "brightness(" + brightness + ")";
      label.textContent = "亮度 " + Math.round(brightness * 100) + "%";
    },
    { passive: false },
  );
  video.addEventListener(
    "touchend",
    (e) => {
      if (!start) return;
      const t = e.changedTouches[0],
        now = Date.now();
      if (Math.hypot(t.clientX - start.x, t.clientY - start.y) < 16) {
        if (now - previous < 310) {
          if (e.cancelable) e.preventDefault();
          if (start.playing) video.pause();
          else video.play().catch(() => {});
          previous = 0;
        } else previous = now;
      } else previous = 0;
      start = null;
      show();
    },
    { passive: false },
  );
}
