import { phase, rememberVisit, visitDay, readList } from "./journal.js";
import { termIndex } from "./terms.js";
import { wallpapers as data, tracks, tags as rainTags, epochs } from "./theme";
import { noticeContent as noticeData } from "../data/noticeContent";
import { profileIdentity } from "@/core/data/profile";
import { live2dGazeTarget } from "../lib/live2d-input.mjs";
import { clampWaifuPosition } from "../lib/waifu-anchor.mjs";
const dynamics = {
  live2dGazeTarget,
  clampWaifuPosition,
  envelope: (elapsed, attack, hold, release) => {
    if (!Number.isFinite(elapsed) || elapsed < 0) return 0;
    if (elapsed < attack) return smoothstep(elapsed / attack);
    if (elapsed < attack + hold) return 1;
    return 1 - smoothstep((elapsed - attack - hold) / release);
  },
};
const smoothstep = (v) => {
  const p = Math.max(0, Math.min(1, v));
  return p * p * (3 - 2 * p);
};
const images = Object.fromEntries(
  data.map(([id, , key]) => [key, "/elysia/" + id + "-card.webp?v=2"]),
);
const $ = (s) => document.querySelector(s),
  icon = (n) => '<svg aria-hidden="true"><use href="#' + n + '"/></svg>';
const mobile = matchMedia("(max-width:760px),(max-aspect-ratio:4/5)");
let cycle = false;
let index = 0,
  scheme = "day",
  shown = false;
function info(title, text) {
  $("dialog h2").textContent = title;
  $("dialog p").innerHTML = text;
  $("dialog").showModal();
}
function profile(open) {
  shown = open;
  $(".hero-copy").hidden = open && !mobile.matches;
  $(".profile").hidden = !open && !mobile.matches;
}
function sourceInfo() {
  let [id, n, k, size, who, pop, url, desc] = data[index];
  info(
    id + " · " + n,
    desc +
      "<br><br>" +
      size +
      "　" +
      pop +
      '<br><a target="_blank" rel="noreferrer" href="' +
      url +
      '">' +
      who +
      " ↗</a><br>作品版权归原作者所有。",
  );
}
function applyMode() {
  const night = cycle ? body.dataset.phase === "night" :
    scheme === "night" || (scheme === "system" && systemNight.matches);
  document.body.classList.toggle("night", night);
  $(".mode").innerHTML = icon(night ? "sun" : "moon");
  $(".mode").setAttribute("aria-pressed", String(night));
  $("#follow-system")?.setAttribute(
    "aria-pressed",
    String(!cycle && scheme === "system"),
  );
}
function changeMode(value) {
  setCycle(false);
  scheme = value;
  set("scheme", scheme);
  applyMode();
}
function select(i, manual = false) {
  if (manual && cycle) { cycle = false; set("cycle", 0); refreshSky(); }
  index = i;
  if (manual) { set("dailyWall",0); set("wall", i); }
  const [id, name, key, size, who, pop, url] = data[i];
  document.body.dataset.v = id;
  $("#garden")?.style.setProperty("--garden-picture", "url(/elysia/" + id + "-card.webp?v=2)");
  if (!$("#home").hidden) window.lyrainWall(id);
  $(".art-title").innerHTML =
    "<span>0" + (i + 1) + "  /  05</span>" + id + " · " + name + "  ↗";
  applyMode();
  document
    .querySelectorAll(".picker button")
    .forEach((el, j) => el.setAttribute("aria-pressed", i === j));
  $("#credits").innerHTML =
    "当前壁纸　" +
    id +
    " · " +
    name +
    '　<a href="' +
    url +
    '">' +
    who +
    " ↗</a>";
}
let $$ = (q, el = document) => Array.from(el.querySelectorAll(q)),
  home = $("#home"),
  inside = $("#inside"),
  header = $(".site-header"),
  body = document.body;
const esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  pad = (n) => String(n).padStart(2, "0");
const art = (n) => images[data[n][2]],
  ext = (url, text, cls = "") =>
    `<a class="${cls}" target="_blank" rel="noreferrer" href="${esc(url)}">${text} ${icon("go")}</a>`;
const clamp = (n) => Math.min(1, Math.max(0, n));
let reduced = matchMedia("(prefers-reduced-motion:reduce)"),
  quiet = () => reduced.matches || body.classList.contains("still"),
  scrollToY = (y) =>
    window.scrollTo({ top: y, behavior: quiet() ? "instant" : "smooth" });
function start() {
  $(".stars").innerHTML = [
    [6, 24, 17],
    [29, 26, 10],
    [38, 29, 24],
    [48, 21, 17],
    [51, 70, 27],
    [43, 78, 13],
    [9, 83, 22],
    [34, 68, 9],
    [18, 21, 12],
    [92, 67, 28],
    [89, 30, 16],
    [77, 83, 12],
    [57, 38, 9],
    [96, 43, 14],
    [37, 61, 19],
  ]
    .map(
      ([x, y, w]) =>
        '<svg style="left:' +
        x +
        "%;top:" +
        y +
        "%;width:" +
        w +
        "px;height:" +
        w +
        'px"><use href="#spark"/></svg>',
    )
    .join("");
  data.forEach(([id, title, key], i) => {
    let b = document.createElement("button");
    b.title = id + " · " + title;
    b.setAttribute("aria-label", b.title);
    b.style.backgroundImage = "url(/elysia/picker.webp)";
    b.style.backgroundSize = data.length * 100 + "% 100%";
    b.style.backgroundPosition = (100 * i) / Math.max(1, data.length - 1) + "% center";
    b.onclick = () => select(i, true);
    $(".picker").append(b);
  });
  $(".mode").onclick = () =>
    changeMode(document.body.classList.contains("night") ? "day" : "night");
  matchMedia("(max-aspect-ratio:4/5)").addEventListener("change", () => select(index));
  mobile.addEventListener("change", () => profile(shown));
  window.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      active ||
      $("dialog[open]") ||
      $("#home").hidden ||
      e.target.closest("input,textarea,select,[contenteditable=true]")
    )
      return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft")
      select((index + (e.key === "ArrowRight" ? 1 : 4)) % 5, true);
    if (e.key === "Escape" && shown) showCard(false);
  });
  const saved = cycle ? phase().index : get("dailyWall","0")==="1"?wallToday():Number(get("wall", 0));
  refreshSky();
  select(Number.isInteger(saved) && data[saved] ? saved : 0);
  profile(false);
}

const get = (key, def) => {
    try {
      return localStorage.getItem("lyrain-ely3-" + key) ?? def;
    } catch {
      return def;
    }
  },
  set = (key, value) => {
    try {
      localStorage.setItem("lyrain-ely3-" + key, value);
    } catch {}
  };
const savedKey = (path) => "saved-" + path;
let size = Math.min(23, Math.max(14, Number(get("font", 17)) || 17));
function fontsize(d) {
  size = Math.min(23, Math.max(14, size + d));
  set("font", size);
  body.style.setProperty("--reading", size + "px");
}

