import { phase, rememberVisit, visitDay, readList } from "./journal.js";
import { termIndex } from "./terms.js";
import { wallpapers as data } from "./theme";
import { noticeContent as noticeData } from "../data/noticeContent";
import { profileIdentity } from "@/core/data/profile";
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
const ext = (url, text, cls = "") =>
    `<a class="${cls}" target="_blank" rel="noreferrer" href="${esc(url)}">${text} ${icon("go")}</a>`;
const clamp = (n) => Math.min(1, Math.max(0, n));
let reduced = matchMedia("(prefers-reduced-motion:reduce)"),
  quiet = () => reduced.matches || body.classList.contains("still"),
  scrollToY = (y) =>
    window.scrollTo({ top: y, behavior: quiet() ? "instant" : "smooth" });
function start() {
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
  clock: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 15",
  settings:
    "M4 5H10M15 5H20M4 12H6M11 12H20M4 19H13M18 19H20M10 3H15V7H10ZM6 10H11V14H6ZM13 17H18V21H13Z",
};
const sym = (n) =>
  n === "mail"
    ? icon("envelope")
    : glyph[n]
      ? `<svg viewBox="0 0 24 24"><path d="${glyph[n]}"/></svg>`
      : icon(n);
const tools = [
  ["clock", "时间表"],
  ["mail", "今日公告"],
  ["settings", "小工具"],
];
$("#utilities").insertAdjacentHTML(
  "beforeend",
  `
<button class="pocket glass" onclick="panel('settings')" aria-label="打开工具箱">${icon("flower")}</button>
<aside id="drawer" class="glass" aria-label="花庭手帐" hidden><header><div class="meta">${icon("flower")}　LYRAIN LAB</div><button aria-label="收起" onclick="dismiss()">${icon("close")}</button></header><div id="tabstrip">${tools.map(([k, n]) => `<button data-panel="${k}" onclick="panel('${k}',true)">${n}</button>`).join("")}</div>
<div class="panel" id="clock" hidden><div class="nowblock"><span data-date></span><strong data-clock></strong><small data-zone></small></div><div id="month"></div><button class="weather" onclick="weather()">查询本地天气 · 自动定位</button></div>
<div class="panel" id="mail" hidden></div><div class="panel" id="settings" hidden></div></aside>
<div id="toast" role="status" hidden></div>`,
);
let active = "",
  toastTimer,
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

  clearInterval(clockTimer);
  active = "";
  delete body.dataset.panel;
  $("#drawer").hidden = true;
  $$("button[data-panel]").forEach((b) =>
    b.setAttribute("aria-pressed", "false"),
  );
  if (returnFocus) {
    const target = panelTrigger?.getClientRects().length
      ? panelTrigger
      : $(".pocket");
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
    clockTimer=setInterval(tick,1000);
  }
}
$(".notice").onclick = () => panel("mail");
document.addEventListener("pointerdown", (e) => {
  if (
    !e.target.closest(
      "#drawer,.pocket,.notice,dialog,.shortcuts",
    )
  )
    dismiss();
});
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.isComposing || $("dialog[open]")) return;
  if (e.key === "Escape") {
    if (active) dismiss();
    else if (body.classList.contains("focus-read")) $("#focus-read")?.click();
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
$("footer").insertAdjacentHTML(
  "afterbegin",
  `<p>© Lyrain Lab　·　基于 ${ext("https://github.com/Yuimi-chaya/Yuimi-chaya.github.io", "Yuimi-chaya / Fuyukawa Kagari")} 二次设计</p>`,
);
let clockMinute, clockDate, clockZone, clockTimer;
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
let showWeather;
async function weather(){
  try {
    if(!showWeather) {
      const { mountWeather }=await import("./weather.js");
      showWeather??=mountWeather({$, $$, info, get, set});
    }
    await showWeather();
  } catch {
    toast("天气加载失败，请稍后再试。");
  }
}
$(".tools").append($(".pocket"));
const prefs = [
  ["motion", "界面动效", "1"],
  ["daily", "每日首次访问弹出公告", "0"],
];
function pref(k) {
  return get(k, prefs.find((x) => x[0] === k)[2]) === "1";
}
function apply() {
  body.classList.toggle("still", !pref("motion"));
}
function toggle(k) {
  set(k, pref(k) ? 0 : 1);
  apply();
  settings();
  sync();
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
      .join("");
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
apply();
route();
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
$(".pocket").title = "时间表、公告与设置";
$("#clock").addEventListener("click", (e) => {
  if (e.target.matches(".cal button")) $("#drawer").scrollTop = 0;
});
function todayMonth() {
  viewed = new Date();
  calendar();
}
Object.assign(window, {
  showCard,
  sourceInfo,
  info,
  panel,
  dismiss,
  weather,
  calendar,
  letter,
  toggle,
  slide,
  todayMonth,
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
        "切换明暗模式": () => $(".mode").click(),
        "随时间切换壁纸与明暗": () => {
          setCycle(!cycle);
          toast(cycle ? "昼夜已开启" : "已恢复手动模式");
        },
        "今日公告": () => panel("mail"),
        "时间表与天气": () => panel("clock"),
        "界面设置": () => panel("settings"),
      });
    }
    launchFinder(tab);
  } catch {
    toast("搜索加载失败，请刷新后重试");
  } finally { button.removeAttribute("aria-busy"); }
}
$(".seek-lab").onclick = () => openFinder();
const showDashboard=()=>import("./dashboard.js").then(({mount})=>mount({
 get,set,weather,openFinder,select,setCycle,index:()=>index,wallToday
}));
if(!home.hidden)void showDashboard();
document.addEventListener("astro:after-swap",()=>{if(!home.hidden)void showDashboard()});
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
if (body.classList.contains("anniversary")) toast("11 月 11 日，生日快乐，爱莉希雅！");

document.addEventListener("error", e => {
  const img = e.target;
  if (img instanceof HTMLImageElement && img.matches(".entry img,.leaf img,.shelf img,#moments img") && !img.dataset.failed) {
    img.dataset.failed = "true";
    img.src = "/elysia/A-thumb.webp";
  }
}, true);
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
if (!home.hidden && ["saved","history"].includes(realmTarget)) {
  void openFinder(realmTarget === "saved" ? 1 : 2);
}
swipeClose($("dialog"), () => $("dialog").close());