// Native lazy loading can fetch the entire archive on slow mobile connections.
// Rebind after an Astro swap, including the persisted (sometimes hidden) home.
function revealImage(img) {
  if (!img.dataset.near) return;
  if (img.closest(".night-line") && mobile.matches) img.src = "/station-640.webp";
  else if (img.closest(".post-line") && mobile.matches) img.src = "/post-660.webp";
  else img.src = img.dataset.near;
  delete img.dataset.near;
}
let nearImages;
function watchImages() {
  nearImages?.disconnect();
  const images = $$("img[data-near]", home.hidden ? inside : home);
  if (!images.length) return;
  if (!("IntersectionObserver" in window)) return images.forEach(revealImage);
  const onNear = (entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      revealImage(entry.target);
    }
  };
  // Keep home cards just below the fold out of the initial mobile request queue.
  nearImages = new IntersectionObserver(onNear, {
    rootMargin: home.hidden ? "240px 0px" : "64px 0px",
  });
  for (const img of images) nearImages.observe(img);
}
function route() {
  const alternate = $("#alternate-site");
  if (alternate) {
    const mirror = location.hostname === "mirror.lyrain.cn";
    alternate.textContent = mirror ? "返回主站 ↗" : "备用站 ↗";
    alternate.href = (mirror ? "https://lyrain.cn" : "https://mirror.lyrain.cn") + location.pathname;
  }
  let path = location.pathname.replace(/\/+$/, "") + "/";
  home.hidden = path !== "/";
  inside.hidden = !home.hidden;
  body.classList.toggle("inner", home.hidden);
  body.style.setProperty("--reading", size + "px");
  $$(".nav-links a").forEach((a) => {
    const on = a.pathname === "/" ? !home.hidden : path.startsWith(a.pathname);
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  dismiss();
  $("dialog").close();
  if (!home.hidden) profile(false);
  const menu = $(".chapters-menu");
  if (menu) {
    const compact = matchMedia("(max-width:1000px)");
    menu.open = !compact.matches;
    menu.addEventListener("click", (e) => {
      if (compact.matches && e.target.closest("a")) menu.open = false;
    });
  }
  const back = $(".article-top a");
  if (back) {
    try {
      if (sessionStorage.getItem("archive-post") === location.pathname)
        back.search = sessionStorage.getItem("archive-query") || "";
    } catch {}
  }
  if ($("#save-post")) mountReader();
  const garden = $("#garden");
  if (garden && !garden.dataset.mounted) {
    garden.dataset.mounted = "1";
    import("./garden-mode.js").then(({ mountGarden }) => {
      if (garden.isConnected) mountGarden(garden, data[index][0]);
    }).catch(() => { delete garden.dataset.mounted; });
  }
  if ($("#entries")) mountArchive();
  if ($("#shelves")) mountProfile();
  watchImages();
  checkDaily();
  sync();
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("[data-mail-reveal]")) return;
  const a = document.createElement("a");
  a.href = "mailto:" + profileIdentity.email;
  a.textContent = profileIdentity.email;
  info("邮箱", "");
  $("dialog p").append(a);
});
function mountProfile() {
  function tabs(selector, panels) {
    const buttons = $$(selector),
      pages = $$(panels);
    buttons.forEach(
      (button, i) =>
        (button.onclick = () => {
          buttons.forEach((el, j) => el.setAttribute("aria-pressed", i === j));
          pages.forEach((el, j) => (el.hidden = i !== j));
        }),
    );
  }
  tabs("#shelves button", "#shelves .shelf");
  tabs("#moments button", "#moments figure");
}
function mountReader() {
  const focus = $("#focus-read");
  focus.onclick = () => {
    const on = body.classList.toggle("focus-read");
    focus.setAttribute("aria-pressed", on);
    focus.textContent = on ? "退出专注" : "专注阅读";
    if (on) dismiss();
  };
  const key = savedKey(location.pathname),
    save = $("#save-post"),
    resume = $("#resume-post");
  const article = $(".prose");
  const url = location.pathname;
  const logReading = () => rememberVisit("reads", url, progress());
  let saved = get(key, "") !== "",
    previous = Number(get(key, 0));
  const render = () => {
    save.textContent = saved ? "★ 已收藏" : "☆ 收藏";
    save.setAttribute("aria-pressed", saved);
    resume.hidden = !(previous > 0 && previous < 100);
    resume.textContent = "接着读 · " + previous + "%";
  };
  const distance = () => Math.max(1, article.offsetHeight - innerHeight + 155);
  const progress = () =>
    Math.round(
      100 * clamp((145 - article.getBoundingClientRect().top) / distance()),
    );
  save.onclick = () => {
    set(key, saved ? "" : progress());
    if ((get(key, "") !== "") === saved)
      return toast("无法保存，请检查浏览器存储权限");
    saved = !saved;
    previous = 0;
    render();
    toast(saved ? "已收藏，阅读位置将保存在此浏览器" : "已移除收藏和阅读位置");
  };
  $("#share-post").onclick = () =>
    copyText(location.origin + location.pathname);
  resume.onclick = () =>
    scrollToY(
      scrollY +
        article.getBoundingClientRect().top -
        145 +
        (distance() * previous) / 100,
    );
  const lastRead = readList("reads").find(row => row?.id === url);
  if (!saved) previous = Number(lastRead?.progress) || 0;
  rememberVisit("reads", url, lastRead?.progress || 0);
  const signal = new AbortController();
  let timer;
  function remember() {
    clearTimeout(timer);
    if (article.isConnected && progress() > 0) logReading();
    if (!saved || !article.isConnected || !get(key, "")) return;
    const value = progress();
    if (value > 0) set(key, value);
  }
  addEventListener(
    "scroll",
    () => {
      clearTimeout(timer);
      timer = setTimeout(remember, 350);
    },
    { passive: true, signal: signal.signal },
  );
  addEventListener("pagehide", remember, { signal: signal.signal });
  document.addEventListener(
    "astro:before-swap",
    () => {
      remember();
      signal.abort();
    },
    { once: true },
  );
  render();
}
function mountArchive() {
  const box = $(".find input"),
    cats = $$("#cats button"),
    entries = $$("#entries .entry"),
    empty = $(".empty");
  const params = new URLSearchParams(location.search);
  const savedOnly = $("#saved-only"),
    order = $("#archive-order");
  order.value = params.get("sort") || "";
  if (order.selectedIndex < 0) order.selectedIndex = 0;
  let starred = params.get("saved") === "1";
  const arrangeEntries = () => {
    const sorted = [...entries];
    if (order.value === "published")
      sorted.sort((a, b) => b.dataset.published - a.dataset.published);
    if (order.value === "short" || order.value === "long")
      sorted.sort(
        (a, b) =>
          (a.dataset.words - b.dataset.words) *
          (order.value === "long" ? -1 : 1),
      );
    $("#entries").append(...sorted);
  };
  order.onchange = () => {
    arrangeEntries();
    filter();
  };
  if (order.value) arrangeEntries();
  savedOnly.onclick = () => {
    starred = !starred;
    filter();
  };
  box.value = params.get("q") || "";
  let cat =
      cats.find((b) => b.dataset.cat === params.get("cat"))?.dataset.cat || "",
    key = 0,
    engine;
  async function filter() {
    const stamp = ++key,
      q = box.value.trim().toLowerCase();
    const url = new URL(location.href);
    for (const [name, value] of [
      ["q", box.value.trim()],
      ["cat", cat],
      ["sort", order.value],
      ["saved", starred ? "1" : ""],
    ]) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    if (url.href !== location.href)
      history.replaceState(history.state, "", url);
    savedOnly.setAttribute("aria-pressed", starred);
    let hits;
    if (q)
      try {
        engine ??= await import(/* @vite-ignore */ "/pagefind/pagefind.js");
        const result = await engine.search(q);
        hits = new Set(
          (await Promise.all(result.results.map((x) => x.data()))).map((p) =>
            new URL(p.url, location.origin).pathname.replace(/\/$/, ""),
          ),
        );
      } catch {}
    if (!box.isConnected || key !== stamp) return;
    let count = 0;
    for (let link of entries) {
      const saved = get(savedKey(link.pathname), "") !== "";
      link.querySelector(".saved-star").hidden = !saved;
      const matches =
        (!starred || saved) &&
        (!cat || link.dataset.cat === cat) &&
        (!q ||
          link.textContent.toLowerCase().includes(q) ||
          hits?.has(link.pathname.replace(/\/$/, "")));
      link.hidden = !matches;
      if (matches) count++;
    }
    $("#amount").textContent = count + " 篇笔记";
    empty.hidden = count > 0;
  }
  cats.forEach(
    (b) =>
      (b.onclick = () => {
        cat = b.dataset.cat;
        cats.forEach((el) => el.setAttribute("aria-pressed", b === el));
        filter();
      }),
  );
  $(".empty button").onclick = () => {
    starred = false;
    box.value = "";
    cats[0].click();
  };
  box.oninput = filter;
  box.onkeydown = (e) => {
    if (e.key === "Escape" && !e.isComposing) {
      e.preventDefault();
      box.value = "";
      filter();
    }
  };
  $("#entries").addEventListener(
    "click",
    (e) => {
      const link = e.target.closest("a.entry");
      if (!link) return;
      try {
        sessionStorage.setItem("archive-post", link.pathname);
        sessionStorage.setItem("archive-query", location.search);
      } catch {}
    },
    true,
  );
  cats.forEach((b) => b.setAttribute("aria-pressed", b.dataset.cat === cat));
  filter();
}

const systemNight = matchMedia("(prefers-color-scheme: dark)");
cycle = get("cycle", "0") === "1";
scheme = get("scheme", "day");
systemNight.addEventListener("change", applyMode);
function syncAppearance() {
  const next=get("cycle","0")==="1";
  const mode=get("scheme","day");
  if(next===cycle && scheme===mode)return;
  cycle=next;
  scheme=mode;
  refreshSky();
  if(!cycle)select(Number(get("wall","0"))||0);
  applyMode();
  $("#sun-cycle")?.setAttribute("aria-pressed",String(cycle));
}
window.addEventListener("storage",e=>{
  if(!e.key || ["lyrain-ely3-cycle","lyrain-ely3-scheme"].includes(e.key))syncAppearance();
});
window.addEventListener("pageshow",syncAppearance);
start();
const glyph = {
  music:
    "M9 17V5L20 3V15M9 8L20 6M9 17A3 3 0 1 1 3 17A3 3 0 1 1 9 17M20 15A3 3 0 1 1 14 15A3 3 0 1 1 20 15",
  clock: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 15",
  settings:
    "M4 5H10M15 5H20M4 12H6M11 12H20M4 19H13M18 19H20M10 3H15V7H10ZM6 10H11V14H6ZM13 17H18V21H13Z",
  prev: "M5 5V19M19 5L8 12L19 19Z",
  next: "M19 5V19M5 5L16 12L5 19Z",
  play: "M6 4L20 12L6 20Z",
  pause: "M7 5V19M17 5V19",
};
const sym = (n) =>
  n === "mail"
    ? icon("envelope")
    : glyph[n]
      ? `<svg viewBox="0 0 24 24"><path d="${glyph[n]}"/></svg>`
      : icon(n);
const tools = [
  ["music", "音乐盒"],
  ["clock", "时间表"],
  ["mail", "今日公告"],
  ["settings", "小工具"],
];
$("#utilities").insertAdjacentHTML(
  "beforeend",
  `<div id="rain" aria-hidden="true"></div>
<aside id="dock" class="glass" aria-label="乐土工具箱">${tools.map(([k, n]) => `<button title="${n}" aria-label="${n}" data-panel="${k}" onclick="panel('${k}')">${sym(k)}</button>`).join("")}</aside>
<button class="pocket glass" onclick="panel('settings')" aria-label="打开工具箱">${icon("flower")}</button>
<aside id="drawer" class="glass" aria-label="花庭手帐" hidden><header><div class="meta">${icon("flower")}　LYRAIN LAB</div><button aria-label="收起" onclick="dismiss()">${icon("close")}</button></header><div id="tabstrip">${tools.map(([k, n]) => `<button data-panel="${k}" onclick="panel('${k}',true)">${n}</button>`).join("")}</div>
<div class="panel" id="music" hidden><a href="/music/" class="pill">花庭音乐厅 · 本地歌单与白噪音 ↗</a><div class="album"><div class="disc"><i></i></div><div><div class="meta">Elysia Radio</div><h3 id="song"></h3><small id="tracknum"></small></div></div>
<input type="range" aria-label="播放进度" min="0" max="1000" step="1" value="0" id="seek"><div class="dur"><span id="elapsed"></span><span id="duration"></span></div>
<div class="transport"><button aria-label="上一首" onclick="stepSong(-1)">${sym("prev")}</button><button id="play" aria-label="播放或暂停">${sym("play")}</button><button aria-label="下一首" onclick="stepSong(1)">${sym("next")}</button></div>
<div class="vol">音量 <input type="range" aria-label="音量" id="vol" min="0" max="100" value="50"><button id="loop">顺序播放</button></div><div id="playlist">${tracks.map((t, i) => `<button onclick="changeTrack(${i},true)"><em>${pad(i + 1)}</em>${esc(t.title)}</button>`).join("")}</div></div>
<div class="panel" id="clock" hidden><div class="nowblock"><span data-date></span><strong data-clock></strong><small data-zone></small></div><div id="month"></div><div class="timeline"></div><button class="weather" onclick="weather()">查询本地天气 · 自动定位</button></div>
<div class="panel" id="mail" hidden></div><div class="panel" id="settings" hidden></div></aside>
<div id="buddy" hidden><div class="bubble" role="status" hidden></div><button id="sprite" aria-label="星铃，说句话" title="星铃 · 点击对话，拖动移位"></button></div>
<nav id="context" class="glass" hidden></nav><div id="toast" role="status" hidden></div>
<audio id="player" preload="none"></audio>`,
);
let active = "",
  toastTimer,
  bubbleTimer,
  lineNo = 0;
function toast(s) {
  let x = $("#toast");
  x.textContent = s;
  x.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (x.hidden = true), 2900);
}
let panelTrigger;
function dismiss(restore = true) {
  const returnFocus =
    restore && active && $("#drawer").contains(document.activeElement);

  $("#context").hidden = true;
  active = "";
  delete body.dataset.panel;
  $("#drawer").hidden = true;
  $$("button[data-panel]").forEach((b) =>
    b.setAttribute("aria-pressed", "false"),
  );
  if (returnFocus) {
    const target = panelTrigger?.getClientRects().length
      ? panelTrigger
      : $("#unfold");
    target?.focus({ preventScroll: true });
  }
}
function panel(k, force = false) {
  if (k === active && !force) {
    dismiss();
    return;
  }
  const opening = !active;
  if (opening) panelTrigger = document.activeElement;
  dismiss(false);
  active = k;
  $("#drawer").scrollTop = 0;
  body.dataset.panel = k;
  $("#drawer").hidden = false;
  $$(".panel").forEach((el) => (el.hidden = el.id !== k));
  $$("button[data-panel]").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.panel === k),
  );
  if (opening && panelTrigger?.matches("button"))
    $("#drawer header button").focus({ preventScroll: true });
  if (k === "settings") settings();
  if (k === "mail") letter();
  if (k === "clock") {
    calendar();
    tick();
  }
}
$(".notice").onclick = () => panel("mail");
document.addEventListener("pointerdown", (e) => {
  if (
    !e.target.closest(
      "#drawer,#dock,.pocket,.notice,#context,dialog,#buddy,.shortcuts",
    )
  )
    dismiss();
});
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.isComposing || $("dialog[open]")) return;
  if (e.key === "Escape") {
    if (active) dismiss();
    else if (body.classList.contains("focus-read")) $("#focus-read")?.click();
    else if (phoneOpen()) fold(true);
    return;
  }
  if (
    e.key !== "/" ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.target.closest("input,select,textarea,[contenteditable=true]")
  )
    return;
  const box =
    $("#garden input") ||
    $(".find input") ||
    (!home.hidden && $(".journal-search input"));
  if (!box) return;
  e.preventDefault();
  dismiss();
  box.focus({ preventScroll: true });
  box.select();
  box.scrollIntoView({
    block: "center",
    behavior: quiet() ? "instant" : "smooth",
  });
});

const audio = $("#player");
let track = Math.min(tracks.length - 1, Number(get("track", "0")) || 0),
  repeat = false;
function setplay() {
  updateMini();
  body.classList.toggle("playing", !audio.paused);
  $("#play").setAttribute("aria-label", audio.paused ? "播放" : "暂停");
  $("#play").innerHTML = sym(audio.paused ? "play" : "pause");
  $("#tracknum").textContent =
    pad(track + 1) +
    " / " +
    pad(tracks.length) +
    (audio.paused ? "　·　已暂停" : "　·　播放中");
}
const mm = (s) =>
  isFinite(s)
    ? pad(Math.floor(s / 60)) + ":" + pad(Math.floor(s % 60))
    : "--:--";
function progress() {
  let seconds = audio.currentTime;
  $("#seek").value = audio.duration ? (seconds / audio.duration) * 1000 : 0;
  $("#elapsed").textContent = mm(seconds);
  $("#duration").textContent = mm(audio.duration);
}
const officialCount = tracks.length;
let requestNo = 0,
  previewFailed = false;
$("#playlist").insertAdjacentHTML(
  "beforebegin",
  `<div class="sources3"><span id="songSource"></span><a id="apple" target="_blank" rel="noreferrer">Apple Music ↗</a></div><div id="playFail" hidden></div>`,
);
$("#music").insertAdjacentHTML(
  "beforeend",
  `<div id="altSound"><button id="chimes">离线原创 · 花庭夜曲</button><label>本地选曲<input type="file" id="localSong" multiple accept="audio/*"></label></div>`,
);
function updateMini() {
  const t = tracks[track];
  if (!t) return;
  const label = t.local
    ? "本地音乐"
    : t.own
      ? "原创音乐盒"
      : "Apple Music · 试听";
  $("#songSource").textContent = label;
  $("#apple").hidden = !t.url;
  $("#apple").href = t.url || "#";
  if (!$("#miniTrack")) return;
  $("#miniTrack").textContent = t.title;
  $("#miniArtist").textContent = t.artist;
  $("#miniPlay").innerHTML = sym(audio.paused ? "play" : "pause");
  $("#miniPlay").setAttribute("aria-label", audio.paused ? "播放" : "暂停");
  $("#miniDisc").classList.toggle("running", !audio.paused);
  const quick = $("#quick-play");
  quick.innerHTML = sym(audio.paused ? "play" : "pause");
  quick.title = (audio.paused ? "播放" : "暂停") + " · " + t.title;
  quick.setAttribute("aria-label", quick.title);
}
function failed() {
  if (previewFailed || !audio.paused) return;
  previewFailed = true;
  let native = track >= officialCount;
  let message = native
    ? "本地文件无法解码，请换一首。"
    : "此浏览器暂时无法试听，可用 Apple Music 打开，或听离线原创曲。";
  $("#playFail").textContent = message;
  $("#playFail").hidden = false;
  if (active !== "music") toast(message);
}
function play() {
  previewFailed = false;
  $("#playFail").hidden = true;
  let seq = ++requestNo;
  audio.play().catch((e) => {
    if (seq !== requestNo || e.name === "AbortError") return;
    if (e.name === "NotAllowedError") {
      toast("点击播放按钮开始试听");
      return;
    }
    failed();
  });
}
function changeTrack(i, go = false, resume = 0) {
  requestNo++;
  audio.pause();
  track = (i + tracks.length) % tracks.length;
  let item = tracks[track];
  previewFailed = false;
  $("#playFail").hidden = true;
  audio.src = item.src;
  set("track", track < officialCount ? track : 0);
  set("seconds", 0);
  $("#song").textContent = item.title;
  $("#song").title = item.artist;
  $$("#playlist button").forEach((b, j) =>
    b.classList.toggle("selected", j === track),
  );
  if (resume > 0 && track < officialCount) audio.currentTime = resume;
  setplay();
  progress();
  if (go) play();
}
function addSong(t) {
  const j = tracks.push(t) - 1;
  let btn = document.createElement("button");
  btn.textContent = "✧　" + t.title;
  btn.onclick = () => changeTrack(j, true);
  $("#playlist").append(btn);
  return j;
}
$("#localSong").onchange = (e) => {
  let first = tracks.length;
  for (const f of e.target.files)
    addSong({
      title: f.name.replace(/\.[^.]+$/, ""),
      local: true,
      artist: "我的音乐 · 本地播放",
      src: URL.createObjectURL(f),
    });
  if (tracks.length > first) changeTrack(first, true);
  e.target.value = "";
};
function musicBox() {
  const sr = 24000,
    beat = 0.59,
    dur = beat * 6 * 16 + 5,
    a = new Float32Array(Math.ceil(dur * sr));
  const tone = (m, t, len, amp, low = false) => {
    const rate = (6.28318530718 * 440 * 2 ** ((m - 69) / 12)) / sr;
    const start = Math.round(t * sr),
      steps = Math.floor(len * sr);
    for (let j = 0; j < steps && start + j < a.length; j++) {
      let z = j / sr,
        p = rate * j;
      a[start + j] +=
        amp *
        Math.min(1, z * 140, (steps - j) / 1200) *
        Math.exp(-(low ? 1.3 : 1.95) * z) *
        (Math.sin(p) +
          0.32 * Math.sin(2.003 * p) +
          0.12 * Math.sin(3.006 * p) * Math.exp(-3 * z) +
          0.19 * Math.sin(5.03 * p) * Math.exp(-5 * z));
    }
  };
  const chords = [
    [50, 57, 62, 66],
    [47, 54, 62, 66],
    [43, 50, 59, 62],
    [45, 52, 61, 64],
    [42, 49, 57, 64],
    [43, 50, 59, 62],
    [40, 47, 55, 62],
    [45, 52, 57, 61],
    [50, 57, 62, 66],
    [49, 57, 61, 64],
    [47, 54, 62, 66],
    [43, 50, 59, 62],
    [40, 47, 55, 62],
    [45, 52, 61, 64],
    [43, 50, 57, 62],
    [38, 45, 54, 62],
  ];
  const melody = [
    [78, 81, 85, 83],
    [81, 78, 74],
    [79, 83, 86, 85],
    [81, 76, 73],
    [76, 78, 81, 85],
    [83, 79, 78],
    [76, 79, 83, 88],
    [85, 81, 76],
    [90, 85, 86, 81],
    [88, 85, 81],
    [83, 78, 74, 76],
    [79, 83, 81],
    [76, 79, 83, 86],
    [85, 81, 73],
    [74, 78, 79, 81],
    [78, 74],
  ];
  chords.forEach((c, i) => {
    let t = i * 6 * beat + 0.15;
    [0, 1, 2, 3, 2, 1].forEach((k, j) =>
      tone(c[k], t + j * beat, 3.8, j ? 0.08 : 0.12, true),
    );
    melody[i].forEach((n, j) => {
      let at = t + beat * [0, 1.5, 3, 4][j];
      tone(n, at, 3.8, 0.14);
      tone(n, at + 0.21, 2.9, 0.024);
      if (i > 7 && j === 0) tone(n - 12, at, 3, 0.05);
    });
  });
  let buf = new ArrayBuffer(44 + 2 * a.length),
    v = new DataView(buf),
    word = (i, s) =>
      [...s].forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0))),
    w = (i, n) => v.setUint32(i, n, true);
  word(0, "RIFF");
  w(4, buf.byteLength - 8);
  word(8, "WAVEfmt ");
  w(16, 16);
  w(20, 65537);
  w(24, sr);
  w(28, sr * 2);
  w(32, 1048578);
  word(36, "data");
  w(40, 2 * a.length);
  for (let i = 0; i < a.length; i++)
    v.setInt16(44 + i * 2, Math.tanh(a[i] * 1.7) * 32000, true);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
$("#chimes").onclick = () => {
  let i = tracks.findIndex((x) => x.own);
  if (i < 0)
    i = addSong({
      own: true,
      title: "花庭夜曲",
      artist: "Lyrain Lab · 原创音乐盒",
      src: musicBox(),
    });
  changeTrack(i, true);
};

audio.onpause = setplay;
audio.onplay = () => {
  setplay();
  if (track < officialCount) rememberVisit("songs", String(track));
};
audio.ontimeupdate = progress;
audio.onloadedmetadata = progress;
audio.onended = () =>
  changeTrack(repeat ? track : (track + 1) % tracks.length, true);
$("#play").onclick = () => (audio.paused ? play() : audio.pause());
$("#loop").onclick = (e) => {
  repeat = !repeat;
  e.target.textContent = repeat ? "单曲循环" : "顺序播放";
};
$("#seek").oninput = (e) => {
  if (audio.duration)
    audio.currentTime = (audio.duration * e.target.value) / 1000;
};
$("#vol").oninput = (e) => {
  audio.volume = e.target.value / 100;
  set("volume", audio.volume);
};
audio.volume = Number(get("volume", ".45"));
$("#vol").value = audio.volume * 100;
const carry = get("resume", "0") === "1";
changeTrack(track, false, carry ? Number(get("seconds", 0)) : 0);
if (carry && track < officialCount && get("wasPlaying", "0") === "1")
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        pref("resume") &&
        audio.paused &&
        !e.target.closest("#music,#dock,#drawer,.pocket,button,input")
      )
        play();
    },
    { once: true },
  );
addEventListener("pagehide", () => {
  set(
    "wasPlaying",
    pref("resume") && track < officialCount && !audio.paused && !audio.ended
      ? 1
      : 0,
  );
  set("seconds", track < officialCount ? audio.currentTime : 0);
});
const terms = [...noticeData.solarTerms2026];
terms.splice(6, 0, ["", "清明", "今天把声音放轻一点，把想念放稳一点。"]);
const dateKey = (d) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const dateText = (d) =>
  d.getFullYear() +
  " 年 " +
  pad(d.getMonth() + 1) +
  " 月 " +
  pad(d.getDate()) +
  " 日　周" +
  "日一二三四五六"[d.getDay()];
const timerMarkup = () =>
  ["旅行者一号", "旅行者二号", "Lyrain Lab 已落地", "契约之吻"]
    .map(
      (n, i) => `<div><span>${n}</span><time data-since="${i}"></time></div>`,
    )
    .join("");
$(".timeline").innerHTML = timerMarkup();
$("footer").insertAdjacentHTML(
  "afterbegin",
  `<div class="footclock">${timerMarkup()}</div><p>© Lyrain Lab　·　基于 ${ext("https://github.com/Yuimi-chaya/Yuimi-chaya.github.io", "Yuimi-chaya / Fuyukawa Kagari")} 二次设计</p>`,
);
let clockMinute, clockDate, clockZone;
function tick() {
  if (document.hidden) return;
  let d = new Date();
  $$("[data-clock]").forEach(
    (x) =>
      (x.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()]
        .map(pad)
        .join(":")),
  );
  const minute = Math.floor(d.getTime()/60000);
  if (minute !== clockMinute) {
    clockMinute=minute;
    clockDate=dateText(d);
    clockZone=Intl.DateTimeFormat().resolvedOptions().timeZone+"　·　本地时间";
  }
  $$("[data-date]").forEach((x) => {if(x.textContent!==clockDate)x.textContent=clockDate;});
  $$("[data-zone]").forEach((x) => {if(x.textContent!==clockZone)x.textContent=clockZone;});
  $$("[data-since]").forEach((x) => {
    let i = Number(x.dataset.since),
      s = Math.floor((d - new Date(epochs[i])) / 1000);
    const elapsed =
      Math.floor(s / 86400).toLocaleString() +
      " 天" +
      (i === 3
        ? ""
        : " " +
          pad(Math.floor(s / 3600) % 24) +
          ":" +
          pad(Math.floor(s / 60) % 60) +
          (i === 2 ? ":" + pad(s % 60) : ""));
    if (x.textContent !== elapsed) x.textContent = elapsed;
  });
}
function dayInfo(d) {
  let k = dateKey(d).slice(5),
    seed = d.getMonth() * 31 + d.getDate(),
    { festivals, histories, fallbackThemes, fallbackActions } = noticeData;
  let f = festivals.find((x) => x.date === k && x.title !== "清明"),
    term = terms[termIndex(d)],
    hist = histories.find((x) => x[0] === k),
    fallback = fallbackThemes[seed % fallbackThemes.length];
  return [
    f?.title || term?.[1] || (hist ? "历史上的今天" : fallback[1]),
    f?.lines[seed % f.lines.length] || term?.[2] || hist?.[2] || fallback[2],
    fallbackActions[seed % fallbackActions.length],
    !!(f || term || hist),
  ];
}
let viewed = new Date(),
  chosen = new Date();
function letter(d = new Date()) {
  let [title, note, tip] = dayInfo(d),
    today = dateKey(d) === dateKey(new Date());
  $("#mail").innerHTML =
    `<div class="letter"><div class="seal">${icon("flower")}</div><div class="meta">${today ? "今日公告" : "日历手记"}</div><small>${dateText(d)}</small><h2>${esc(title)}</h2><p>${esc(note)}</p><p>今日小事　·　${esc(tip)}</p><i>With love, Lyrain</i></div>${today ? `<label class="check"><input type="checkbox" ${get("muted", "") === dateKey(d) ? "checked" : ""} onchange="set('muted',this.checked?dateKey(new Date()):'')"> 今日不再弹出</label>` : '<button class="pill" onclick="panel(\'clock\')">返回时间表</button>'}`;
}
function calendar(step = 0) {
  let y = viewed.getFullYear(),
    m = viewed.getMonth();
  viewed = new Date(y, m + step, 1);
  m = viewed.getMonth();
  y = viewed.getFullYear();
  const blanks = (viewed.getDay() + 6) % 7;
  $("#month").innerHTML =
    `<div class="monthbar"><button aria-label="上个月" onclick="calendar(-1)">‹</button><button onclick="todayMonth()">${y} 年 ${m + 1} 月</button><button aria-label="下个月" onclick="calendar(1)">›</button></div><div class="cal">${[..."一二三四五六日"].map((x) => "<small>" + x + "</small>").join("")}${"<span></span>".repeat(blanks)}${Array.from(
      { length: new Date(y, m + 1, 0).getDate() },
      (_, i) => {
        let d = new Date(y, m, i + 1);
        return `<button class="${dayInfo(d)[3] ? "special " : ""}${dateKey(d) === dateKey(new Date()) ? "today" : ""}" onclick="panel('mail');letter(new Date(${y},${m},${i + 1}))">${i + 1}</button>`;
      },
    ).join("")}</div>`;
}
const wxNames = {
  0: "晴",
  1: "大致晴朗",
  2: "少云",
  3: "阴",
  45: "雾",
  48: "霜雾",
  51: "毛毛雨",
  53: "毛毛雨",
  55: "毛毛雨",
  56: "冻毛毛雨",
  57: "冻毛毛雨",
  61: "小雨",
  63: "中雨",
  65: "大雨",
  66: "冻雨",
  67: "冻雨",
  71: "小雪",
  73: "中雪",
  75: "大雪",
  77: "米雪",
  80: "阵雨",
  81: "阵雨",
  82: "强阵雨",
  85: "阵雪",
  86: "强阵雪",
  95: "雷雨",
  96: "雷雨夹冰雹",
  99: "雷雨夹冰雹",
};
const WX_KEY = "PDHBZ-Q6QAT-W7NXN-VIUTJ-PPEUV-C5F3P";
const wxEsc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
let wxSeq = 0;
function wxJsonp(url, timeout = 4500) {
  return new Promise((resolve, reject) => {
    const name = "wxIp_" + Date.now() + "_" + Math.random().toString(16).slice(2);
    const s = document.createElement("script");
    const timer = setTimeout(() => finish(new Error("timeout")), timeout);
    function finish(err, data) {
      clearTimeout(timer);
      delete window[name];
      s.remove();
      err ? reject(err) : resolve(data);
    }
    window[name] = (data) => finish(null, data);
    s.onerror = () => finish(new Error("network"));
    s.src = url + "&callback=" + name;
    document.head.appendChild(s);
  });
}
async function wxIpLocation() {
  try {
    const data = await wxJsonp(
      "https://apis.map.qq.com/ws/location/v1/ip?key=" + WX_KEY + "&output=jsonp",
    );
    const result = data?.result,
      loc = result?.location,
      ad = result?.ad_info || {};
    if (Number(data?.status) !== 0 || !loc) throw new Error("ip");
    const parts = [ad.province, ad.city, ad.district].filter(
      (v, i, a) => v && a.indexOf(v) === i,
    );
    return {
      city: ad.city || ad.province || ad.nation || "当前位置",
      place: parts.join(" ") || ad.nation || "当前位置",
      latitude: Number(loc.lat),
      longitude: Number(loc.lng),
    };
  } catch {}
  const res = await fetch("https://ipwho.is/?lang=zh-CN", {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error("ip");
  const data = await res.json();
  if (!data?.success) throw new Error("ip");
  const city = data.city || data.region || data.country || "当前位置";
  return {
    city,
    place:
      [data.region, data.city]
        .filter((v, i, a) => v && a.indexOf(v) === i)
        .join(" ") || city,
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
  };
}
async function wxForecast(lat, lon) {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.searchParams.set("latitude", lat);
  u.searchParams.set("longitude", lon);
  u.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
  );
  u.searchParams.set("daily", "temperature_2m_max,temperature_2m_min");
  u.searchParams.set("timezone", "auto");
  u.searchParams.set("forecast_days", "1");
  const res = await fetch(u, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("weather");
  return res.json();
}
function wxUpdateButtons(label) {
  $$(".weather").forEach((b) => (b.textContent = label));
}
function wxStatus(html) {
  const box = $("[data-wx]");
  if (box) box.innerHTML = html;
}
function wxRender(loc, data, source) {
  const cur = data?.current || {},
    day = data?.daily || {};
  const temp = Number(cur.temperature_2m);
  if (!Number.isFinite(temp)) throw new Error("weather");
  const text = wxNames[cur.weather_code] || "天气",
    t = Math.round(temp),
    feels = Number(cur.apparent_temperature),
    humid = Number(cur.relative_humidity_2m),
    wind = Number(cur.wind_speed_10m),
    hi = Math.round(Number((day.temperature_2m_max || [])[0])),
    lo = Math.round(Number((day.temperature_2m_min || [])[0]));
  const meta = [
    Number.isFinite(feels) ? "体感 " + Math.round(feels) + "°" : "",
    Number.isFinite(humid) ? "湿度 " + Math.round(humid) + "%" : "",
    Number.isFinite(wind) ? "风速 " + Math.round(wind) + " km/h" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const range =
    Number.isFinite(hi) && Number.isFinite(lo)
      ? "今日 " + lo + "° ~ " + hi + "°"
      : "";
  wxStatus(
    '<div class="wx-now"><strong>' +
      t +
      "°</strong><span>" +
      wxEsc(text) +
      "</span></div>" +
      '<p class="wx-place">' +
      wxEsc(loc.place) +
      "<small> · " +
      wxEsc(source) +
      "</small></p>" +
      (meta ? '<p class="wx-meta">' + wxEsc(meta) + "</p>" : "") +
      (range ? '<p class="wx-meta">' + wxEsc(range) + "</p>" : ""),
  );
  const label = loc.city + " · " + t + "°C " + text;
  wxUpdateButtons(label);
  document.body.dataset.sky=/雪/.test(text)?"snow":/雨|雷/.test(text)?"rain":/晴/.test(text)?"sun":"cloud";
  if (source)
    set("wx-cache", JSON.stringify({ label, at: Date.now(),sky:document.body.dataset.sky }));
}
async function myLocation(){
  try{const loc=JSON.parse(get("city","null"));if(loc?.city&&Number.isFinite(loc.latitude)&&Number.isFinite(loc.longitude))return loc;}catch{}
  return wxIpLocation();
}
async function weather() {
  const seq = ++wxSeq;
  info(
    "天气手记",
    '<div class="wx" data-wx><p class="wx-status">正在根据当前网络定位…</p></div>' +
      '<div class="wx-tools"><input id="wxCity" type="search" placeholder="搜索其他城市，如 成都" aria-label="城市名" autocomplete="off" onkeydown="if(event.key===\'Enter\'){event.preventDefault();searchWeather()}" /><button class="pill" type="button" onclick="searchWeather()">查询</button></div>' +
      '<p class="wx-note">查询后记住城市。天气来自 Open-Meteo。<button id="wx-reset">恢复自动定位</button></p>',
  );
  $("#wx-reset").onclick=()=>{set("city","");set("wx-cache","");void weather()};
  try {
    const loc = await myLocation();
    const data = await wxForecast(loc.latitude, loc.longitude);
    if (seq !== wxSeq) return;
    wxRender(loc,data,get("city","")?"所选城市":"IP 自动定位");
  } catch {
    if (seq !== wxSeq) return;
    wxStatus(
      '<p class="wx-status">没能定位到当前网络，可以在下面手动搜索城市，或稍后重试。</p>',
    );
  }
}
async function searchWeather() {
  const input = $("#wxCity");
  const q = (input?.value || "").trim();
  if (!q) {
    input?.focus();
    return;
  }
  const seq = ++wxSeq;
  wxStatus('<p class="wx-status">正在查找「' + wxEsc(q) + "」…</p>");
  try {
    const res = await fetch(
      "https://geocoding-api.open-meteo.com/v1/search?name=" +
        encodeURIComponent(q) +
        "&count=1&language=zh&format=json",
      { signal: AbortSignal.timeout(6000) },
    );
    if (!res.ok) throw new Error("geo");
    const hit = (await res.json())?.results?.[0];
    if (!hit) throw new Error("notfound");
    const data = await wxForecast(hit.latitude, hit.longitude);
    if (seq !== wxSeq) return;
    const place =
      [hit.admin1, hit.name, hit.country]
        .filter((v, i, a) => v && a.indexOf(v) === i)
        .join(" ") || hit.name;
    set("city",JSON.stringify({city:hit.name,place,latitude:hit.latitude,longitude:hit.longitude}));
    wxRender({ city: hit.name, place }, data, "手动查询");
  } catch (e) {
    if (seq !== wxSeq) return;
    wxStatus(
      '<p class="wx-status">' +
        (e?.message === "notfound"
          ? "没有找到这个城市，换个写法试试。"
          : "暂时查不到天气，稍后再试。") +
        "</p>",
    );
  }
}
let wxPrewarmed = false;
async function wxPrewarm() {
  if (wxPrewarmed) return;
  wxPrewarmed = true;
  try {
    const cached = JSON.parse(get("wx-cache", "") || "null");
    if (cached?.label && Date.now() - Number(cached.at || 0) < 30 * 60 * 1000) {
      if(cached.sky)document.body.dataset.sky=cached.sky;
      wxUpdateButtons(cached.label);
      return;
    }
  } catch {}
  try {
    const loc = await myLocation();
    const data = await wxForecast(loc.latitude, loc.longitude);
    wxRender(loc,data,get("city","")?"所选城市":"IP 自动定位");
  } catch {}
}

$(".tools").append($(".pocket"));
const prefs = [
  ["petals", "飞花雨", "1"],
  ["buddy", "看板娘 · 星铃", "1"],
  ["motion", "界面动效", "1"],
  ["resume", "进站续播", "0"],
  ["daily", "每日首次访问弹出公告", "0"],
];
function pref(k) {
  return get(k, prefs.find((x) => x[0] === k)[2]) === "1";
}
function apply() {
  body.classList.toggle("still", !pref("motion"));
  $("#rain").hidden = !pref("petals");
  $("#buddy").hidden = !pref("buddy");
  body.classList.toggle("companion", pref("buddy"));
}
function toggle(k) {
  set(k, pref(k) ? 0 : 1);
  apply();
  settings();
  sync();
  $("#context").hidden = true;
}
function settings() {
  $("#settings").innerHTML =
    `<button id="follow-system" class="option" aria-pressed="${!cycle && scheme === "system"}">明暗跟随系统<i></i></button>` +
    '<button id="sun-cycle" class="option" aria-pressed="' + cycle + '">随时间切换壁纸与明暗<i></i></button>' +
    prefs
      .map(
        ([k, t]) =>
          `<button class="option" aria-pressed="${pref(k)}" onclick="toggle('${k}')">${t}<i></i></button>`,
      )
      .join("") +
    '<div class="extra"><button class="pill" onclick="summon()">说句话</button><button class="pill" onclick="contextMenu(24,95)">快捷菜单</button></div><p>离开时正在播放，开启续播后轻触页面可继续试听。看板娘只在首页出现。</p>';
  $("#sun-cycle").onclick = () => { setCycle(!cycle); settings(); };
  $("#follow-system").onclick = () =>
    changeMode(
      cycle || scheme !== "system" ? "system" : systemNight.matches ? "night" : "day",
    );
}
function copyText(t) {
  navigator.clipboard
    ?.writeText(t)
    .then(() => toast("已复制"))
    .catch(() => info("手动复制", esc(t))) || info("手动复制", esc(t));
}
const commands = [
  ["回到顶部", () => scrollToY(0)],
  ["返回首页", () => $(".brand").click()],
  ["后退", () => history.back()],
  ["前进", () => history.forward()],
  ["刷新本页", () => location.reload()],
  ["复制链接", () => copyText(location.href)],
  ["复制标题", () => copyText($(".read h1")?.textContent || document.title)],
  ["音乐盒", () => panel("music")],
  ["飞花雨", () => toggle("petals")],
  ["进站续播", () => toggle("resume")],
];
function contextMenu(x, y) {
  dismiss();
  let c = $("#context");
  c.hidden = false;
  c.innerHTML = commands
    .map(
      ([n], i) =>
        `<button onclick="cmdClick(${i})">${n}${i >= 8 ? (pref(i === 8 ? "petals" : "resume") ? "　✓" : "　○") : ""}</button>`,
    )
    .join("");
  c.style.left =
    Math.max(7, Math.min(x, innerWidth - c.offsetWidth - 9)) + "px";
  c.style.top =
    Math.max(7, Math.min(y, innerHeight - c.offsetHeight - 9)) + "px";
}
document.addEventListener("contextmenu", (e) => {
  if (
    e.target.closest("a,input,textarea,pre,img,.prose,dialog") ||
    getSelection().toString()
  )
    return;
  e.preventDefault();
  contextMenu(e.clientX, e.clientY);
});
$("#rain").innerHTML = Array.from(
  { length: 17 },
  (_, i) =>
    `<i style="left:${(i * 41 + 3) % 99}%;--speed:${14 + (i % 8) * 1.5}s;--wait:-${i * 7.27}s;--size:${8 + (i % 6)}px"></i>`,
).join("");
$("#journal").insertAdjacentHTML(
  "beforebegin",
  `<section class="signal"><div class="tagfield">${rainTags.map((x, i) => `<span style="left:${(i * 23) % 96}%;--speed:${10 + (i % 8)}s;--wait:-${i * 3.71}s">${esc(x)}</span>`).join("")}</div><div class="signal-inner"><div><div class="kicker">${icon("flower")} Letters from today</div><h2>哇，你终于回来了～</h2><p>喜欢的故事、偶然的灵感，还有今天想分享的小事。</p></div><div class="nowblock glass"><span data-date></span><button data-clock onclick="panel('clock')"></button><button class="weather" onclick="weather()">查询本地天气 · 自动定位</button></div></div></section>`,
);
const ch = $("#chapters"),
  rail = $(".chapters"),
  stage = $(".hero-stage");
ch.insertAdjacentHTML("afterbegin", '<div class="railwrap"></div>');
$(".railwrap").append(ch.querySelector(".cap"), rail);
$(".railwrap .cap .meta").innerHTML =
  '<button aria-label="上一章" onclick="slide(-1)">←</button><span id="railnum">01 / 04</span><button aria-label="下一章" onclick="slide(1)">→</button>';
const wide = () => !mobile.matches && !quiet() && innerHeight >= 645;
function showCard(open) {
  if (mobile.matches) return;
  if (wide())
    scrollToY(open ? stage.offsetHeight - $(".hero").offsetHeight : 0);
  else profile(open);
}
function slide(d) {
  loadRail();
  let end = rail.scrollWidth - rail.clientWidth;
  let pos = clamp(Math.round((rail.scrollLeft / Math.max(1, end)) * 3 + d) / 3);
  if (wide())
    scrollToY(
      ch.offsetTop + pos * (ch.offsetHeight - $(".railwrap").offsetHeight),
    );
  else
    rail.scrollTo({ left: pos * end, behavior: quiet() ? "auto" : "smooth" });
}
function countRail() {
  let x = Math.round(
    clamp(rail.scrollLeft / Math.max(1, rail.scrollWidth - rail.clientWidth)) *
      3,
  );
  $("#railnum").textContent = pad(x + 1) + " / 04";
  $$(".leaf").forEach((el, i) => el.classList.toggle("focus", x === i));
}
function loadRail() {
  $$(".leaf img[data-near]", rail).forEach(revealImage);
}
rail.addEventListener("touchstart", loadRail, { passive: true, once: true });
rail.onscroll = countRail;
$$('a[href="#chapters"]').forEach(
  (a) =>
    (a.onclick = (e) => {
      e.preventDefault();
      loadRail();
      scrollToY(ch.offsetTop);
    }),
);
$("#top").onclick = () => scrollToY(0);
let lastY = 0;
let pending = false;
function sync() {
  pending = false;
  let y = scrollY,
    frac = clamp(
      y / Math.max(1, document.documentElement.scrollHeight - innerHeight),
    );
  body.style.setProperty("--prog", 100 * frac + "%");
  header.classList.toggle("scrolled", y > 45);
  if (Math.abs(y - lastY) > 1 || y < 90) body.classList.toggle("travel", y > 90 && y > lastY && !active);
  lastY = y;
  body.classList.toggle("lower", y > innerHeight * 0.66);
  $("#top").hidden = y < 640;
  if (!home.hidden) {
    if (wide()) {
      let t = clamp(
        y / Math.max(1, stage.offsetHeight - $(".hero").offsetHeight),
      );
      if (shown !== t > 0.37) profile(t > 0.37);
      $(".hero-copy").style.opacity = 1 - clamp(t / 0.4);
      $(".profile").style.setProperty("--reveal", clamp((t - 0.37) / 0.45));
      let dist = ch.offsetHeight - $(".railwrap").offsetHeight;
      let ratio = clamp((y - ch.offsetTop) / Math.max(1, dist));
      rail.scrollLeft = ratio * (rail.scrollWidth - rail.clientWidth);
    } else {
      $(".hero-copy").style.opacity = 1;
      $(".profile").style.setProperty("--reveal", 1);
      if (mobile.matches) profile(false);
    }
  }
  if (body.classList.contains("reading")) {
    let j =
      $$(".prose h2,.prose h3").filter(
        (h) => h.getBoundingClientRect().top < 145,
      ).length - 1;
    $$("#outline a").forEach((b, i) =>
      b.classList.toggle("active", i === Math.max(0, j)),
    );
  }
}
function update() {
  if (!pending) {
    pending = true;
    requestAnimationFrame(sync);
  }
}
addEventListener("scroll", update, { passive: true });
addEventListener("resize", update);
reduced.addEventListener("change", update);
const phrases = [
  "嗨，想我了吗？ ♪",
  "pin --dev-notes --anime-diary",
  "npm run scrapbook",
  "做自己想做，想自己所想。",
];
let phrase = 0,
  pos = 0,
  erasing = false;
$(".terminal").innerHTML = "<span>❯</span><b></b>";
function type() {
  let line = phrases[phrase],
    wait = erasing ? 38 : 86;
  if (quiet()) {
    if ($(".terminal b").textContent !== phrases[0]) $(".terminal b").textContent = phrases[0];
    wait = 800;
  } else if (!home.hidden && !shown && !document.hidden) {
    pos += erasing ? -1 : 1;
    $(".terminal b").textContent = line.slice(0, pos);
    if (pos === line.length) {
      erasing = true;
      wait = 2900;
    } else if (pos === 0) {
      erasing = false;
      phrase = (phrase + 1) % phrases.length;
      wait = 450;
    }
  } else wait = 500;
  setTimeout(type, wait);
}
$(".profile .avatar").outerHTML =
  `<button class="poke" aria-label="打个招呼">${$(".profile .avatar").outerHTML}</button>`;
$(".poke").onclick = () => {
  toast(
    [
      "很高兴，在这里遇见你。",
      "今天也要记得休息哦。",
      "把喜欢的事写进今天吧 ♪",
    ][lineNo++ % 3],
  );
  if (!quiet())
    $(".poke").animate(
      [{ scale: 1 }, { scale: 0.91 }, { scale: 1.08 }, { scale: 1 }],
      { duration: 560 },
    );
};
const openImg = (e) => {
  if (e.target.matches(".prose img")) {
    info(
      "插图预览",
      '<img style="width:100%;max-height:74vh;object-fit:contain" src="' +
        e.target.src +
        '">',
    );
  }
};
document.addEventListener("click", openImg);
document.addEventListener("click", (e) => {
  if (quiet() || !e.target.closest("button,a,summary")) return;
  let sp = document.createElement("i");
  sp.className = "hit";
  sp.style.left = e.clientX + "px";
  sp.style.top = e.clientY + "px";
  sp.innerHTML = icon("shine");
  body.appendChild(sp);
  setTimeout(() => sp.remove(), 650);
});
apply();
tick();
setInterval(tick, 1000);
document.addEventListener("visibilitychange", tick);
route();
type();
function checkDaily() {
  if (
    pref("daily") &&
    get("muted", "") !== dateKey(new Date()) &&
    get("last", "") !== dateKey(new Date()) &&
    !home.hidden
  ) {
    set("last", dateKey(new Date()));
    panel("mail");
  }
}

$(".identity-terminal-bar").insertAdjacentHTML(
  "beforeend",
  '<div class="shortcuts">' +
    tools
      .slice(0, 3)
      .map(
        ([k, n]) =>
          `<button title="${n}" aria-label="${n}" onclick="panel('${k}')">${sym(k)}</button>`,
      )
      .join("") +
    "</div>",
);
$(".profile .idrow").insertAdjacentHTML(
  "afterbegin",
  `<button title="拨动水晶花" class="crystal" aria-label="拨动水晶花">${icon("flower")}</button>`,
);
const crystal = $(".crystal");
let org = 0,
  rot = 0;
crystal.onpointerdown = (e) => {
  crystal.setPointerCapture(e.pointerId);
  org = e.clientX;
  rot = 0;
  crystal.style.transition = "none";
};
crystal.onpointermove = (e) => {
  if (crystal.hasPointerCapture(e.pointerId) && !quiet()) {
    rot = Math.max(-80, Math.min(80, (e.clientX - org) * 2));
    crystal.style.rotate = rot + "deg";
  }
};
crystal.onlostpointercapture = () => {
  crystal.style.transition = "rotate .8s cubic-bezier(.2,1.9,.5,1)";
  crystal.style.rotate = "0deg";
};
crystal.onclick = () => {
  if (!quiet() && Math.abs(rot) < 4)
    crystal.animate(
      [
        { rotate: "0deg" },
        { rotate: "32deg" },
        { rotate: "-24deg" },
        { rotate: "0deg" },
      ],
      { duration: 640 },
    );
};
const ribbon = document.createElement("div");
ribbon.className = "ribbon";
ribbon.innerHTML = icon("flower");
$("#utilities").appendChild(ribbon);
$(".site-header .brand").onclick = () => {
  if (!home.hidden) scrollToY(0);
};
$(".nav-links a").onclick = () => {
  if (!home.hidden) scrollToY(0);
};
$(".signal .nowblock").insertAdjacentHTML(
  "afterbegin",
  '<div class="signalcap">' + sym("clock") + "　时间表</div>",
);
$(".signalcap").onclick = () => panel("clock");
$(".signalcap").setAttribute("role", "button");
$(".signalcap").tabIndex = 0;
$(".signalcap").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    panel("clock");
  }
};
$(".terminal").title = "Lyrain Lab";
$(".pocket").title = "公告 · 音乐 · 时间表";
const touched = () => window.innerWidth < 760;
document.addEventListener("keydown", (e) => {
  if (e.target.closest("#drawer") && e.key === "Escape") dismiss();
});
$("#clock").addEventListener("click", (e) => {
  if (e.target.matches(".cal button")) $("#drawer").scrollTop = 0;
});
const observed = new IntersectionObserver(
  (items) => {
    for (let x of items) {
      if (x.isIntersecting && !x.target.dataset.arrived && !quiet()) {
        x.target.dataset.arrived = 1;
        x.target.animate(
          [
            { opacity: 0.35, translate: "0 14px" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 550, easing: "ease-out" },
        );
      }
    }
  },
  { threshold: 0.15 },
);
$$(".note,.signal-inner .nowblock,.railwrap .cap,.footclock").forEach((x) =>
  observed.observe(x),
);

const dock3 = $("#dock");
dock3.innerHTML = `<div id="grip"><span>⠿</span><strong>花庭电台</strong><em>ELYSIA</em><button id="fold" title="收起浮窗" aria-label="收起浮窗">−</button></div>
<div class="miniplayer"><button id="miniDisc" title="打开音乐盒" onclick="panel('music')">${icon("flower")}</button><button class="infoMini" onclick="panel('music')"><strong id="miniTrack"></strong><small id="miniArtist"></small></button><button id="miniPlay" onclick="togglePlay()"></button><button class="skip" aria-label="下一首" onclick="stepSong(1)">${sym("next")}</button></div>
<div class="tinyrow">${tools.map(([k, n]) => `<button data-panel="${k}" onclick="panel('${k}')" title="${n}">${sym(k)}<small>${n}</small></button>`).join("")}</div><button id="quick-play" onclick="togglePlay()" aria-label="播放"></button><button id="unfold" title="展开工具浮窗" aria-label="展开工具浮窗">${sym("music")}<span>花庭电台</span>${icon("down")}</button>`;
$("#drawer header .meta").innerHTML = icon("flower") + "　花庭手帐　/　LYRAIN";
const pocket3 = $(".pocket");
pocket3.title = "花庭电台与工具";
pocket3.setAttribute("aria-label", "展开工具浮窗");
pocket3.removeAttribute("onclick");
const grip = $("#grip"),
  sprite = $("#buddy");
const smallUI = matchMedia("(max-width:760px),(max-aspect-ratio:4/5)");
function clampBox(node, x, y) {
  return dynamics.clampWaifuPosition(
    x,
    y,
    node.offsetWidth,
    node.offsetHeight,
    innerWidth,
    innerHeight,
  );
}
function put(node, x, y) {
  if (node.hidden || !node.offsetWidth) return;
  let p = clampBox(node, x, y);
  node.style.left = p.left + "px";
  node.style.top = p.top + "px";
  node.style.right = "auto";
  node.style.bottom = "auto";
  node.classList.add("moved");
}
function resetBox(node) {
  node.classList.remove("moved");
  node.style.left = node.style.top = node.style.right = node.style.bottom = "";
}
function fitBox(node) {
  if (node.classList.contains("moved") && node.offsetWidth) {
    let r = node.getBoundingClientRect();
    put(node, r.left, r.top);
  }
}
function dragBox(node, handle, key, done) {
  let grab;
  handle.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary || e.target.closest("#fold")) return;
    let r = node.getBoundingClientRect();
    grab = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: r.left,
      top: r.top,
    };
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    let x = e.clientX - grab.x,
      y = e.clientY - grab.y;
    if (!grab.drag && Math.hypot(x, y) < 8) return;
    grab.drag = true;
    node.classList.add("moving");
    put(node, grab.left + x, grab.top + y);
  };
  handle.onpointerup = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    let moved = grab.drag;
    grab = null;
    node.classList.remove("moving");
    if (moved) {
      let r = node.getBoundingClientRect();
      set(
        key + "-" + Number(smallUI.matches),
        JSON.stringify([r.left / innerWidth, r.top / innerHeight]),
      );
    } else if (done) done(e);
  };
  handle.onlostpointercapture = handle.onpointercancel = () => {
    grab = null;
    node.classList.remove("moving");
  };
}
function locate(node, key) {
  resetBox(node);
  try {
    let p = JSON.parse(get(key + "-" + Number(smallUI.matches), "null"));
    if (p?.length === 2) put(node, p[0] * innerWidth, p[1] * innerHeight);
  } catch {}
}
function fold(flag,remember=true) {
  pocket3.setAttribute("aria-expanded", String(!flag));
  pocket3.setAttribute("aria-label", flag ? "展开工具浮窗" : "收起工具浮窗");
  pocket3.setAttribute("aria-controls", "dock");
  dock3.classList.toggle("folded", !!flag);
  if (remember) set("folded-" + Number(smallUI.matches), flag ? "1" : "0");
  requestAnimationFrame(() => fitBox(dock3));
}
$("#fold").onclick = () => fold(true);
$("#unfold").onclick = () => fold(false);
pocket3.onclick = () => {
  dismiss();
  fold(!dock3.classList.contains("folded"));
};
function resetTools() {
  for (let k of ["float", "sprite"]) {
    set(k + "-0", "null");
    set(k + "-1", "null");
  }
  resetBox(sprite);
  resetBox(dock3);
  fold(smallUI.matches);
  dismiss();
  toast("浮窗与星铃已归位");
}
function arrange() {
  let s = Number(smallUI.matches);
  if (s && $("#garden")) fold(true,false);
  else fold(get("folded-" + s, s ? "1" : "0") === "1");
  locate(dock3, "float");
  locate(sprite, "sprite");
}
dragBox(dock3, grip, "float");
grip.ondblclick = resetTools;
smallUI.addEventListener("change", arrange);
addEventListener("resize", () => {
  fitBox(dock3);
  fitBox(sprite);
});
addEventListener("hashchange", () => {
  if (!home.hidden) requestAnimationFrame(() => fitBox(sprite));
});
const prevSettings = settings;
settings = function () {
  prevSettings();
  $("#settings").insertAdjacentHTML(
    "beforeend",
    `<div class="options3"><button onclick="resetTools()">浮窗和星铃归位</button><button onclick="info('星铃 · 互动说明','在首页移动指针，星铃会看向光标。轻触可说话、眨眼，按住拖到喜欢的位置。<br><br>这是原创互动精灵，尚未载入爱莉希雅 Live2D 模型。')">互动说明</button></div>`,
  );
};
$("#settings").hidden || settings();

function tuckPlayer(){
  if (smallUI.matches && $("#garden") && !dock3.classList.contains("folded")) fold(true,false);
}
document.addEventListener("astro:page-load",tuckPlayer);
document.addEventListener("focusin",e=>{if(e.target.closest("#garden input"))tuckPlayer()});
function watchFloat() {
  if (
    dock3.classList.toggle(
      "compact",
      !home.hidden ? scrollY > innerHeight * 0.85 : true,
    )
  )
    fitBox(dock3);
}
window.addEventListener("scroll", watchFloat, { passive: true });
window.addEventListener("hashchange", watchFloat);
arrange();
watchFloat();
updateMini();
const phoneOpen = () => smallUI.matches && !dock3.classList.contains("folded");
document.addEventListener("pointerdown", (e) => {
  if (phoneOpen() && !e.target.closest("#dock,#drawer,.pocket")) fold(true);
});
$("#music .album").insertAdjacentHTML(
  "afterend",
  '<div class="previewNote">原声为在线试听，完整曲目可在 Apple Music 打开。</div>',
);
$("#music .disc i").style.backgroundImage =
  "radial-gradient(circle,#fff9 0 7%,transparent 8%),url(" + art(0) + ")";
$("#music .disc i").style.backgroundSize = "cover";
$("#music .disc i").style.backgroundPosition = "85% center";
$("#music .disc i").style.width = $("#music .disc i").style.height = "61%";
const nowPlaying = $("#miniPlay");
function adjustFold() {
  if (smallUI.matches && active) fold(true);
}
new MutationObserver(adjustFold).observe($("#drawer"), {
  attributes: true,
  attributeFilter: ["hidden"],
});

const pet = $("#sprite");
pet.innerHTML = `<svg viewBox="0 0 180 200" aria-hidden="true" id="spriteArt" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="petalG" x1="0" x2=".25" y1="0" y2="1"><stop stop-color="#fffafc"/><stop offset=".57" stop-color="#fff4f8"/><stop offset="1" stop-color="#f3cfe5"/></linearGradient>
 <linearGradient id="iceG" x1=".3" y1="0" x2=".74" y2="1"><stop stop-color="#effbff"/><stop offset=".56" stop-color="#c1e9ff"/><stop offset="1" stop-color="#ce92dc"/></linearGradient>
 <linearGradient id="gemG" x2=".46" y2="1"><stop stop-color="#ffcedb"/><stop offset=".55" stop-color="#e880b4"/><stop offset="1" stop-color="#9570c5"/></linearGradient>
 <linearGradient id="eyeG" x2="0" y2="1"><stop stop-color="#492c58"/><stop offset=".59" stop-color="#794578"/><stop offset="1" stop-color="#eb8cb9"/></linearGradient>
 <g id="fin" stroke="#a67fbc" stroke-width="1.6"><path d="M52 137Q33 109 6 101Q9 129 26 138Q12 138 13 135Q24 156 48 151" fill="url(#iceG)"/><path d="M11 109L40 138L24 130M30 145L44 145" stroke="#fff"/></g>
 <g id="ear" stroke="#a4749e" stroke-width="2.2"><path d="M64 71C42 61 20 18 38 9Q61 1 73 62Z" fill="url(#petalG)"/><path d="M61 58Q32 22 43 19Q53 15 64 54Z" fill="url(#gemG)" stroke="none"/></g>
 <g id="eye3" stroke="none"><ellipse rx="9.4" ry="13.6" fill="url(#eyeG)"/><path d="M-10 -7Q-7 -17 7 -12M-8 -10L-13 -13" stroke="#58385e" stroke-width="3.1"/><ellipse cx="-3" cy="-6" rx="3.5" ry="4.1" fill="white"/><circle cx="4" cy="3" r="1.8" fill="white"/><path d="M-4 8Q0 12 5 6" stroke="#ffd5ea" stroke-width="1.6"/></g>
 <g id="flower3" stroke="#aa6598" stroke-width="1.4"><path d="M0 0Q-18 -8 -7 -16Q-4 -28 4 -14Q15 -16 12 -7Q24 -1 10 5Q9 19 -2 11Q-12 17 -12 5Q-25 0 -12 -6Z" fill="url(#gemG)"/><path d="M0 -12L3 -3L10 0L3 3L0 11L-3 3L-10 0L-3 -3Z" fill="#fff1b5" stroke="white"/></g>
</defs>
<ellipse cx="90" cy="188" rx="39" ry="5.5" fill="#9c5b9e" opacity=".18" stroke="none"/>
<g id="floater" stroke="#9f769b" stroke-width="2">
<g id="finL"><use href="#fin"/></g><g id="finR"><use href="#fin" transform="translate(180 0) scale(-1 1)"/></g>
<path d="M66 129Q50 142 33 172L50 169L51 181L74 152M114 129Q130 142 147 172L130 169L129 181L106 152" fill="url(#gemG)"/>
<ellipse cx="72" cy="169" rx="12" ry="12.5" fill="url(#petalG)"/><ellipse cx="108" cy="169" rx="12" ry="12.5" fill="url(#petalG)"/>
<path d="M57 117Q90 102 123 117Q144 171 90 172Q36 171 57 117Z" fill="url(#petalG)"/>
<path d="M52 121Q30 153 50 156Q63 155 69 128M128 121Q150 153 130 156Q117 155 111 128" fill="url(#petalG)"/>
<path d="M90 134L64 120Q47 142 65 150L90 140L115 150Q133 142 116 120Z" fill="url(#gemG)"/>
<path d="M90 124L101 138L90 154L79 138Z" fill="url(#iceG)" stroke="white"/><path d="M90 132V148M85 138H95" stroke="#fff"/>
<g id="head3">
<ellipse cx="90" cy="36" rx="68" ry="11" fill="none" stroke="#fff3c4" stroke-width="3.5" transform="rotate(-8 90 36)"/>
<ellipse cx="90" cy="36" rx="69" ry="12" fill="none" stroke="#d79b78" stroke-width=".8" transform="rotate(-8 90 36)"/>
<use href="#ear"/><use href="#ear" transform="translate(180 0) scale(-1 1)"/>
<path d="M90 42C131 42 148 65 148 91Q154 132 90 132Q26 132 32 91C32 64 50 42 90 42Z" fill="url(#petalG)" stroke-width="2.1"/>
<path d="M43 69Q55 49 85 50" stroke="#fff" stroke-width="5"/>
<path d="M90 48L99 60L90 71L81 60Z" fill="url(#iceG)" stroke="#b484ba"/><path d="M90 51V66L94 60Z" fill="white" stroke="none"/>
<use href="#flower3" transform="translate(138 65) rotate(20) scale(.88)"/>
<path d="M149 69Q162 76 154 90L149 83L144 85" fill="url(#gemG)"/>
<g id="face3"><g id="pink" fill="#fc9bb7" stroke="none" opacity=".66"><ellipse cx="52" cy="105" rx="10" ry="5"/><ellipse cx="128" cy="105" rx="10" ry="5"/></g>
<g id="gaze"><g id="eyeL"><use href="#eye3"/></g><g id="eyeR"><use href="#eye3"/></g></g>
<g stroke="#704467" stroke-width="2.8" fill="none"><path id="winkL" d="M52 96Q61 87 70 94"/><path id="winkR" d="M110 94Q119 87 128 96"/></g>
<path id="smile3" stroke="#824764" d="M83 107Q90 114 97 107" fill="#ffafbf"/>
</g></g></g></svg>`;
const pose = { headX: 0, headY: 0, eyeX: 0, eyeY: 0, hover: 0 },
  pupils = $("#gaze"),
  head3 = $("#head3"),
  hovering = { x: 0 };
let aim = null,
  petHot = false,
  blink = -1e5,
  tapAt = -1e5,
  idleAt = -1e5,
  side = 0,
  curious = false,
  nextBlink = 0,
  nextIdle = 0,
  lastNow = 0,
  lastPet = 0;
function schedule(now) {
  nextBlink = now + 3200 + Math.random() * 2600;
  nextIdle = now + 9000 + Math.random() * 9000;
}
schedule(performance.now());
const say = (text) => {
  let balloon = $(".bubble");
  if (sprite.hidden || home.hidden) return;
  balloon.textContent = text;
  balloon.hidden = false;
  clearTimeout(bubbleTimer);
  let r = sprite.getBoundingClientRect();
  balloon.style.top = r.top < 95 ? "100%" : "auto";
  balloon.style.bottom = r.top < 95 ? "auto" : "96%";
  balloon.style.left = "0px";
  let w = balloon.getBoundingClientRect().width;
  balloon.style.left =
    Math.max(8, Math.min(innerWidth - 8 - w, r.left + r.width / 2 - w / 2)) -
    r.left +
    "px";
  bubbleTimer = setTimeout(() => (balloon.hidden = true), 3600);
};
function talk() {
  let now = performance.now();
  if (now - lastPet < 360 && lastPet > 0) return;
  lastPet = now;
  tapAt = now;
  side = 1 - side;
  schedule(now);
  let sayings = [
    "嗨，我是星铃，今天也陪你翻一页。",
    "给你一朵不会凋谢的小花。",
    "按住我就能带我去别的角落啦。",
    "去听听《ForEly》吧，像封写给她的信。",
    "要不要和我一起数星星？",
    "下一页，会写下什么故事呢？",
  ];
  say(
    !audio.paused && lineNo % 2 === 1
      ? "正在听《" + tracks[track].title + "》♪"
      : sayings[lineNo % sayings.length],
  );
  lineNo++;
}
dragBox(sprite, pet, "sprite", talk);
pet.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    talk();
  }
};
pet.onpointerenter = (e) => {
  petHot = e.pointerType !== "touch";
};
pet.onpointerleave = () => (petHot = false);
sprite.addEventListener("pointerdown", () => ($(".bubble").hidden = true));
addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "touch" && !home.hidden && !sprite.hidden)
      aim = { clientX: e.clientX, clientY: e.clientY };
  },
  { passive: true },
);
addEventListener("blur", () => {
  aim = null;
  petHot = false;
});
document.addEventListener("mouseout", (e) => {
  if (!e.relatedTarget) aim = null;
});
document.addEventListener("visibilitychange", () => {
  aim = null;
  if (!document.hidden && pref("buddy")) say("欢迎回来，书签还夹在这里。");
});
addEventListener("copy", () => say("收好这页灵感，记得留下出处。"));
const eyeL = $("#eyeL"),
  eyeR = $("#eyeR"),
  winkL = $("#winkL"),
  winkR = $("#winkR"),
  face3 = $("#face3"),
  mouth3 = $("#smile3"),
  pink = $("#pink"),
  fl = $("#floater"),
  wings = [$("#finL"), $("#finR")];
function puppet(now) {
  if (
    home.hidden ||
    sprite.hidden ||
    document.hidden ||
    body.classList.contains("lower")
  ) {
    setTimeout(() => requestAnimationFrame(puppet), 420);
    return;
  }
  requestAnimationFrame(puppet);
  if (now - lastNow < 29) return;
  const dt = Math.min(100, now - lastNow);
  lastNow = now;
  const fixed = quiet(),
    drag = sprite.classList.contains("moving"),
    r = pet.getBoundingClientRect();
  let g = dynamics.live2dGazeTarget(drag || fixed ? null : aim, {
    getBoundingClientRect: () => ({
      left: r.left + 0.14 * r.width,
      top: r.top + 0.26 * r.height,
      width: r.width,
      height: r.height,
    }),
  });
  for (const [key, axis, ms] of [
    ["headX", "x", 180],
    ["headY", "y", 210],
    ["eyeX", "x", 72],
    ["eyeY", "y", 92],
  ])
    pose[key] += (g[axis] - pose[key]) * (1 - Math.exp(-dt / ms));
  pose.hover +=
    ((petHot && !drag ? 1 : 0) - pose.hover) * (1 - Math.exp(-dt / 180));
  if (!fixed && now > nextBlink && now - tapAt > 1500) {
    blink = now;
    nextBlink = now + 3200 + Math.random() * 2600;
  }
  if (!fixed && now > nextIdle && !petHot && !drag) {
    idleAt = now;
    curious = Math.random() > 0.65;
    nextIdle = now + 9000 + Math.random() * 9000;
  }
  let env = dynamics.envelope,
    beat = fixed ? 0 : env(now - tapAt, 180, 450, 520),
    idle = fixed ? 0 : env(now - idleAt, 220, 380, 530),
    joy = Math.max(beat, curious ? 0 : idle, pose.hover * 0.5),
    open = fixed ? 0 : env(now - tapAt - 180, 150, 160, 330);
  const height = fixed ? 0 : Math.sin(now / 640) * 3.1 - 5 * beat;
  fl.setAttribute("transform", `translate(0 ${height})`);
  let tilt = fixed
    ? 0
    : pose.headX * 6 + idle * (curious ? 9 : -4) + beat * (side ? 8 : -8);
  head3.setAttribute(
    "transform",
    `translate(${pose.headX * 3} ${-pose.headY * 3}) rotate(${tilt} 90 110)`,
  );
  face3.setAttribute(
    "transform",
    `translate(${pose.headX * 4} ${-pose.headY * 3})`,
  );
  pupils.setAttribute(
    "transform",
    `translate(${pose.eyeX * 4.3} ${-pose.eyeY * 4.5})`,
  );
  for (let i = 0; i < 2; i++) {
    let closed = fixed
      ? 0
      : Math.max(
          env(now - blink, 70, 35, 130),
          i === side ? env(now - tapAt - 60, 100, 260, 260) : 0,
        );
    (i ? eyeR : eyeL).setAttribute(
      "transform",
      `translate(${i ? 118 : 62} 93) scale(1 ${1 - closed})`,
    );
    (i ? winkR : winkL).setAttribute("opacity", closed > 0.72 ? 1 : 0);
    wings[i].setAttribute(
      "transform",
      `rotate(${fixed ? 0 : (i ? -1 : 1) * (Math.sin(now / 320) * 6 + beat * 17)} ${i ? 126 : 54} 142)`,
    );
  }
  mouth3.setAttribute(
    "d",
    `M${83 - joy * 2} 107 Q90 ${115 + joy * 4 + open * 7} ${97 + joy * 2} 107 Q90 ${115 + joy * 4 - open * 10} ${83 - joy * 2} 107`,
  );
  pink.setAttribute("opacity", 0.47 + joy * 0.49);
}
requestAnimationFrame(puppet);

function summon() {
  if (!pref("buddy")) toggle("buddy");
  dismiss();
  if (home.hidden) {
    $(".brand").click();
    setTimeout(talk, 600);
  } else {
    scrollToY(0);
    talk();
  }
}
function stepSong(n) {
  changeTrack(track + n, true);
}
function togglePlay() {
  audio.paused ? play() : audio.pause();
}
function todayMonth() {
  viewed = new Date();
  calendar();
}
function cmdClick(i) {
  $("#context").hidden = true;
  commands[i][1]();
}
Object.assign(window, {
  showCard,
  sourceInfo,
  info,
  panel,
  dismiss,
  changeTrack,
  weather,
  searchWeather,
  calendar,
  letter,
  toggle,
  contextMenu,
  slide,
  resetTools,
  stepSong,
  togglePlay,
  todayMonth,
  cmdClick,
  summon,
  set,
  dateKey,
  scrollToY,
  fontsize,
});
document.addEventListener("astro:after-swap", () => {
  body = document.body;
  inside = $("#inside");
  route();
  apply();
  refreshSky();
  select(index);
  setplay();
  watchFloat();
  if (!home.hidden) requestAnimationFrame(() => fitBox(sprite));
});
document.addEventListener("astro:page-load", update);

// Internal-link failsafe: Astro's ClientRouter intercepts same-origin links and
// swaps pages via fetch. When that request fails or hangs (flaky mobile
// networks, in-app webviews), the tap would otherwise look dead, so show an
// immediate progress cue and fall back to a regular full-page load.
let navFailsafeTimer = 0,
  navFailsafeHref = "";
function clearNavFailsafe() {
  clearTimeout(navFailsafeTimer);
  navFailsafeTimer = 0;
  navFailsafeHref = "";
  document.body.classList.remove("navigating");
}
document.addEventListener("click", (e) => {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return;
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (!a || a.hasAttribute("download") || a.hasAttribute("data-astro-reload"))
    return;
  if (a.target && a.target !== "_self") return;
  let url;
  try {
    url = new URL(a.getAttribute("href"), location.href);
  } catch {
    return;
  }
  if (
    url.origin !== location.origin ||
    url.protocol !== "http:" && url.protocol !== "https:"
  )
    return;
  if (
    url.pathname === location.pathname &&
    url.search === location.search
  )
    return;
  clearTimeout(navFailsafeTimer);
  navFailsafeHref = url.href;
  document.body.classList.add("navigating");
  navFailsafeTimer = setTimeout(() => {
    const href = navFailsafeHref;
    clearNavFailsafe();
    if (href) location.assign(href);
  }, 3500);
});
document.addEventListener("astro:after-swap", clearNavFailsafe);
document.addEventListener("astro:page-load", clearNavFailsafe);
addEventListener("pageshow", clearNavFailsafe);
// A cold visit should not trigger third-party location and weather requests.
if ("IntersectionObserver" in window) {
  const weatherVisible = new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    void wxPrewarm();
  });
  $$(".weather").forEach((button) => weatherVisible.observe(button));
}

function wallToday(){return Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/86400000)%data.length}
function refreshSky() {
  const current = phase();
  body.dataset.phase = cycle ? current.name : "manual";
  if (cycle && index !== current.index) select(current.index);
  if(!cycle&&get("dailyWall","0")==="1"&&index!==wallToday())select(wallToday());
  const today = new Date();
  body.classList.toggle("anniversary", today.getMonth() === 10 && today.getDate() === 11);
}
function setCycle(on) {
  if (on === cycle) return;
  if (on){set("wall", index);set("dailyWall",0);}
  cycle = on;
  set("cycle", on ? 1 : 0);
  if (!on && get("wall", "") !== "") {
    const saved = Number(get("wall", 0));
    if (Number.isInteger(saved) && data[saved]) select(saved);
  }
  refreshSky();
  applyMode();
}
function onReturn() {
  if (document.hidden) return;
  visitDay();
  refreshSky();
}
onReturn();
setInterval(onReturn, 60000);
document.addEventListener("visibilitychange", onReturn);

const finder = $("#finder");
let launchFinder;
async function openFinder(tab = 0) {
  if ($("dialog[open]") && !finder.open) return;
  dismiss();
  const button = $(".seek-lab");
  if (button.hasAttribute("aria-busy")) return;
  button.setAttribute("aria-busy", "true");
  try {
    if (!launchFinder) {
      const { mountFinder } = await import("./finder.js");
      launchFinder = mountFinder(finder, {
        "播放 / 暂停音乐": togglePlay,
        "下一首": () => stepSong(1),
        "切换明暗模式": () => $(".mode").click(),
        "随时间切换壁纸与明暗": () => {
          setCycle(!cycle);
          toast(cycle ? "昼夜已开启" : "已恢复手动模式");
        },
        "今日公告": () => panel("mail"),
        "音乐盒": () => panel("music"),
        "时间表与天气": () => panel("clock"),
        "界面设置": () => panel("settings"),
      }, tracks.slice(0, officialCount));
    }
    launchFinder(tab);
  } catch {
    toast("搜索加载失败，请刷新后重试");
  } finally { button.removeAttribute("aria-busy"); }
}
$(".seek-lab").onclick = () => openFinder();
const showDashboard=()=>import("./dashboard.js").then(({mount})=>mount({
 get,set,weather,openFinder,select,setCycle,index:()=>index,quiet,wallToday
}));
if(!home.hidden)void showDashboard();
document.addEventListener("astro:page-load",()=>{if(!home.hidden)void showDashboard()});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (finder.open) finder.close();
    else void openFinder();
  }
});

const flowerPages = ["/blog/", "/games/", "/nav/", "/projects/"];
const bloom = document.createElement("button");
bloom.className = "bloom";
$("footer").prepend(bloom);
function paintBloom() {
  const collection = readList("flowers");
  const unlocked = flowerPages.every(page => collection.includes(page));
  body.classList.toggle("aurora", unlocked && get("aurora", "1") === "1");
  bloom.hidden = !unlocked && !flowerPages.includes(location.pathname);
  bloom.textContent = unlocked ? (body.classList.contains("aurora") ? "✧ 收起极光" : "✧ 点亮极光")
    : (collection.includes(location.pathname) ? "✧ 已拾取" : "✧ 拾取水晶花") + " · " + collection.length + " / 4";
}
bloom.onclick = () => {
  const found = readList("flowers");
  if (flowerPages.every(p => found.includes(p))) {
    set("aurora", body.classList.contains("aurora") ? "0" : "1");
  } else if (!found.includes(location.pathname)) {
    set("flowers", JSON.stringify([...found, location.pathname]));
    if (!readList("flowers").includes(location.pathname)) return toast("浏览器未允许保存");
    toast(found.length === 3 ? "集齐四朵花，极光已点亮" : "收下这朵花吧，下一朵藏在别的页脚。");
  } else void openFinder();
  paintBloom();
};
paintBloom();
document.addEventListener("astro:after-swap", paintBloom);
let taps = 0, lastTap = 0, sequence = "";
function surprise() {
  toast("愿每一个明天，都有花为你盛开。");
  if (!quiet()) {
    for (let i=0;i<16;i++) {
      const petal = document.createElement("i");
      petal.className = "petal-gift";
      petal.textContent = "✧";
      body.append(petal);
      const a = i * Math.PI / 8;
      petal.animate([{opacity:1},{opacity:0, transform:"translate("+Math.cos(a)*36+"vmin,"+Math.sin(a)*36+"vmin) rotate(150deg)"}], {duration:1100,easing:"ease-out"}).onfinish = () => petal.remove();
    }
  }
}
$(".brand").addEventListener("click", e => {
  if (home.hidden || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  taps = Date.now() - lastTap < 850 ? taps + 1 : 1;
  lastTap = Date.now();
  if (taps === 5) surprise();
});
document.addEventListener("keydown", e => {
  if (home.hidden || e.target.closest("input,textarea,dialog,[contenteditable]") || e.repeat || e.ctrlKey || e.metaKey) return;
  sequence = (sequence + ({ArrowUp:"U",ArrowDown:"D",ArrowLeft:"L",ArrowRight:"R",b:"B",a:"A"}[e.key] || "?")).slice(-10);
  if (sequence === "UUDDLRLRBA") surprise();
});
if (!home.hidden && new Date().getHours() < 6) toast("夜深了，读完这篇就休息吧。");
if (body.classList.contains("anniversary")) toast("11 月 11 日，生日快乐，爱莉希雅！");

document.addEventListener("error", e => {
  const img = e.target;
  if (img instanceof HTMLImageElement && img.matches(".entry img,.leaf img,.shelf img,#moments img") && !img.dataset.failed) {
    img.dataset.failed = "true";
    img.src = "/elysia/A-thumb.webp";
  }
}, true);
document.addEventListener("click", e => {
  const target = e.target.closest("button,.cta");
  if (target && !quiet() && !target.closest(".arc-room,[data-field]"))
    target.animate([{scale:".96"},{scale:"1"}], {duration:170,easing:"ease-out"});
});
function swipeClose(element, close) {
  let start;
  element.addEventListener("touchstart", e => {
    start = !element.scrollTop && e.touches.length === 1 &&
      !e.target.closest("input,select,.find-results,.garden-choices") ? e.touches[0] : null;
  }, { passive:true });
  element.addEventListener("touchend", e => {
    const end = e.changedTouches[0];
    if (start && end.clientY - start.clientY > 85 && Math.abs(end.clientX - start.clientX) < 50) close();
    start = null;
  });
}
swipeClose(finder, () => finder.close());
swipeClose($("#drawer"), dismiss);
const realmTarget = new URLSearchParams(location.search).get("realm");
if (!home.hidden && ["music", "saved", "history"].includes(realmTarget)) {
  if (realmTarget === "music") panel("music", true);
  else void openFinder(realmTarget === "saved" ? 1 : 2);
}
swipeClose($("dialog"), () => $("dialog").close());
