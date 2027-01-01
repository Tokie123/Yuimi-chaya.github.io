import {
  qualityWarning,
  locate,
  bufferPlan,
  attachGestures,
} from "./continuity.js";
import {
  normalize as key,
  workKey,
  baseTitle,
  animeRoutes,
  animeSites,
  calendarRows,
  chinaDay,
  orderDay,
} from "./catalog";
import {
  groupEditions,
  uniqueWorks,
  matchesSeason,
  bookState,
  chapterGaps,
  recommended,
  reminderText,
} from "./hub.js";
import { loadCover, releaseArt } from "./art.js";
import {
  showSubject,
  chooseSource,
  bgm,
  showReviews,
  subjectInfo,
} from "./subject";
import { catalogParts, inCatalogOrder, unpackCatalog } from "./catalog-parts.js";
import { createWatch } from "./watch.js";
import {
  roadsFor,
  externalLinks,
  initialSelection,
  updateEpisodeLog,
  episodeKey,
} from "./playback.js";
import {
  calendarLookup,
  namesFor,
  combineRoutes,
  releaseKey,
  catalogKey,
} from "./airing";
import {
  url,
  resource,
  json,
  subscribe,
  readFile,
  database,
  splitText,
} from "./sources";
import { checkStream, bestStream } from "./stream-check.js";
import { checkEndpoint, sameEpisode } from "./connections";
const $ = (s) => document.querySelector(s);
const make = (tag, text) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
};
const button = (text, fn) => {
  let b = make("button", text);
  b.onclick = fn;
  return b;
};
const link = (text, href) => {
  const a = make("a", text);
  a.href = url(href);
  a.target = "_blank";
  a.rel = "noreferrer";
  return a;
};
const read = (key, def) => {
  try {
    return JSON.parse(localStorage.getItem("lyrain-library-" + key)) ?? def;
  } catch {
    return def;
  }
};
const store = (k, v) => {
  try {
    localStorage.setItem("lyrain-library-" + k, JSON.stringify(v));
  } catch {}
};
import { createRoom } from "./room.js";
import { dayKey, addActivity } from "./moments.js";
const work = $("#work"),
  main = $("#detail"),
  player = $("#player"),
  article = $("article"),
  route = $("#route"),
  chapter = $("#chapter"),
  message = $("#message"),
  prefs = $("#prefs");
const room = createRoom(work, read, store);
const historyMap = read("history", {}),
  off = new Set(read("off", [])),
  style = read("style", {
    paper: "auto",
    size: 20,
    leading: 20,
    measure: 700,
    font: "serif",
  });
const initial = JSON.parse($("#initial").textContent);
const { counts, edition } = initial;
const broadcasts = new Map(initial.days.flat().map((row) => [row[0], row]));
function trackWeek(days) {
  for (const row of days.flat()) broadcasts.set(row[0], row);
}
const foundRoutes = new Map();
let lookupAiring = calendarLookup([]);
const builtin = Object.keys(counts);
const siteNames = animeSites;
const routeNames = builtin.filter((n) => animeRoutes.includes(n));
const topic = {
  anime: [
    "日常",
    "原创",
    "校园",
    "搞笑",
    "奇幻",
    "百合",
    "恋爱",
    "青春",
    "推理",
    "治愈",
    "音乐",
    "热血",
    "悬疑",
    "冒险",
    "科幻",
    "战斗",
    "运动",
    "日韩",
    "国创",
    "TV",
    "剧场版",
    "OVA",
    "网络动画",
    "多线路",
    "2026",
    "2025",
  ],
  book: [
    "站内全文",
    "科幻故事",
    "后室怪谈",
    "插画轻小说",
    "日系轻小说",
    "原创轻小说",
    "网络小说",
    "中文经典",
    "日文原著",
    "含插画（日文）",
    "日文网络小说",
    "英文经典",
    "插图经典",
    "在线提取",
    "异世界",
    "校园恋爱",
    "悬疑推理",
    "玄幻仙侠",
    "科幻游戏",
    "站内阅读",
    "本地导入",
  ],
};
const params = new URLSearchParams(location.search);
let added = [],
  catalog = [],
  tab = ["anime", "book", "calendar", "recent", "shelf"].includes(
    params.get("type"),
  )
    ? params.get("type")
    : "anime",
  shown = 24,
  results = [];
let current,
  parts = [],
  index = 0,
  activeSource,
  token = 0,
  media,
  engine,
  blobs = [],
  ready = false,
  errors = [],
  lastSearch = 0;
const identity = (x) => x.recordKey || workKey(x.kind, x.title, x.year);
const record = (x) => historyMap[identity(x)] || {};
function mark(data) {
  if (!current) return;
  historyMap[identity(current)] = {
    ...record(current),
    ...data,
    title: current.title,
    changed: Date.now(),
  };
  store("history", historyMap);
}
function options(el, pairs) {
  el.replaceChildren(...pairs.map(([val, t]) => new Option(t, val)));
}
const filterSource = $("#source");
const airYear = $("#air-year"),
  airSeason = $("#air-season"),
  airScore = $("#air-score");
let quarters = {},
  browsing = false,
  scope = "",
  home = false;
const sourceStates = read("book-checks", {});
function resetFilters() {
  genre =
    filterSource.value =
    $("#sort").value =
    airYear.value =
    airSeason.value =
    airScore.value =
      "";
  scope = "";
}
$("#reset-filters").onclick = () => {
  resetFilters();
  updateList();
};
for (const el of [airYear, airScore]) el.onchange = search;
const seasonCredit = $("#season-note").innerHTML;
let loadingSeason = false;
airSeason.onchange = async () => {
  if (airSeason.value && !Object.keys(quarters).length && !loadingSeason) {
    loadingSeason = true;
    const note = $("#season-note"),
      original = seasonCredit;
    note.hidden = false;
    note.textContent = "正在读取季度索引…";
    try {
      quarters = await json("/library/seasons.json", AbortSignal.timeout(8000));
      note.innerHTML = original;
    } catch {
      note.innerHTML = original;
      note.prepend("索引暂时不可用，当前仅列出已知开播日期的番剧。");
    } finally {
      loadingSeason = false;
    }
  }
  search();
};
const personalTab = () => tab === "shelf" || tab === "recent";
let shelfView,
  shelfModule,
  loadingShelf = 0;
function startShelf() {
  if (shelfModule) return;
  shelfModule = import("./shelf.js")
    .then(({ createShelf }) => {
      shelfView = createShelf({
        $,
        read,
        make,
        button,
        go,
        openWork,
        record,
        sheet,
        search,
        drawCard,
        episodeKey,
        identity,
        filtered: () => !!($("#q").value || genre || filterSource.value),
        reset() {
          $("#q").value = "";
          resetFilters();
          updateList();
        },
        playable: (i) =>
          i.official?.length ||
          i.sources.some((n) => !off.has(n)) ||
          (i.sites?.DM84 && !off.has("DM84")),
      });
      if (personalTab()) search();
    })
    .catch(() => {
      // The original gallery is a working fallback if this optional chunk is unavailable.
      shelfModule = null;
      if (personalTab()) updateList();
    });
}

async function loadRecordedWorks(wanted) {
  const known = new Set(catalog.map(identity));
  const missing = wanted.filter((k) => !known.has(k));
  await Promise.all(
    ["anime", "book"].map((kind) => {
      const ids = missing.filter((k) => k.startsWith(kind + ":"));
      if (!ids.length) return;
      if (kind !== "anime" || pending.has(kind)) return init(kind);
      return loadCatalog(kind, false, false, ids);
    }),
  );
}

// Seed entries and local imports can satisfy a visit without either full catalog.
async function openShelf() {
  const section = tab;
  const wanted = Object.keys(historyMap).filter((k) =>
    section === "shelf" ? historyMap[k]?.saved : historyMap[k]?.at,
  );
  loadingShelf++;
  startShelf();
  try {
    updateList();
    if (!wanted.length) return;
    await Promise.all([
      loadCatalog("anime", true, true),
      loadCatalog("book", true, true),
    ]);
    if (section !== tab) return;
    await merge();
    if (section !== tab) return;
    await loadRecordedWorks(wanted);
  } finally {
    loadingShelf--;
    if (personalTab() && !results.length) search();
  }
}
function go(destination, explore = false, full = false) {
  if (personalTab() || ["recent", "shelf"].includes(destination)) $("#q").value = "";
  shelfView?.reset();
  tab = destination;
  shelfFilter = "";
  browsing = explore;
  resetFilters();
  if (full) genre = "站内全文";
  if (explore || full) $("#q").value = "";
  if (tab === "calendar") day = chinaDay();
  scrollTo(0, 0);
  history.replaceState(
    null,
    "",
    tab === "anime"
      ? location.pathname
      : "?type=" + tab + (full ? "&full=1" : ""),
  );
  if (personalTab()) return void openShelf();
  updateList();
  if (home) void bootLibrary();
  else if (full) void loadCatalog("book", true);
  else void init(tab);
}
$("#all-shows").onclick = () => go("anime", true);
$("#all-text").onclick = () => go("book", false, true);

function sourcesFor(i) {
  return i.sites
    ? [
        ...i.sources,
        ...Object.keys(i.sites).filter((n) => Object.hasOwn(counts, n)),
      ]
    : i.sources;
}
function enabled(item) {
  return sourcesFor(item).filter(
    (n) => !off.has(n) && (!filterSource.value || filterSource.value === n),
  );
}
let genre = tab === "book" && params.get("full") === "1" ? "站内全文" : "";
const titleFor = {
  anime: "全部番剧",
  calendar: "放送日历",
  book: "花庭书库",
  shelf: "我的收藏",
  recent: "最近浏览",
};
function updateList() {
  const calendar = tab === "calendar";
  document.body.dataset.section = tab;
  $("#calendar").hidden = !calendar;
  $(".options").hidden = calendar;
  $("#cards").hidden = calendar;
  const chosen = airYear.value;
  const years = [
    ...new Set(
      catalog
        .filter((i) => i.kind === "anime" && /^\d{4}$/.test(i.year))
        .map((i) => String(i.year)),
    ),
  ]
    .sort()
    .reverse();
  options(airYear, [["", "全部年份"], ...years.map((y) => [y, y + " 年"])]);
  if (years.includes(chosen)) airYear.value = chosen;
  const genres = $("#genres"),
    tags = topic[tab] || ["番剧", "小说"];
  if (!tags.includes(genre)) genre = "";
  $("#library-title").textContent = genre || titleFor[tab];
  $("#genre-choice").hidden = calendar;
  options(genres, [
    ["", titleFor[tab]],
    ...tags
      .filter((t) => catalog.some((i) => i.tags.includes(t)))
      .map((t) => [t, t]),
  ]);
  genres.value = genre;
  const before = filterSource.value;
  const names = new Set(
    catalog
      .filter(
        (i) =>
          (!topic[tab] || i.kind === tab) && (!genre || i.tags.includes(genre)),
      )
      .flatMap(sourcesFor),
  );
  options(filterSource, [
    ["", "全部来源"],
    ...[...names]
      .filter(
        (n) =>
          !off.has(n) &&
          (builtin.includes(n) || added.some((s) => s.name === n)),
      )
      .map((n) => [
        n,
        n + (n === "DM84" ? " · 内嵌" : n === "aafun" ? " · 原站" : ""),
      ]),
  ]);
  if (names.has(before) && !off.has(before)) filterSource.value = before;
  $("#sort").hidden = tab !== "anime";
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.tab === tab)),
    );
  $("#q").placeholder = calendar
    ? "搜索本周新番"
    : tab === "anime"
      ? "搜番剧、小说、作者"
      : tab === "book"
        ? "搜小说或作者"
        : "搜索作品或作者";
  search();
}
$("#genres").onchange = (e) => {
  genre = e.target.value;
  if (tab === "book") {
    history.replaceState(
      null,
      "",
      genre === "站内全文" ? "?type=book&full=1" : "?type=book",
    );
    if (genre !== "站内全文") void init("book");
  }
  filterSource.value = "";
  updateList();
  scrollTo(0, 0);
};
window.visualViewport?.addEventListener("resize", () => {
  document.body.classList.toggle(
    "typing",
    window.visualViewport.height < innerHeight * 0.72,
  );
});
$("#lookup").onclick = () => $("#q").focus();
$("#shuffle").onclick = () => {
  if (results.length)
    details(results[Math.floor(Math.random() * results.length)]);
};
$("#up").onclick = () =>
  scrollTo({
    top: 0,
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
addEventListener(
  "scroll",
  () => ($("#up").hidden = scrollY < 600 || tab === "calendar"),
  { passive: true },
);
function search() {
  clearTimeout(lastSearch);
  releaseArt($("#cards"));
  releaseArt($("#resume-list"));
  releaseArt($("#daily"));
  for (const ob of observers) ob.disconnect();
  observers.clear();
  const term = key($("#q").value);
  const filtered = !!(
    genre ||
    airYear.value ||
    airSeason.value ||
    airScore.value ||
    filterSource.value ||
    $("#sort").value
  );
  const mixed = tab === "anime" && !!term && !filtered;
  if (tab === "anime" && term && !pending.has("anime")) void init("anime");
  home = tab === "anime" && !term && !filtered && !browsing;
  if (mixed && !pending.has("book")) void init("book");
  $("#welcome").hidden = !home;
  $("#cards").classList.toggle("hub", home);
  delete $("#cards").dataset.shelf;
  $(".toolbar").hidden = home;
  $("#refine").hidden = tab !== "anime" || home || (mixed && scope !== "anime");
  $("#season-note").hidden = !airSeason.value;
  $("#updates").hidden = true;
  if (tab === "anime")
    $("#library-title").textContent =
      genre || (mixed ? "搜索结果" : "全部番剧");
  $("#moods").replaceChildren();
  if (personalTab() && shelfModule && !shelfView) {
    $(".options").hidden = $("#genre-choice").hidden = true;
    $("#train").hidden = $("#more").hidden = true;
    $("#shuffle").disabled = true;
    $("#cards").replaceChildren();
    $("#cards").setAttribute("aria-busy", "true");
    $("#stats").textContent = "正在打开…";
    return;
  }
  $("#train").hidden =
    tab !== "book" || !!term || !!filterSource.value || !!genre;
  if (tab === "calendar") {
    $("#cards").replaceChildren();
    $("#more").hidden = true;
    renderCalendar(term);
    return;
  }
  if (
    tab === "book" &&
    !term &&
    !filterSource.value &&
    (!genre || genre === "站内全文")
  ) {
    const recent = catalog
      .filter(
        (i) =>
          i.kind === tab &&
          (!genre || i.complete) &&
          record(i).at &&
          enabled(i).length,
      )
      .sort((a, b) => record(b).at - record(a).at)[0];
    if (recent) {
      const resume = button(
        (tab === "anime" ? "继续观看" : "接着读") +
          "　" +
          recent.title +
          " · " +
          record(recent).label,
        () =>
          recent.sources.some((n) => !off.has(n))
            ? openWork(recent)
            : details(recent),
      );
      resume.className = "resume";
      $("#moods").append(resume);
    }
  }
  if (
    tab === "book" &&
    !term &&
    !filterSource.value &&
    (!genre || genre === "站内全文")
  ) {
    const full = button(genre ? "查看全部小说" : "站内全文 · 无需跳转", () => {
      genre = genre ? "" : "站内全文";
      if (!genre) void init("book");
      history.replaceState(
        null,
        "",
        genre ? "?type=book&full=1" : "?type=book",
      );
      updateList();
    });
    full.setAttribute("aria-pressed", String(!!genre));
    $("#moods").append(full);
  }
  if (tab === "shelf" && !shelfView) {
    for (const state of ["", ...new Set([...states, ...reading])]) {
      if (
        state &&
        !catalog.some((i) => record(i).saved && record(i).status === state)
      )
        continue;
      const b = button(state || "全部状态", () => {
        shelfFilter = state;
        search();
      });
      b.setAttribute("aria-pressed", String(shelfFilter === state));
      $("#moods").append(b);
    }
  }
  if (mixed || (tab === "book" && term)) {
    for (const [value, label] of [
      ["", "全部"],
      ["anime", "番剧"],
      ["book", "小说"],
    ]) {
      const chip = button(label, () => {
        if (value === "book") return go("book");
        if (tab === "book") go("anime");
        scope = value;
        search();
      });
      chip.setAttribute(
        "aria-pressed",
        String((tab === "book" ? "book" : scope) === value),
      );
      $("#moods").append(chip);
    }
  }
  results = catalog.filter(
    (i) =>
      (tab === "shelf"
        ? record(i).saved
        : tab === "recent"
          ? record(i).at
          : (mixed ? !scope || i.kind === scope : i.kind === tab) &&
            (i.custom.size ||
              sourcesFor(i).some((n) => builtin.includes(n)) ||
              i.official)) &&
      (!genre || i.tags.includes(genre)) &&
      (tab !== "anime" ||
        matchesSeason(
          i,
          airYear.value,
          airSeason.value,
          airScore.value,
          initial.dates,
          quarters,
        )) &&
      (!term ||
        i.key.includes(term) ||
        (i.release && i.release.includes(releaseKey(term)))) &&
      (enabled(i).length ||
        ((i.official || (tab === "shelf" && i.id)) && !filterSource.value)),
  );
  if (tab === "shelf" && !shelfView && shelfFilter)
    results = results.filter((i) => record(i).status === shelfFilter);
  if (mixed || tab === "book") results = uniqueWorks(results);
  if (mixed) {
    const rank = (i) =>
      (baseTitle(i.title) === term
        ? 12
        : key(i.title).startsWith(term)
          ? 8
          : key(i.author || "") === term
            ? 7
            : 0) + (i.complete ? 3 : !i.external ? 1 : 0);
    results.sort((a, b) => rank(b) - rank(a));
  }
  if (tab === "book")
    results.sort(
      (a, b) =>
        Number(!!(term && b.complete && baseTitle(b.title) === term)) -
          Number(!!(term && a.complete && baseTitle(a.title) === term)) ||
        Number(!!a.external) - Number(!!b.external),
    );
  const sort = $("#sort").value;
  if (tab === "recent") results.sort((a, b) => record(b).at - record(a).at);
  else if (tab === "anime" && sort)
    results.sort((a, b) => (+b[sort] || 0) - (+a[sort] || 0));
  if (tab === "anime" && !sort && !term) {
    if (!genre) {
      const hot = new Set(schedule.flat().map(([id]) => id));
      const year = String(new Date().getFullYear());
      const priority = (i) =>
        hot.has(i.id) && i.year === year ? Math.min(i.count || 0, 9999) : 0;
      results.sort((a, b) => priority(b) - priority(a));
    } else if (genre === "校园" || genre === "日常") {
      const preferred =
        genre === "校园"
          ? [27364, 1424, 464376, 51]
          : [328609, 876, 1424, 9912];
      const rank = (i) =>
        preferred.includes(i.id) ? preferred.indexOf(i.id) : 100;
      results.sort((a, b) => rank(a) - rank(b));
    }
  }
  $("#cards").removeAttribute("aria-busy");
  shown = 24;
  $("#cards").replaceChildren();
  if (personalTab() && shelfView) {
    const any = Object.values(historyMap).some(r => tab === "shelf" ? r?.saved : r?.at);
    results = shelfView.prepare(
      results, tab === "recent", any, !!loadingShelf, !!missingParts.size || !!errors.length,
    );
  }
  $("#shuffle").disabled = !results.length;
  if (home) return drawHome();
  if (tab === "shelf") drawReminders();
  paint(0);
}
function versionsOf(i) {
  return (i.versions || [i]).filter((v) => v.sources.some((n) => !off.has(n)));
}
function readLabel(item) {
  const previous = sourceStates[identity(item)];
  if (
    previous &&
    !(item.complete && previous.label === "全文可读") &&
    Date.now() - previous.at < 86400000
  )
    return previous.label;
  if (item.complete)
    return (
      "全文可读" +
      (item.size > 1 ? " · " + item.size + (item.unit || "卷") : "")
    );
  if (item.native || item.file || item.custom.size) return "站内阅读";
  if (item.external) return "原站阅读";
  if (item.name === "纵横中文网") return "部分章节";
  return "正文待验证";
}
function heading(title, label, onClick) {
  const row = make("div");
  row.className = "shelf-heading";
  row.append(make("h2", title));
  if (onClick) row.append(button(label + " ›", onClick));
  return row;
}
function lane(title, items, label, onClick, empty) {
  if (!items.length && !empty) return;
  const el = make("section"),
    strip = make("div");
  strip.className = "shelf-strip";
  el.append(heading(title, label, onClick), strip);
  for (const i of items.slice(0, 12)) drawCard(i, strip);
  if (!items.length) strip.replaceWith(make("p", empty));
  $("#cards").append(el);
}
function scheduleToday() {
  return (schedule[chinaDay()] || []).map(
    ([id, title, data]) =>
      lookupAiring(id, title, data) || programItem(id, title, data),
  );
}
function drawReminders() {
  const box = $("#updates");
  box.replaceChildren();
  if (!read("reminders", true)) return;
  const airing = scheduleToday();
  const today = new Set(airing.map(identity));
  const entries = new Set();
  for (const item of [...catalog, ...airing]) {
    if (
      item.kind !== "anime" ||
      !record(item).saved ||
      entries.has(identity(item))
    )
      continue;
    entries.add(identity(item));
    const text = reminderText(item, record(item), today.has(identity(item)));
    if (text)
      box.append(button(item.title + " · " + text, () => details(item)));
  }
  box.hidden = !box.children.length;
  if (!box.hidden) box.prepend(make("strong", "追番提醒"));
}
function resumeText(i, r) {
  if (i.kind === "book")
    return r.label.split(/[ 　]/)[0] + " · " + Math.round(r.pos * 100) + "%";
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  return r.label + " · " + pad(r.pos / 60) + ":" + pad(r.pos % 60);
}
function drawHome() {
  $("#month-teaser").textContent = new Date().getMonth() + 1 + " 月回忆卡";
  $("#more").hidden = true;
  retryMissing();
  const date = new Date(Date.now() + 28800000);
  $("#today-label").textContent =
    date.getUTCMonth() +
    1 +
    " 月 " +
    date.getUTCDate() +
    " 日　星期" +
    "一二三四五六日"[chinaDay()];
  const active = catalog.filter((i) => enabled(i).length || i.official);
  const saved = catalog
    .filter((i) => record(i).saved && (i.id || enabled(i).length))
    .sort((a, b) => (record(b).changed || 0) - (record(a).changed || 0));
  const latest = active
    .filter((i) => record(i).at)
    .sort((a, b) => record(b).at - record(a).at);
  const resume = $("#resume-list");
  resume.replaceChildren();
  if (latest.length) {
    resume.append(heading("接着上次", "全部足迹", () => go("recent")));
    const row = make("div");
    row.className = "continue-row";
    for (const item of latest.slice(0, 6)) {
      const r = record(item);
      const b = button("", () =>
        item.kind === "book" ||
        item.sources.some((n) => !off.has(n)) ||
        item.official
          ? openWork(item)
          : details(item),
      );
      const art = make("div", item.kind === "book" ? "书" : "影");
      if (item.cover) {
        const img = make("img");
        img.alt = "";
        loadCover(
          img,
          url(item.cover),
          () => img.remove(),
          item.kind === "book",
        );
        art.append(img);
      }
      const info = make("div"),
        meter = make("progress");
      const ratio =
        item.kind === "book" ? r.pos : r.duration ? r.pos / r.duration : 0;
      const total = r.total || item.size;
      meter.value = total ? (r.index + ratio) / total : ratio;
      meter.ariaLabel = "作品进度";
      info.append(
        make("strong", item.title),
        make("span", resumeText(item, r)),
        meter,
      );
      b.append(art, info);
      row.append(b);
    }
    resume.append(row);
  }
  drawReminders();
  const today = scheduleToday().sort(
    (a, b) =>
      Number(!!record(b).saved) - Number(!!record(a).saved) ||
      Number(!!b.sources.length) - Number(!!a.sources.length) ||
      (b.count || 0) - (a.count || 0),
  );
  lane("今日更新", today, "放送日历", () => go("calendar"));
  const onAir = new Set(today.map(identity));
  const hot = results
    .filter((i) => !onAir.has(identity(i)))
    .sort((a, b) => (b.count || 0) - (a.count || 0));
  lane("热门番剧", hot, "全部番剧", () => go("anime", true));
  const classics = active
    .filter((i) => i.complete)
    .sort((a, b) => (b.size || 0) - (a.size || 0));
  lane("精选小说", classics, "全部小说", () => go("book"));
  const seen = new Set([
    ...today,
    ...hot.slice(0, 12),
    ...classics.slice(0, 12),
  ]);
  const pool = uniqueWorks(
    active.filter((i) => i.kind === "anime" || i.complete || i.native),
  );
  lane(
    "猜你喜欢",
    recommended(pool, record, 60).filter((i) => !seen.has(i)),
  );
  lane(
    "我的收藏",
    saved,
    "查看书架",
    () => go("shelf"),
    "在作品详情或阅读器里点「收藏」，喜欢的故事就会出现在这里。",
  );
}
function paint(start) {
  retryMissing();
  if (personalTab() && shelfView) {
    shelfView.paint(start, shown);
    $("#more").hidden = shown >= results.length;
    return;
  }
  $("#stats").textContent =
    (errors.length ? "部分目录暂不可用 · " : "") +
    results.length +
    " 部作品" +
    (results.length
      ? ""
      : tab === "shelf"
        ? " · 打开作品后点击收藏"
        : tab === "recent"
          ? " · 阅读或播放后会在这里留下记录"
          : " · 试试缩短关键词，或在管理源中添加内容");
  for (const i of results.slice(start, shown)) drawCard(i, $("#cards"));
  $("#more").hidden = shown >= results.length;
}
function drawCard(i, target) {
  const card = button("", () =>
      i.kind === "anime" ? details(i) : openWork(i),
    ),
    cover = make("div"),
    art = make("span", i.title.slice(0, 14));
  cover.className = "cover";
  cover.style.setProperty("--h", String(290 + (i.title.charCodeAt(0) % 95)));
  if (i.complete) {
    const edition = initial.complete.findIndex((b) => b.volume === i.volume);
    cover.classList.add("bound");
    cover.dataset.series = i.cc
      ? i.name.startsWith("SCP")
        ? "orbit"
        : "door"
      : "classic";
    cover.style.setProperty(
      "--tone",
      String(
        [222, 176, 348, 27, 259, 331, 203, 158, 4, 205, 142, 25, 221, 351, 173][
          edition
        ] ?? 218,
      ),
    );
    cover.append(
      make("small", "花庭文库　/　" + String(edition + 1).padStart(2, "0")),
    );
    art.textContent = i.title.replace(/（.+版）$/, "");
    if (art.textContent.length > 10) art.className = "long-title";
    cover.append(make("i"));
  }
  cover.append(art);
  if (i.cover) {
    const img = make("img");
    img.alt = "";
    loadCover(img, url(i.cover), () => img.remove(), i.kind === "book");
    cover.append(img);
  }
  if (i.kind === "anime")
    cover.append(make("b", i.score ? "★ " + i.score.toFixed(1) : "暂无评分"));
  else {
    cover.append(make("b", readLabel(i)));
    const count = versionsOf(i).length;
    if (count > 1) {
      const marker = make("span", count + " 版本");
      marker.className = "version-count";
      cover.append(marker);
    }
  }
  const info = record(i),
    sub =
      i.kind === "book"
        ? [i.author, i.web || i.complete ? i.name : ""]
            .filter(Boolean)
            .join(" · ")
        : [
            i.year,
            i.official ? "官方视频" : i.size ? i.size + " 集" : "原站选集",
            i.count
              ? i.count.toLocaleString() + " 人评分"
              : i.official
                ? "YouTube"
                : enabled(i).length + " 个源",
          ].join(" · ");
  card.append(
    cover,
    make(
      "strong",
      (info.saved ? "♥ " : "") + (i.id === 27364 ? "冰菓" : i.title),
    ),
    make("span", sub),
  );
  if (info.at)
    card.append(
      make(
        "em",
        (info.status || (i.kind === "book" ? "续读" : "续看")) +
          " · " +
          info.label,
      ),
    );
  target.append(card);
  if (!personalTab() && i.id && !i.score && navigator.onLine) rateCard(i, card);
  return card;
}
$("#more").onclick = () => {
  let n = shown;
  shown += 24;
  paint(n);
};
$("#q").oninput = () => {
  clearTimeout(lastSearch);
  scope = "";
  if (
    tab === "anime" &&
    $("#q").value &&
    (genre ||
      filterSource.value ||
      airYear.value ||
      airSeason.value ||
      airScore.value ||
      $("#sort").value)
  ) {
    resetFilters();
    updateList();
  } else lastSearch = setTimeout(search, 130);
};
$("#find").onclick = search;
$("#q").onkeydown = (e) => {
  if (e.key === "Enter") search();
};
$("#sort").onchange = $("#source").onchange = search;
document
  .querySelectorAll("[data-tab]")
  .forEach((b) => (b.onclick = () => go(b.dataset.tab)));
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
let core = [];
import { canFrameChapter, fetchChapter } from "./fetch-chapter.js";
const illustrated = /插图|彩页|彩插|插画|人设|读者画的图/;
function bookRow(item) {
  const native = ["web-104.json", "web-105.json", "web-107.json"].includes(
    item.web,
  );
  const supported = !["番茄小说", "刺猬猫"].includes(item.name);
  return {
    ...item,
    web: item.web || "web-" + item.serial + ".json",
    native,
    supported,
    external: !supported,
    tags:
      item.web === "web-1.json"
        ? [...(item.tags || []), "插画轻小说"]
        : item.tags,
    kind: "book",
    sources: [item.name],
  };
}
const shards = new Map(),
  inFlight = new Map(),
  missingParts = new Set();
async function readShard(i, targeted) {
  const version = initial.partVersions?.[i] || edition;
  const prefix = initial.partVersions
    ? "/library/catalog-v2-"
    : "/library/catalog-";
  const path = prefix + i + ".bin?v=" + version;
  const cache = await window.caches
    ?.open("lyrain-catalog-v8")
    .catch(() => null);
  const key = path.split("?")[0];
  const saved = await cache?.match(key).catch(() => null);
  const decode = async (response) => {
    if (!response?.ok) throw Error();
    const rows = unpackCatalog(
      await new Response(
        response.body.pipeThrough(new DecompressionStream("gzip")),
      ).json(),
    );
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      !rows.every(
        (item) => typeof item.title === "string" && Array.isArray(item.sources),
      )
    )
      throw Error();
    return rows;
  };
  let list, stored;
  if (saved?.headers.get("x-catalog-edition") === version)
    list = await decode(saved.clone()).catch(() => null);
  if (!list) {
    try {
      const response = await resource(
        path,
        AbortSignal.timeout(saved ? 2600 : targeted ? 18000 : 10000),
      );
      stored = response.clone();
      list = await decode(response);
    } catch {
      stored = null;
      list = await decode(saved);
    }
  }
  missingParts.delete(i);
  shards.set(i, list);
  if (cache && stored)
    void cache
      .put(
        key,
        new Response(stored.body, {
          headers: { "x-catalog-edition": version },
        }),
      )
      .catch(() => {});
}
async function readCatalog(ids) {
  const needed = catalogParts(initial.partVersions, ids);
  const queue = needed.filter((i) => !shards.has(i));
  async function worker() {
    while (queue.length) {
      const i = queue.shift();
      if (shards.has(i)) continue;
      if (!inFlight.has(i))
        inFlight.set(
          i,
          readShard(i, !!ids)
            .catch(() => missingParts.add(i))
            .finally(() => inFlight.delete(i)),
        );
      await inFlight.get(i);
    }
  }
  if (window.DecompressionStream)
    await Promise.all(
      Array.from({ length: Math.min(3, queue.length) }, worker),
    );
  const rows = inCatalogOrder(needed.map((i) => shards.get(i) || []));
  // A failed personal lookup must not fan out to the other five files or
  // the full JSON catalog. Keep successful rows and offer a targeted retry.
  if (ids && window.DecompressionStream) return rows;
  if (needed.some((i) => !shards.has(i))) {
    try {
      const list = await json(
        "/library/shows.json?v=" + edition,
        AbortSignal.timeout(5500),
      );
      if (Array.isArray(list) && list.length) {
        missingParts.clear();
        return list;
      }
    } catch {}
    if (!errors.includes("番剧完整目录")) errors.push("番剧完整目录");
  }
  return rows;
}
function retryMissing() {
  const target = $("#retry");
  target.replaceChildren();
  if (missingParts.size && (personalTab() || home) && !pending.has("anime")) {
    target.append(button("部分记录尚未载入 · 重试", async (e) => {
      e.currentTarget.disabled = true;
      if (personalTab()) await openShelf();
      else await bootLibrary();
    }));
  }
  if (!errors.length) return;
  target.append(
    button("重新加载缺失目录", async (e) => {
      e.currentTarget.disabled = true;
      const categories = new Set(
        errors.map((x) => (x === "番剧完整目录" ? "anime" : "book")),
      );
      errors = [];
      for (const kind of categories) {
        pending.delete(kind);
        await init(kind);
      }
    }),
  );
}
window.addEventListener("online", () => $("#retry button")?.click());
let calendarStarted = false;
const pending = new Map();
async function init(which = tab) {
  if (which === "calendar") which = "anime";
  const kinds = ["anime", "book"].includes(which) ? [which] : ["anime", "book"];
  await Promise.all(
    kinds.map((kind) => {
      if (!pending.has(kind))
        pending.set(
          kind,
          Promise.resolve().then(() => loadCatalog(kind)),
        );
      return pending.get(kind);
    }),
  );
}
async function bookListing(name) {
  const base = "/library/" + name;
  if (
    window.DecompressionStream &&
    ["extra-books", "editions"].includes(name)
  ) {
    try {
      const res = await resource(base + ".bin?v=1", AbortSignal.timeout(4500));
      const rows = await new Response(
        res.body.pipeThrough(new DecompressionStream("gzip")),
      ).json();
      if (Array.isArray(rows) && rows.length) return rows;
    } catch {
      /* Old Pages deployments and mirrors may only have JSON. */
    }
  }
  return json(base + ".json?v=7", AbortSignal.timeout(12000));
}
async function loadCatalog(kind, seedOnly = false, batch = false, idsWanted) {
  const anime = kind === "anime";
  const completeBooks = anime
    ? []
    : initial.complete.map((b) => ({
        ...b,
        kind: "book",
        complete: true,
        sources: [b.name],
        tags: [...b.tags, "站内全文"],
        alias: b.name,
      }));
  const seed = anime
    ? initial.shows.map((i) => ({ ...i, kind: "anime" }))
    : [...completeBooks, ...initial.web.map(bookRow)];
  if (anime) {
    if (!schedule.length) schedule = initial.days;
  }
  if (!core.some((i) => i.kind === kind)) {
    core.push(...seed);
    if (!batch) await merge(false);
  }
  if (anime && !calendarStarted) {
    calendarStarted = true;
    const last = read("broadcast-v3", null);
    const dayKey = new Date(Date.now() + 28800000).toISOString().slice(0, 10);
    const fresh = last?.date === dayKey && last.edition === edition;
    schedule = fresh ? last.days : initial.days;
    trackWeek(schedule);
    if (!fresh && navigator.onLine) {
      const refreshCalendar = () => json(bgm + "calendar", AbortSignal.timeout(6500))
        .then((data) => {
          const days = calendarRows(data, initial.days);
          if (days === initial.days) return;
          schedule = days;
          trackWeek(days);
          store("broadcast-v3", { date: dayKey, days, edition });
          if (tab === "calendar") renderCalendar(key($("#q").value));
          else if (home || tab === "shelf") search();
        })
        .catch(() => {});
      if (tab === "calendar") void refreshCalendar();
      else setTimeout(refreshCalendar, 2200);
    }
  }
  if (seedOnly) return;
  const rows = [...completeBooks];
  if (anime) {
    const wanted = idsWanted && new Set(idsWanted);
    for (const s of await readCatalog(idsWanted)) {
      if (wanted && !wanted.has(workKey("anime", s.title, s.year))) continue;
      const sources = s.sources.filter((n) => routeNames.includes(n));
      if (
        sources.length ||
        Object.keys(s.sites || {}).some(
          (n) => siteNames.includes(n) && counts[n],
        )
      )
        rows.push({ ...s, sources, kind: "anime" });
    }
  } else {
    const [books, ao, web, extra, editions] = await Promise.all(
      ["books", "aozora", "web", "extra-books", "editions"].map((k) =>
        bookListing(k).catch(() => {
          if (!errors.includes(k)) errors.push(k);
          return null;
        }),
      ),
    );
    for (const item of [
      ...(web || []),
      ...initial.web.filter((b) => b.name === "轻之文库"),
      ...(extra || []),
    ]) {
      const b = bookRow(item);
      if (Object.hasOwn(counts, b.name) || historyMap[identity(b)])
        rows.push(b);
    }
    for (const b of editions || []) {
      if (!counts[b.name]) continue;
      if (b.narou) rows.push(bookRow(b));
      else if (b.pg && !completeBooks.some((local) => local.pg === b.pg))
        rows.push({
          ...b,
          kind: "book",
          sources: [b.name],
          parts: books?.items?.find((i) => i.page === b.page)?.parts,
        });
    }
    // Preserve retired editions for owners of saved books, never suggest them as sources.
    const local = [
      ...(books?.items || []),
      {
        title: "爱丽丝漫游奇境记（英文插图版）",
        author: "Lewis Carroll · 插画 Gordon Robinson",
        page: "https://www.gutenberg.org/ebooks/19033",
        volume: "/library/wonderland.json",
        cover: "/library/wonderland/i002.jpg",
        size: 10,
        kind: "book",
        sources: ["插图原典"],
        category: "插图经典",
        tags: ["奇幻"],
      },
    ];
    for (const b of local)
      if (
        historyMap[identity(b)] &&
        !rows.some((i) => identity(i) === identity(b))
      )
        rows.push({
          ...b,
          sources:
            b.sources ||
            (b.volume
              ? ["古典原典"]
              : b.page
                ? ["古典原典", "语料库"]
                : ["花庭文库"]),
        });
    if (counts["青空文库"])
      for (const [title, author, file] of ao || [])
        rows.push({
          title,
          author,
          file,
          kind: "book",
          sources: ["青空文库", "青空文库 CDN"],
        });
  }
  const existing = core.filter((i) => i.kind === kind);
  // A full search may have finished while a single shelf request was in flight.
  if (idsWanted && pending.has(kind)) return pending.get(kind);
  if (idsWanted) {
    const have = new Set(existing.map(identity));
    core.push(...rows.filter(i => !have.has(identity(i))));
    return merge(false);
  }
  const ids = new Set(rows.map(identity));
  core = core
    .filter((i) => i.kind !== kind)
    .concat(
      rows,
      existing.filter((i) => !ids.has(identity(i))),
    );
  await merge();
}
async function merge(reload = true) {
  if (reload) added = await database("get").catch(() => []);
  const map = new Map();
  // Retain the former last-wins key so existing bookmarks still open the same edition.
  for (const item of core) {
    const id = identity(item),
      old = map.get(id);
    if (
      old?.kind === "book" &&
      (old.page || old.file) !== (item.page || item.file)
    ) {
      old.recordKey = id + ":" + (old.page || old.file || old.name);
      map.set(old.recordKey, old);
    }
    map.set(id, {
      ...item,
      sources: [...item.sources],
      custom: new Map(),
    });
  }
  for (const src of added)
    for (const i of src.items) {
      const k = identity(i);
      if (!map.has(k))
        map.set(k, {
          ...i,
          size: i.parts.length,
          sources: [],
          custom: new Map(),
        });
      let x = map.get(k);
      x.sources.push(src.name);
      x.custom.set(src.name, i.parts);
    }
  catalog = [...map.values()];
  groupEditions(catalog);
  if (foundRoutes.size)
    for (const i of catalog) {
      if (i.kind !== "anime") continue;
      const saved = foundRoutes.get(lookupKey(i));
      if (saved) attachRoutes(i, saved);
    }
  lookupAiring = calendarLookup(catalog);
  for (const [id, title, data] of broadcasts.values()) {
    let i = lookupAiring(id, title, data);
    if (
      !i &&
      (data.official ||
        foundRoutes.has(id) ||
        historyMap["anime:bgm:" + id]?.saved)
    ) {
      i = programItem(id, title, data);
      catalog.push(i);
    }
    if (!i) continue;
    if (foundRoutes.has(id)) attachRoutes(i, foundRoutes.get(id));
    const names = namesFor(id, title, data).concat(
      i.title,
      Object.values(i.sites || {}).map((row) => row[1]),
    );
    if (data.date) i.date = data.date;
    i.release = names.map(releaseKey).join("|");
    i.alias = [i.alias, ...names].join(" ");
  }
  lookupAiring = calendarLookup(catalog);
  for (let i of catalog) {
    i.recordKey = identity(i);
    i.tags =
      i.kind === "anime"
        ? [
            "番剧",
            i.area,
            i.year,
            i.sources.length > 1 ? "多线路" : "",
            ...(i.tags || []),
          ]
        : [
            "小说",
            ...(i.tags || []),
            i.category ||
              (i.file
                ? "日文原著"
                : i.page
                  ? "中文经典"
                  : i.custom.size
                    ? "本地导入"
                    : "原创轻小说"),
            i.web && !i.native
              ? i.supported
                ? "在线提取"
                : "原站阅读"
              : "站内阅读",
          ];
    i.key = key(
      i.title +
        " " +
        (i.author || "") +
        " " +
        (i.area || "") +
        " " +
        (i.year || "") +
        i.tags.join(" ") +
        (i.alias || "") +
        (i.title === "寄往晴空的第七封信" ? "轻小说 插画" : ""),
    );
  }
  if ($("#sources").open) {
    providers();
    inspectProviders();
  }
  updateList();
}
function providers() {
  const pane = $("#providers");
  pane.replaceChildren();
  for (const n of [...builtin, ...added.map((s) => s.name)]) {
    if (n === builtin[0] || n === "Linovelib" || n === added[0]?.name)
      pane.append(
        make(
          "h3",
          n === builtin[0] ? "番剧" : n === "Linovelib" ? "小说" : "我的订阅",
        ),
      );
    const row = make("div"),
      check = make("input"),
      label = make(
        "label",
        n +
          (n === "DM84" ? " · 内嵌" : n === "aafun" ? " · 原站" : "") +
          " · " +
          (counts[n] ?? catalog.filter((i) => i.sources.includes(n)).length) +
          " 部",
      );
    row.dataset.source = n;
    check.type = "checkbox";
    check.checked = !off.has(n);
    check.onchange = () => {
      check.checked ? off.delete(n) : off.add(n);
      store("off", [...off]);
      updateList();
      if (!check.checked) row.querySelector(".source-health")?.remove();
      else inspectProviders();
    };
    label.prepend(check);
    row.append(label);
    const s = added.find((v) => v.name === n);
    if (s?.address)
      row.append(button("刷新", () => add(() => subscribe(s.address), s.name)));
    if (s)
      row.append(
        button("移除", async () => {
          if (confirm("从此浏览器移除「" + n + "」？")) {
            await database("delete", n);
            await merge();
          }
        }),
      );
    pane.append(row);
  }
}
async function add(load, replace) {
  const note = $("#notice");
  note.textContent = "正在校验…";
  try {
    const s = await load();
    if (builtin.includes(s.name) || (replace && s.name !== replace))
      throw Error("源名称与现有来源冲突");
    if (
      !replace &&
      added.some((v) => v.name === s.name) &&
      !confirm("替换已有的同名源？")
    ) {
      note.textContent = "已取消";
      return;
    }
    await database("put", s);
    off.delete(s.name);
    store("off", [...off]);
    tab = s.items[0].kind;
    resetFilters();
    $("#q").value = "";
    await merge();
    $("#source").value = s.name;
    search();
    note.textContent = "已保存 " + s.name + " · " + s.items.length + " 部作品";
  } catch (e) {
    note.textContent =
      "导入失败：" + e.message + "。请检查文件格式、网络和跨域权限。";
  }
}
$("#manage").onclick = async () => {
  void init("all");
  $("#notice").textContent = "";
  providers();
  $("#sources").showModal();
  inspectProviders();
};
function bookEndpoint(book, name) {
  if (name === "青空文库 CDN")
    return (
      "https://fastly.jsdelivr.net/gh/aozorahack/aozorabunko_text@master/cards/" +
      book.file
    );
  if (name === "青空文库")
    return (
      "https://raw.githubusercontent.com/aozorahack/aozorabunko_text/master/cards/" +
      book.file
    );
  if (name === "语料库")
    return (
      "https://raw.githubusercontent.com/tennessine/corpus/master/" +
      book.title +
      ".txt"
    );
  if (book.pg)
    return (
      book.volume || book.parts?.[0]?.url || "/library/api/read/pg/" + book.pg
    );
  if (book.narou) return book.page;
  if (book.native) return "/library/" + book.web.replace("web-", "text-");
  if (book.web && book.supported) return directoryPath(book);
  if (book.custom.has(name)) return book.custom.get(name)[0]?.url;
  return book.volume || book.parts?.[0]?.url || (book.web && book.page);
}
function inspectProviders() {
  if (!navigator.onLine) return;
  for (const row of $("#providers").children) {
    const name = row.dataset.source;
    if (!name) continue;
    const book = catalog.find(
      (i) => i.kind === "book" && i.sources.includes(name),
    );
    if (!book || off.has(name)) continue;
    row.querySelector(".source-health")?.remove();
    const badge = make("small", "检测中…");
    badge.className = "source-health";
    row.append(badge);
    const address = bookEndpoint(book, name);
    if (!address) {
      badge.textContent = "本地内容";
      continue;
    }
    void checkEndpoint(address, {
      opaque: !!book.web && (!book.supported || !!book.narou),
    }).then((r) => {
      badge.textContent = {
        ok: "样本已响应",
        failed: "样本请求失败",
        opaque: "已连接 · 正文待确认",
        unknown: "暂无法确认",
      }[r.status];
    });
  }
}
$("#subscribe").onsubmit = (e) => {
  e.preventDefault();
  const address = $("#address").value;
  add(() => subscribe(address));
};
$("#import").onchange = (e) => {
  const f = e.target.files[0];
  if (f) add(() => readFile(f));
  e.target.value = "";
};
$("#sources details").ontoggle = async (e) => {
  if (e.target.open)
    $("#example").textContent = JSON.stringify(
      await json("/library/example.json"),
      null,
      2,
    );
};
function credits() {
  const el = $("#credits");
  el.replaceChildren();
  if (current.kind === "anime") {
    el.append(
      make("span", [current.year, current.area].filter(Boolean).join(" · ")),
    );
    if (current.id)
      el.append(
        link(
          current.score
            ? "★ " +
                current.score.toFixed(1) +
                " / 10　" +
                current.count.toLocaleString() +
                " 人评分 · Bangumi ↗"
            : "Bangumi ↗",
          "https://bgm.tv/subject/" + current.id,
        ),
      );
    else el.append(make("span", "暂无评分"));
  } else {
    el.append(make("span", current.author));
    if (current.complete && activeSource === current.name) {
      el.append(link(current.name + " · 原文 ↗", current.page));
      if (current.cc)
        el.append(
          link(
            "纯文字重排 · CC BY-SA 3.0 ↗",
            "https://creativecommons.org/licenses/by-sa/3.0/",
          ),
        );
    }
    if (current.name === "纵横中文网" && current.name === activeSource)
      el.append(make("span", "仅收录部分公开章节"));
    if (current.page && activeSource === "古典原典")
      el.append(link("Project Gutenberg · 简体整理 ↗", current.page));
  }
}
const directoryPath = (i) =>
  i.serial ? "/library/api/read/" + i.serial + "/index" : "/library/" + i.web;
let roads = [];
async function getRoads(item) {
  if (!item.episodeRoutes && item.index != null) {
    const data = await routeFile(item).catch(() => null);
    if (data) item.episodeRoutes ??= data;
  }
  return roadsFor(item, off);
}
function setRoads(list) {
  roads = list;
  options(
    route,
    list.map((r) => [r.name, r.name]),
  );
}
function toggleWide() {
  $("#top").textContent = work.classList.toggle("wide")
    ? "显示选集"
    : "收起选集";
}
let gaps = new Map();
function showReadState(problem = "") {
  const box = $("#read-state");
  if (current.kind !== "book") {
    box.hidden = true;
    return;
  }
  const label =
    problem ||
    bookState(
      parts,
      gaps,
      current.name === activeSource &&
        (current.name === "纵横中文网" || current.external),
    );
  box.hidden = false;
  box.replaceChildren(make("strong", label));
  if (parts.length) box.append(make("span", "目录 " + parts.length + " 项"));
  if (gaps.size) {
    const [first] = gaps.values();
    box.append(
      button(
        first + (gaps.size > 1 ? " 等 " + gaps.size + " 处" : "") + " ›",
        () => {
          const el = sheet("章节连续性");
          el.append(
            make(
              "p",
              "相邻章节编号不连续，也可能是原作的编号方式。以下位置可在目录中核对。",
            ),
          );
          for (const [n, warning] of gaps)
            el.append(
              make(
                "p",
                parts[n - 1].title + " → " + parts[n].title + " · " + warning,
              ),
            );
        },
      ),
    );
  }
  if (
    navigator.onLine &&
    label !== "正文待验证" &&
    current.name === activeSource
  ) {
    const id = identity(current);
    delete sourceStates[id];
    sourceStates[id] = { label, at: Date.now() };
    if (Object.keys(sourceStates).length > 250)
      delete sourceStates[Object.keys(sourceStates)[0]];
    store("book-checks", sourceStates);
  }
}
let meter,
  textSize = 0;
function paragraph() {
  const top = main.getBoundingClientRect().top;
  return [...article.querySelectorAll("p")]
    .find((p) => p.getBoundingClientRect().bottom > top + 25)
    ?.textContent.trim()
    .slice(0, 36);
}
function jumpEdition(book) {
  const match = parts[index] && {
    title: parts[index].title,
    anchor: paragraph(),
    pos: ready ? progress() : 0,
  };
  openWork(book, undefined, match);
}
async function recover(title, serial, where, reason, automatic) {
  const item = current;
  for (const [name, rows] of item.custom) {
    if (off.has(name) || name === activeSource) continue;
    const i = locate(rows, title);
    if (
      i < 0 ||
      !rows[i].blocks ||
      qualityWarning(rows[i].blocks, null, rows[i].partial)
    )
      continue;
    const go = () => {
      if (panel.open) panel.close();
      route.value = name;
      void loadSource(i, 0, false, true, {
        title,
        pos: 0,
        reason: "已匹配本地章节",
      });
    };
    if (automatic && read("repair", true)) {
      go();
      return;
    }
    where.append(button("用" + name + "补读 · " + rows[i].title, go));
    return;
  }
  for (const other of versionsOf(item)) {
    if (other === item || !other.complete || !other.volume) continue;
    try {
      const rows = (other.parts ||= await json(other.volume));
      if (serial !== token || !work.open || where.hidden || !where.isConnected)
        return;
      const i = locate(rows, title);
      if (
        i < 0 ||
        qualityWarning(rows[i].blocks, rows[i - 1]?.blocks, rows[i].partial)
      )
        continue;
      const go = () => {
        if (panel.open) panel.close();
        void openWork(other, other.name, { title, pos: 0, reason });
      };
      if (automatic && read("repair", true)) {
        go();
        return;
      }
      where.append(button("用站内全文补读 · " + rows[i].title, go));
      return;
    } catch {}
  }
}
const repair = $("#repair");
repair.checked = read("repair", true);
repair.onchange = () => store("repair", repair.checked);
async function shelfCache(btn) {
  const snapshot = catalog.filter(
    (i) =>
      i.complete &&
      record(i).saved &&
      i.volume &&
      i.volume.startsWith("/library/"),
  );
  if (!snapshot.length) {
    btn.textContent = "请先收藏站内全文";
    return;
  }
  btn.disabled = true;
  try {
    const cache = await readerCache();
    let ok = 0;
    for (const book of snapshot) {
      btn.textContent = "已离线 " + ok + " / " + snapshot.length;
      try {
        await cache.add(book.volume);
        ok++;
      } catch {}
    }
    btn.textContent = "已离线 " + ok + " / " + snapshot.length + " 本 · 正文";
  } catch {
    btn.textContent = "离线失败，检查存储空间";
  } finally {
    btn.disabled = false;
  }
}
async function readerCache() {
  await navigator.serviceWorker.register("/library/offline.js", {
    scope: "/library/",
  });
  await navigator.serviceWorker.ready;
  const cache = await caches.open("lyrain-reader-v1");
  const assets = [
    "/library/",
    ...Array.from(
      document.querySelectorAll(
        "script[src],link[rel=stylesheet],link[rel=modulepreload]",
      ),
      (el) => el.href || el.src,
    ),
  ];
  await cache.addAll([
    ...new Set(assets.filter((a) => url(a).startsWith(location.origin + "/"))),
  ]);
  return cache;
}
function chooseEdition() {
  const el = sheet("切换版本");
  el.append(
    make(
      "p",
      "优先匹配同章同段，无法确定时沿用该版本进度。各版本书签独立保存。",
    ),
  );
  for (const b of versionsOf(current)) {
    const r = record(b);
    const btn = button("", () => {
      panel.close();
      if (b !== current) jumpEdition(b);
    });
    btn.className = "edition-btn";
    btn.setAttribute("aria-pressed", String(b === current));
    btn.append(
      make("strong", b.name || b.sources.join(" · ")),
      make(
        "span",
        [b.title, readLabel(b), r.label].filter(Boolean).join(" · "),
      ),
    );
    el.append(btn);
  }
}
$("#editions").onclick = chooseEdition;
function immerse(on) {
  const prev =
    article.getBoundingClientRect().top - main.getBoundingClientRect().top;
  work.classList.toggle("immersed", on);
  const btn = $("#immerse");
  btn.setAttribute("aria-pressed", String(on));
  btn.textContent = on ? "退出沉浸" : "沉浸";
  if (ready && !article.hidden)
    main.scrollTop +=
      article.getBoundingClientRect().top -
      main.getBoundingClientRect().top -
      prev;
}
$("#immerse").onclick = () => immerse(!work.classList.contains("immersed"));
function turnLeaf(dir) {
  const bounds = article.getBoundingClientRect(),
    viewport = main.getBoundingClientRect();
  if (bounds.top >= viewport.bottom) return;
  work.querySelector(".turn-leaf")?.remove();
  const leaf = make("div"),
    copy = make("article");
  leaf.inert = true;
  leaf.className = "turn-leaf";
  leaf.style.top = viewport.top + "px";
  leaf.style.height = viewport.height + "px";
  // Copy only visible paragraphs. Reusing the chapter would reload inline images.
  for (const node of article.children) {
    const r = node.getBoundingClientRect();
    if (r.top > viewport.bottom) break;
    if (r.bottom < viewport.top || !node.matches("p,h2")) continue;
    const p = node.cloneNode(true);
    Object.assign(p.style, {
      position: "absolute",
      top: r.top - viewport.top + "px",
      left: r.left + "px",
      width: r.width + "px",
      margin: "0",
    });
    copy.append(p);
  }
  leaf.append(copy);
  work.append(leaf);
  leaf.style.transformOrigin = dir > 0 ? "left center" : "right center";
  leaf
    .animate(
      [
        { transform: "perspective(1500px) rotateY(0deg)", opacity: 1 },
        {
          transform: "perspective(1500px) rotateY(" + -dir * 55 + "deg)",
          opacity: 0.96,
          offset: 0.63,
        },
        {
          transform: "perspective(1500px) rotateY(" + -dir * 96 + "deg)",
          opacity: 0,
        },
      ],
      { duration: 390, easing: "ease-in-out" },
    )
    .finished.then(() => leaf.remove());
}
async function openWork(item, preferred, seek) {
  if (current) {
    saveProgress();
    clean();
  }
  current = item;
  room.reset(item);
  immerse(false);
  $("#immerse").hidden = true;
  $("#read-state").hidden = true;
  $("#editions").hidden = item.kind !== "book" || versionsOf(item).length < 2;
  setupTools(item);
  const alternative =
    item.kind === "book" &&
    !item.complete &&
    versionsOf(item).find((b) => b.complete);
  const localEdition = $("#local-edition");
  localEdition.hidden = !alternative;
  localEdition.onclick = alternative ? () => openWork(alternative) : null;
  $("#connections p").hidden = item.kind === "book";
  connectionPanel.hidden = true;
  connectionPanel.open = false;
  resultList.replaceChildren();
  const prev = record(item);
  work.classList.toggle("reader", item.kind === "book");
  $("#title").textContent = item.title;
  $("#save").textContent = prev.saved ? "已收藏" : "收藏";
  $("#settings").hidden = item.kind !== "book";
  const anime = item.kind === "anime";
  work.classList.remove("wide", "cinema");
  $("#top").textContent = anime ? "收起选集" : "目录 ↑";
  if (!work.open) work.showModal();
  discussion(item);
  credits();
  if (anime) {
    watch.reset(item);
    const launch = ++token;
    parts = [];
    setRoads([]);
    $("#next").disabled = $("#prev").disabled = true;
    player.hidden = false;
    article.hidden = true;
    message.textContent = "正在匹配播放线路…";
    const list = await getRoads(item);
    if (current !== item || launch !== token || !work.open) return;
    setRoads(list);
    const choice = initialSelection(
      preferred ? roads.filter((r) => r.name === preferred) : roads,
      prev,
      preferred || filterSource.value,
      (name) =>
        quality(
          name,
          Date.now() - health[name]?.at < 1800000 ? health[name].ms : 1500,
        ),
    );
    if (!choice) {
      watch.unavailable("暂无线路");
      message.replaceChildren(
        make("span", "暂时没有可用的站内线路。"),
        button("重新加载", () => openWork(item)),
        button("查找来源", () => pick(item)),
      );
      return;
    }
    route.value = choice.road.name;
    if (choice.missing) {
      watch.unavailable("需重新选集");
      message.replaceChildren(
        make("span", "未找到上次观看的「" + prev.label + "」，已保留记录。"),
        button("从首集播放", () => loadSource(0)),
        button("选择来源", () => pick(item)),
      );
      return;
    }
    void loadSource(choice.index, choice.pos, false, !!preferred);
  } else {
    const routes = item.sources.filter((n) => !off.has(n));
    options(
      route,
      routes.map((n) => [n, n]),
    );
    route.value = [preferred, filterSource.value, prev.source, routes[0]].find(
      (n) => routes.includes(n),
    );
    void loadSource(prev.index || 0, prev.pos || 0, false, !!seek, seek);
  }
  if (item.id) {
    try {
      const v = await subjectInfo(item.id);
      if (v?.rating?.total && v.date?.startsWith(item.year)) {
        item.score = v.rating.score;
        item.count = v.rating.total;
        if (current === item) credits();
      }
    } catch {}
  }
}
$("#save").onclick = () => {
  if (!record(current).saved) rememberLike(current);
  mark({
    saved: !record(current).saved,
    total: parts.length || current.size || 0,
    status: record(current).saved ? "" : record(current).status,
  });
  setupTools(current);
  $("#save").textContent = record(current).saved ? "已收藏" : "收藏";
};
function clean() {
  sampleActivity(true);
  meter = null;
  resetTools();
  clearTimeout(playTimeout);
  clearTimeout(timer);
  ready = false;
  token++;
  engine?.destroy();
  engine = null;
  if (media) {
    media.onpause = null;
    media.pause();
    media.removeAttribute("src");
    media.load();
    media = null;
  }
  blobs.forEach((b) => URL.revokeObjectURL(b));
  blobs = [];
  article.replaceChildren();
  message.replaceChildren();
  player.replaceChildren();
  $("#episodes").replaceChildren();
  $("#work progress").value = 0;
  main.scrollTop = 0;
}
function failure(err) {
  room.reset(current);
  message.replaceChildren(
    make("span", err),
    button("重试", () => loadSource(index, record(current).pos || 0)),
  );
  if (current?.kind === "anime") {
    watch.tab("roads");
    return;
  }
  if (route.options.length > 1)
    message.append(
      button("切换来源", () => {
        route.selectedIndex = (route.selectedIndex + 1) % route.options.length;
        route.onchange();
      }),
    );
}
const routeRequests = new Map();
async function routeFile(item) {
  if (item.episodeRoutes) return item.episodeRoutes;
  if (item.index == null || !item.sources.some((n) => routeNames.includes(n)))
    return [];
  const path = "/library/routes-" + (item.index % 96) + ".json";
  if (!routeRequests.has(path)) {
    const pending = json(path + "?v=" + edition, AbortSignal.timeout(4500))
      .catch(() => json(path, AbortSignal.timeout(7000)))
      .finally(() => routeRequests.delete(path));
    routeRequests.set(path, pending);
  }
  return (await routeRequests.get(path))[item.index];
}
async function loadSource(n, pos = 0, switching = false, manual = false, seek) {
  clean();
  const serial = token;
  activeSource = route.value;
  gaps = new Map();
  $("#read-state").hidden = true;
  credits();
  message.textContent = "加载目录中…";
  parts = [];
  chapter.replaceChildren();
  $("#next").disabled = $("#prev").disabled = true;
  try {
    const item = current;
    let items =
      item.kind === "anime"
        ? roads.find((r) => r.name === activeSource)?.parts
        : item.custom.get(activeSource) || item.parts;
    const web = item.web && item.name === activeSource;
    $("#settings").hidden = item.kind !== "book" || !!web;
    if (item.complete && activeSource === item.name) {
      items = item.parts ||= await json(item.volume);
    } else if (item.pg && activeSource === item.name) {
      if (item.volume) items = await json(item.volume);
      else if (!items) {
        const response = await resource(bookEndpoint(item, activeSource));
        const text = await response.text();
        if (!text.includes("PROJECT GUTENBERG")) throw Error();
        items = splitText(text);
      }
    } else if (web && item.narou) {
      items = Array.from({ length: item.size }, (_, i) => ({
        title: "第 " + (i + 1) + " 话",
        href: item.page + (i + 1) + "/",
      }));
    } else if (web && item.native) {
      items = await json("/library/" + item.web.replace("web-", "text-"));
    } else if (web) {
      items = (await json(directoryPath(item))).map(([title, href]) => ({
        title,
        href,
      }));
    } else if (item.volume && ["古典原典", "插图原典"].includes(activeSource)) {
      items = await json(item.volume);
    } else if (activeSource === "语料库") {
      items = splitText(
        await (await resource(bookEndpoint(item, activeSource))).text(),
      );
    } else if (activeSource === "青空文库" || activeSource === "青空文库 CDN") {
      const res = await resource(bookEndpoint(item, activeSource));
      const text = new TextDecoder("shift_jis").decode(await res.arrayBuffer());
      items = [
        {
          title: item.title,
          blocks: [
            text
              .replace(/［＃[^］]+］/g, "")
              .replace(/《[^》]*》/g, "")
              .replaceAll("｜", ""),
          ],
        },
      ];
    }
    if (serial !== token) return;
    if (!items?.length) throw Error();
    parts = items;
    if (item.kind === "book") {
      gaps = chapterGaps(parts);
      showReadState();
      $("#connections").hidden = false;
      options(
        chapter,
        parts.map((p, i) => [i, (gaps.has(i) ? "⚠ " : "") + p.title]),
      );
    }
    const matched = seek ? locate(parts, seek.title) : -1;
    await select(
      matched >= 0 ? matched : Math.min(n, parts.length - 1),
      matched >= 0 ? seek.pos : pos,
      switching,
      manual,
    );
    if (seek && ready && item === current && parts === items) {
      if (matched >= 0 && seek.anchor?.length >= 8) {
        const line = [...article.querySelectorAll("p")].find((p) =>
          p.textContent.includes(seek.anchor),
        );
        if (line)
          main.scrollTop +=
            line.getBoundingClientRect().top -
            main.getBoundingClientRect().top -
            16;
      }
      $("#read-state").append(
        make(
          "span",
          matched < 0
            ? "同章不确定，已沿用本版进度"
            : seek.reason || "已对齐同章",
        ),
      );
    }
  } catch {
    if (serial === token) {
      if (current.kind === "book") {
        immerse(false);
        showReadState(navigator.onLine ? "来源失效" : "当前离线");
      }
      failure("目录暂时不可用，请重试或换源。");
      if (current?.serial)
        message.append(link("查看原站目录 ↗", current.page));
    }
  }
}
function progress() {
  return current?.kind === "anime"
    ? (media?.currentTime ?? record(current).pos ?? 0)
    : main.scrollTop / Math.max(1, main.scrollHeight - main.clientHeight);
}
function saveProgress() {
  if (!ready || !work.open) return;
  const pos = progress();
  if (!media || !parts[index]) {
    if (current.kind === "book") mark({ pos: Math.max(0, Math.min(1, pos)) });
    return;
  }
  const watched =
    media.ended ||
    (media.duration > 0 &&
      media.duration - pos <= Math.min(media.duration * 0.04, 30));
  mark({
    pos: watched ? 0 : pos,
    duration: Number.isFinite(media.duration) ? media.duration : 0,
    episodeLog: updateEpisodeLog(
      record(current).episodeLog,
      parts[index].title,
      pos,
      watched,
    ),
  });
}
function switchRoad(name, n) {
  const target = roads.find((r) => r.name === name);
  if (!target || n < 0 || !target.parts[n]) return;
  if (name === activeSource && ready && parts === target.parts) {
    watch.tab("episodes");
    return;
  }
  const pos =
    media && ready
      ? progress()
      : record(current).pos ||
        Math.max(
          0,
          record(current).episodeLog?.[episodeKey(target.parts[n].title)] || 0,
        );
  saveProgress();
  route.value = name;
  void loadSource(n, target.kind === "direct" ? pos : 0, false, true);
}
route.onchange = () => {
  const seek =
    current.kind === "book" && parts[index]
      ? {
          title: parts[index].title,
          anchor: paragraph(),
          pos: ready ? progress() : 0,
        }
      : null;
  saveProgress();
  loadSource(
    seek ? 0 : index,
    seek ? 0 : ready ? progress() : record(current).pos || 0,
    false,
    true,
    seek,
  );
};
chapter.onchange = () => select(+chapter.value);
$("#prev").onclick = () => select(index - 1);
$("#next").onclick = () => select(index + 1);
$("#top").onclick = () => {
  if (current.kind === "anime") return toggleWide();
  immerse(false);
  main.scrollTop = 0;
  chapter.focus();
};
function updateProgress() {
  if (!ready) return;
  const p = Math.max(0, Math.min(1, progress()));
  $("#work progress").value = p;
  if (meter)
    meter.textContent =
      "全书约 " +
      Math.floor((100 * (index + p)) / parts.length) +
      "% · 本章" +
      (p > 0.995
        ? "已读完"
        : "约剩 " +
          Math.max(1, Math.ceil((textSize * (1 - p)) / 450)) +
          " 分钟");
}
let timer;
main.onscroll = () => {
  if (current?.kind === "book" && ready) {
    updateProgress();
    clearTimeout(timer);
    timer = setTimeout(saveProgress, 350);
  }
};
window.addEventListener("pagehide", saveProgress);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});
work.querySelector("[data-close]").onclick = () => {
  saveProgress();
  work.close();
};
work.oncancel = (e) => {
  if (room.exit()) {
    e.preventDefault();
    return;
  }
  saveProgress();
};
work.onclose = () => {
  checking++;
  stopWatchReviews?.();
  $("#replies").replaceChildren();
  $("#discuss").ontoggle = null;
  clearTimeout(timer);
  clean();
  room.reset(null);
  work.classList.remove("wide", "cinema", "immersed");
  roads = [];
  parts = [];
  checkedRoutes = [];
  current = null;
  search();
};
let playTimeout,
  checkedRoutes = [],
  attempted = new Set(),
  checking = 0;
const connectionPanel = $("#connections");
const resultList = $("#connection-results");
function statusRow(name, check) {
  const row = make("li", name + " · 检测中…");
  resultList.append(row);
  return check.then((result) => {
    const label = {
      ok: result.latency + " ms · 已响应",
      failed: "请求失败",
      opaque: "可连接 · 正文需在原站确认",
      unknown: "暂无法确认",
    }[result.status];
    row.textContent = name + " · " + label;
    return result;
  });
}
function routeScore(c) {
  const h = health[c.name];
  const penalty = Date.now() - h?.failedAt < 300000 ? 6000 : 0;
  const bonus = Date.now() - h?.playedAt < 1800000 ? 300 : 0;
  return (
    quality(c.name, c.result?.latency ?? 1500) +
    penalty -
    bonus -
    (c.name === activeSource ? 100 : 0)
  );
}
async function inspectRoutes(item, title, fresh = false, pos = 0) {
  const generation = ++checking;
  checkedRoutes = roads
    .map(({ name, kind, parts: list }) => {
      if (kind !== "direct") return null;
      const episode = sameEpisode(list, title);
      if (episode < 0) return null;
      const candidate = { name, episode, address: list[episode].url };
      watch.status(name);
      candidate.check = checkStream(candidate.address, { fresh, pos }).then(
        (r) => {
          candidate.result = r;
          if (generation === checking && current === item)
            watch.status(name, {
              ...r,
              quality: Math.round(100 / (1 + quality(name, r.latency) / 1800)),
            });
          if (r.status === "ok") {
            const h = (health[name] ??= {});
            h.ms = r.latency;
            h.at = Date.now();
            store("experience", health);
          }
          return r;
        },
      );
      return candidate;
    })
    .filter(Boolean);
  return checkedRoutes;
}
function inspectBook(part, fresh = false) {
  connectionPanel.hidden = false;
  resultList.replaceChildren();
  const address = part.href || part.url;
  if (address)
    void statusRow(
      activeSource,
      checkEndpoint(address, { fresh, opaque: !!part.href }),
    );
  else resultList.append(make("li", activeSource + " · 正文已加载"));
}
$("#recheck").onclick = () => {
  if (!current || !parts[index]) return;
  if (current.kind === "book") inspectBook(parts[index], true);
  else void inspectRoutes(current, parts[index].title, true).catch(() => {});
};
let selectedEpisode, refreshed;
async function select(n, pos, switching = false, manual = false) {
  if (!parts[n]) return;
  if (
    ready &&
    current.kind === "book" &&
    n === index + 1 &&
    gaps.has(n) &&
    pos == null
  ) {
    const prompt = sheet("章节可能不连续");
    prompt.append(
      make("p", gaps.get(n) + "，下一项为「" + parts[n].title + "」。"),
      button("留在本章", () => panel.close()),
      button("继续阅读", () => {
        panel.close();
        select(n, 0);
      }),
    );
    const missing = /第 (\d+).* ([回章节话])$/.exec(gaps.get(n));
    if (missing)
      void recover(
        "第" + missing[1] + missing[2],
        token,
        prompt,
        "已补读缺章",
        false,
      );
    if (!$("#editions").hidden)
      prompt.append(button("切换版本", chooseEdition));
    return;
  }
  if (ready && (media || current.kind === "book")) saveProgress();
  if (pos == null)
    pos =
      current.kind === "anime"
        ? Math.max(
            0,
            record(current).episodeLog?.[episodeKey(parts[n].title)] || 0,
          )
        : 0;
  clean();
  const serial = token;
  index = n;
  chapter.value = String(n);
  const part = parts[n],
    book = current.kind === "book";
  if (book) $("#immerse").hidden = !work.classList.contains("immersed");
  if (!switching) {
    attempted = new Set();
    refreshed = false;
    selectedEpisode = part.title;
    if (book && part.href) connectionPanel.hidden = true;
    else if (book) inspectBook(part);
  }
  article.hidden = !book;
  player.hidden = book;
  $("#prev").disabled = n === 0;
  $("#next").disabled = n === parts.length - 1;
  $("#prev").textContent = book ? "上一章" : "上一集";
  $("#next").textContent = book ? "下一章" : "下一集";
  message.textContent = book ? "正在排版…" : "正在连接播放源…";
  if (!book)
    mark({
      index: n,
      label: part.title,
      total: parts.length,
      source: activeSource,
      pos,
      at: Date.now(),
    });
  try {
    if (book) {
      const item = current;
      function importChapter(target, append = false) {
        const file = make("input"),
          notice = make("p");
        file.type = "file";
        file.accept = ".html,.htm,.txt";
        file.hidden = true;
        file.onchange = async () => {
          try {
            const f = file.files[0];
            if (!f || f.size > 4e6) throw Error("请选择 4 MB 内的章节");
            const source = await f.text();
            const { savedChapter } = await import("./chapter.js");
            if (token !== serial) return;
            const blocks = /\.txt$/i.test(f.name)
              ? [source.trim()].filter(Boolean)
              : savedChapter(source, part.href);
            if (!blocks.length) throw Error("未找到内容");
            Object.assign(part, {
              blocks: append ? part.blocks.concat(blocks) : blocks,
              partial: false,
              missing: false,
              next: null,
              local: true,
            });
            select(n, pos);
          } catch (e) {
            notice.textContent = e.message;
          }
        };
        target.append(
          button(
            append ? "追加本章剩余内容（HTML / TXT）" : "读取本章 HTML / TXT",
            () => file.click(),
          ),
          file,
          notice,
        );
      }
      if (part.href && !part.blocks) {
        $("#settings").hidden = true;
        article.hidden = true;
        const status = make("div");
        message.replaceChildren(status);
        let closeSource;
        const showSource = () => {
          if (!item.supported || !canFrameChapter(item.page, part.href)) return;
          status.append(
            button("在此阅读原站", () => {
              if (token !== serial) return;
              const frame = make("iframe");
              frame.className = "chapter-source";
              frame.title = item.name + " · " + part.title;
              frame.setAttribute("sandbox", "");
              frame.setAttribute("credentialless", "");
              frame.referrerPolicy = "no-referrer";
              frame.src = part.href;
              status.hidden = true;
              const panel = make("div");
              closeSource = button("关闭原站", () => {
                panel.remove();
                closeSource = null;
                status.hidden = false;
                if (part.blocks && token === serial) select(n, pos);
              });
              panel.append(
                make("span", item.name + " · 原站页面"),
                link("在新窗口打开 ↗", part.href),
                closeSource,
                frame,
              );
              message.append(panel);
              frame.scrollIntoView({ block: "nearest" });
            }),
          );
        };
        try {
          if (!item.supported) throw Error("external");
          status.textContent = "正在提取本章正文和插画…";
          showSource();
          const id = item.web.match(/^web-(\d+)\.json$/)[1];
          const data = await fetchChapter(
            id,
            n,
            part.href,
            item.serial && !item.narou ? () => json(directoryPath(item)) : null,
          );
          if (token !== serial) return;
          Object.assign(part, data);
          // A late response must not replace the page the reader chose.
          if (closeSource) {
            closeSource.textContent = "切回排版阅读";
            return;
          }
        } catch (e) {
          if (token !== serial) return;
          part.unreadable = true;
          immerse(false);
          showReadState();
          const blocked = ["refused", "restricted", "external"].includes(
            e.message,
          );
          status.replaceChildren(
            make(
              "p",
              e.message === "timeout"
                ? "书源响应超时，已保留上次阅读进度。"
                : e.message === "refused"
                  ? "原站拒绝了自动提取，可直接打开原站阅读。"
                  : blocked
                    ? "此章节需在原站阅读，也可以导入已保存的章节。"
                    : "本章暂时读取失败，已保留上次阅读进度。",
            ),
          );
          if (!closeSource)
            void recover(
              part.title,
              serial,
              status,
              "当前源不可用，已匹配站内全文",
              !manual && !closeSource,
            );
          if (e.message !== "restricted") showSource();
          if (!$("#local-edition").hidden)
            status.append(button("改读站内全文", $("#local-edition").onclick));
          if (!$("#editions").hidden)
            status.append(button("切换版本", chooseEdition));
          if (!blocked) status.append(button("重新提取", () => select(n, pos)));
          importChapter(status);
          status.append(
            link("原站本章 ↗", part.href),
            link("完整目录 ↗", item.page),
          );
          return;
        }
      }
      article.hidden = false;
      $("#settings").hidden = false;
      if (current.web || activeSource === "插图原典")
        tools.append(link("来源 ↗", part.href || current.page));
      const illustrations = parts.flatMap((p, j) =>
        illustrated.test(p.title) ? [j] : [],
      );
      if (illustrations.length) {
        const picker = make("select");
        picker.ariaLabel = "插画目录";
        options(picker, [
          ["", "插画目录 · " + illustrations.length + " 组"],
          ...illustrations.map((j, k) => [
            String(j),
            "第 " + (k + 1) + " 组 · " + parts[j].title,
          ]),
        ]);
        picker.onchange = () => {
          if (picker.value !== "") select(+picker.value);
        };
        tools.append(picker);
        if (illustrations.includes(n) && parts[n + 1])
          tools.append(button("读正文 →", () => select(n + 1)));
      }
      const blocks = part.blocks || [await (await resource(part.url)).text()];
      if (serial !== token) return;
      if (
        !blocks.some((b) =>
          typeof b === "string" ? b.trim() : b.image || b.bytes,
        )
      )
        throw Error("empty");
      const warning = qualityWarning(
        blocks,
        parts[n - 1]?.blocks,
        part.partial,
      );
      if (warning) {
        const tip = make("aside", warning + " · ");
        article.append(tip);
        void recover(part.title, serial, tip, "已换至站内完整章节", false);
      }
      part.unreadable = false;
      part.loaded = true;
      showReadState();
      $("#immerse").hidden = false;
      message.textContent = "";
      mark({
        index: n,
        label: part.title,
        total: parts.length,
        source: activeSource,
        pos,
        at: Date.now(),
      });
      article.append(make("h2", part.title));
      let firstImage = true;
      if (
        part.href &&
        (part.missing ||
          (illustrations.includes(n) &&
            !blocks.some((b) => b.image || b.bytes)))
      ) {
        article.append(
          make(
            "p",
            blocks.some((b) => b.image || b.bytes)
              ? "部分插画未能提取，已保留可用内容。"
              : "来源没有返回可显示的插画。",
          ),
          ...(part.local
            ? []
            : [
                button("重新提取插画", async (e) => {
                  const btn = e.currentTarget;
                  btn.disabled = true;
                  try {
                    const data = await fetchChapter(
                      item.web.slice(4, -5),
                      n,
                      part.href,
                      item.serial && !item.narou
                        ? () => json(directoryPath(item))
                        : null,
                    );
                    if (serial !== token) return;
                    if (
                      !data.blocks.some((b) => b.image) ||
                      (data.partial &&
                        (!part.partial || data.blocks.length < blocks.length))
                    )
                      throw Error();
                    const local = blocks.filter((b) => b.localImage);
                    Object.assign(part, data, {
                      blocks: data.blocks.concat(local),
                    });
                    select(n, progress());
                  } catch {
                    btn.textContent = "未获取到插画，稍后重试";
                    btn.disabled = false;
                  }
                }),
              ]),
          link("查看原章插画 ↗", part.href),
        );
        importChapter(article);
      }
      if (part.href && illustrations.includes(n)) {
        const images = make("input");
        images.type = "file";
        images.multiple = true;
        images.hidden = true;
        images.accept = "image/png,image/jpeg,image/webp,image/avif";
        images.onchange = () => {
          const files = [...images.files].filter((f) =>
            /^image\/(png|jpeg|webp|avif)$/.test(f.type),
          );
          if (!files.length || token !== serial) return;
          part.blocks = [
            ...blocks.filter((b) => !b.localImage),
            ...files.map((f) => ({ bytes: f, mime: f.type, localImage: true })),
          ];
          select(n, pos);
        };
        tools.append(
          button("添加本地插画（本次阅读）", () => images.click()),
          images,
        );
      }
      const failedImages = new Map();
      const imageNotice = make("aside");
      const imageCount = make("span");
      imageNotice.append(
        imageCount,
        button("重试未加载的插画", () => {
          const retries = [...failedImages.values()];
          failedImages.clear();
          imageNotice.remove();
          for (const retry of retries) retry();
        }),
      );
      if (part.href) imageNotice.append(link("原章查看 ↗", part.href));
      for (const b of blocks) {
        if (typeof b === "string") {
          for (const line of b.split(/\r?\n/))
            if (line.trim()) article.append(make("p", line.trim()));
        } else {
          const fig = make("figure"),
            img = make("img");
          img.loading = firstImage ? "eager" : "lazy";
          img.decoding = "async";
          if (b.bytes) {
            img.src = URL.createObjectURL(
              new Blob([b.bytes], { type: b.mime }),
            );
            blobs.push(img.src);
          } else img.src = url(b.image);
          img.alt = b.caption || "章节插图";
          img.tabIndex = 0;
          firstImage = false;
          img.onclick = () => {
            $("#zoom img").src = img.src;
            $("#zoom").showModal();
          };
          img.onkeydown = (e) => {
            if (e.key === "Enter") img.click();
          };
          img.onerror = () => {
            if (serial !== token) return;
            if (b.fallback && img.src !== url(b.fallback)) {
              img.src = url(b.fallback);
              return;
            }
            fig.hidden = true;
            failedImages.set(fig, () => {
              fig.hidden = false;
              img.src = b.bytes ? img.src : url(b.image);
            });
            imageCount.textContent =
              failedImages.size + " 张插画暂时无法加载。";
            if (!imageNotice.isConnected) fig.before(imageNotice);
          };
          fig.append(img);
          if (b.caption) fig.append(make("figcaption", b.caption));
          article.append(fig);
        }
      }
      if (part.partial) {
        const warning = make("aside");
        warning.append(
          make(
            "p",
            "本章仅加载了部分正文。" +
              (["restricted", "refused"].includes(part.reason)
                ? "来源限制了后续分页。"
                : part.reason === "budget"
                  ? "可从断点继续加载。"
                  : "后续分页暂时无法读取。"),
          ),
        );
        if (part.next) warning.append(link("从缺失页续读 ↗", part.next));
        if (!["restricted", "refused"].includes(part.reason))
          warning.append(
            button(
              part.reason === "budget" ? "继续加载本章" : "重试后续分页",
              async (e) => {
                const btn = e.currentTarget;
                btn.disabled = true;
                try {
                  const data = await fetchChapter(
                    item.web.slice(4, -5),
                    n,
                    part.href,
                    item.serial && !item.narou
                      ? () => json(directoryPath(item))
                      : null,
                    fetch,
                    part.next ? part : null,
                  );
                  if (token !== serial) return;
                  if (data.partial && data.blocks.length <= blocks.length)
                    throw Error();
                  Object.assign(part, data);
                  select(n, progress());
                } catch {
                  btn.textContent = "暂未恢复，点此重试";
                  btn.disabled = false;
                }
              },
            ),
          );
        importChapter(warning, true);
        importChapter(warning);
        article.append(warning);
      }
      article.append(
        n < parts.length - 1
          ? button("继续下一章 →", () => select(n + 1))
          : make(
              "small",
              part.partial
                ? "本章未完"
                : current.complete
                  ? "—　全文完　—"
                  : "—　已到目录末尾　—",
            ),
      );
      if (pos) {
        await Promise.all(
          [...article.querySelectorAll("img")].map((img) => {
            img.loading = "eager";
            return img.decode().catch(() => {});
          }),
        );
        if (serial !== token) return;
        main.scrollTop = pos * (main.scrollHeight - main.clientHeight);
      }
      ready = true;
      lastInput = Date.now();
      sampleActivity();
      readerTools(n);
      textSize = article.textContent.length;
      meter = make("small");
      meter.style.whiteSpace = "nowrap";
      tools.prepend(meter);
      updateProgress();
    } else {
      watch.render(roads, activeSource, n, record(current));
      const checks = inspectRoutes(current, selectedEpisode, false, pos).catch(
        () => [],
      );
      $("#extras").hidden = !!part.frame;
      if (part.frame) {
        const frame = make("iframe");
        frame.title = current.title + " · " + part.title + " · " + activeSource;
        frame.sandbox = "allow-scripts allow-same-origin allow-presentation";
        frame.allow = "fullscreen; picture-in-picture";
        frame.referrerPolicy =
          activeSource === "YouTube"
            ? "strict-origin-when-cross-origin"
            : "no-referrer";
        // Cross-origin players expose the episode opened, never its playback time.
        frame.addEventListener(
          "load",
          () => {
            if (serial !== token || !frame.isConnected || !current) return;
            addActivity(stats, new Date(), activityItem(), n, 0, 1);
            store("stats", stats);
          },
          { once: true },
        );
        frame.src = part.frame;
        player.append(frame);
        room.available();
        message.replaceChildren(
          make("span", activeSource + " 内嵌播放 · 仅记录集数"),
          button("切换线路", () => watch.tab("roads")),
        );
        ready = true;
        return;
      }
      const pool = await checks;
      if (serial !== token) return;
      if (!manual && !switching && pool.length > 1) {
        message.textContent = "正在检测本集播放列表和视频分片…";
        const best = await bestStream(pool, routeScore);
        if (serial !== token) return;
        if (best && best.name !== activeSource) {
          route.value = best.name;
          return loadSource(best.episode, pos, true);
        }
      }
      attempted.add(part.url);
      message.textContent = "正在连接 " + activeSource + "…";
      const video = (media = make("video"));
      video.controls = true;
      video.playsInline = true;
      video.preload = "auto";
      player.append(video);
      room.available();
      videoTools(video);
      attachGestures(video, tools, make);
      let switchingNow = false;
      const failed = async () => {
        if (serial !== token || switchingNow) return;
        switchingNow = true;
        experience(activeSource, "errors");
        clearTimeout(playTimeout);
        const offset = ready ? video.currentTime : pos;
        message.textContent = "线路异常，正在寻找同一集的备用线路…";
        const available = (rows) =>
          rows.filter(
            (c) => !attempted.has(c.address) && c.result?.status !== "failed",
          );
        let candidates = available(pool);
        let next = await bestStream(candidates, routeScore, 1100);
        if (serial !== token) return;
        if (!next || next.result?.status === "failed") {
          next = null;
          if (
            !refreshed &&
            lookupKey(current) &&
            routeNames.some((n) => !off.has(n))
          ) {
            refreshed = true;
            message.textContent = "正在查找本集的更新线路…";
            const item = current;
            const rows = await refreshProgram(item).catch(() => null);
            if (serial !== token) return;
            if (rows) {
              const updated = await getRoads(item);
              if (serial !== token) return;
              // Keep the current episode list intact for retry and manual switching.
              for (const r of updated) {
                if (r.kind !== "direct") continue;
                const ep = sameEpisode(r.parts, selectedEpisode);
                if (
                  ep < 0 ||
                  attempted.has(r.parts[ep].url) ||
                  pool.some((c) => c.address === r.parts[ep].url)
                )
                  continue;
                const i = roads.findIndex((old) => old.name === r.name);
                if (i < 0) roads.push(r);
                else roads[i] = r;
              }
              setRoads(roads);
              route.value = activeSource;
              const fresh = await inspectRoutes(
                item,
                selectedEpisode,
                false,
                offset,
              );
              next = await bestStream(available(fresh), routeScore, 1500);
              if (serial !== token) return;
            }
          }
        }
        if (!next || next.result?.status === "failed") {
          if (ready) saveProgress();
          clean();
          work.classList.remove("wide");
          $("#top").textContent = "收起选集";
          watch.render(roads, activeSource, n, record(current));
          for (const c of checkedRoutes) watch.status(c.name, c.result);
          return failure("本集直连线路均未能播放，可重试或手动选源。");
        }
        route.value = next.name;
        void loadSource(next.episode, offset, true);
      };
      playTimeout = setTimeout(failed, pool.length > 1 ? 8500 : 14000);
      video.onplaying = () => {
        if (serial === token && !switchingNow) {
          sampleActivity();
          if (!video.videoWidth) return;
          clearTimeout(playTimeout);
          message.replaceChildren();
          if (!video.dataset.started) {
            video.dataset.started = "1";
            experience(activeSource, "plays");
          }
        }
      };
      video.onwaiting = () => {
        if (serial === token) sampleActivity(true);
        if (
          serial === token &&
          !switchingNow &&
          !video.paused &&
          video.dataset.started
        ) {
          clearTimeout(playTimeout);
          if (video.dataset.started && !video.seeking)
            experience(activeSource, "waits");
          playTimeout = setTimeout(failed, pool.length > 1 ? 8500 : 14000);
        }
      };
      video.onloadedmetadata = () => {
        if (serial !== token) return;
        if (switchingNow) return;
        if (video.paused) clearTimeout(playTimeout);
        if (!message.querySelector("button")) message.textContent = "";
        const start = pos || record(current).intro || 0;
        if (start && start < video.duration - 3) video.currentTime = start;
        ready = true;
      };
      let lastSaved = pos;
      video.ontimeupdate = () => {
        if (
          serial === token &&
          ready &&
          playerPrefs.autoNext !== false &&
          record(current).outro &&
          video.duration > record(current).outro + 30 &&
          video.duration - video.currentTime <= record(current).outro &&
          parts[n + 1]
        ) {
          mark({
            pos: 0,
            episodeLog: updateEpisodeLog(
              record(current).episodeLog,
              part.title,
              0,
              true,
            ),
          });
          ready = false;
          void select(n + 1);
          return;
        }
        if (
          serial === token &&
          ready &&
          Math.abs(video.currentTime - lastSaved) > 4
        ) {
          lastSaved = video.currentTime;
          saveProgress();
        }
      };
      video.onpause = () => {
        if (serial === token) {
          sampleActivity(true);
          if (ready) clearTimeout(playTimeout);
          saveProgress();
        }
      };
      video.onended = () => {
        if (serial !== token) return;
        saveProgress();
        if (playerPrefs.autoNext !== false && parts[n + 1]) void select(n + 1);
      };
      video.onerror = failed;
      const src = url(part.url);
      if (
        /\.m3u8($|[?#])/i.test(src) &&
        (!video.canPlayType("application/vnd.apple.mpegurl") ||
          (["红牛", "最大", "无尽", "魔都"].includes(activeSource) &&
            window.MediaSource?.isTypeSupported(
              'video/mp4; codecs="avc1.42E01E"',
            )))
      ) {
        const { default: Hls } = await import("hls.js/dist/hls.light.mjs");
        if (serial !== token) return;
        if (!Hls.isSupported()) return failed();
        const h = (engine = new Hls({
          maxBufferLength: bufferPlan(navigator.connection),
          enableWorker: true,
          capLevelToPlayerSize: true,
          startLevel: 0,
        }));
        let recovered = false;
        h.on(Hls.Events.ERROR, (_, e) => {
          if (!e.fatal || serial !== token || engine !== h) return;
          if (!recovered && e.type === Hls.ErrorTypes.MEDIA_ERROR) {
            recovered = true;
            h.recoverMediaError();
            return;
          }
          failed();
        });
        h.loadSource(src);
        h.attachMedia(video);
      } else video.src = src;
      video.play().catch((error) => {
        if (serial !== token || error.name !== "NotAllowedError") return;
        clearTimeout(playTimeout);
        message.replaceChildren(
          button("点击播放", () => video.play().catch(failed)),
        );
      });
    }
  } catch {
    if (serial === token) {
      if (book) {
        part.unreadable = true;
        immerse(false);
        showReadState();
      }
      failure("内容加载失败，请检查来源或切换线路。");
      if (book)
        void recover(part.title, serial, message, "已换至站内完整章节", true);
    }
  }
}
function apply() {
  work.dataset.paper = style.paper;
  for (const prop of ["--paper", "--text", "--soft", "--rose"])
    work.style.removeProperty(prop);
  if (style.paper === "tint" && /^#[a-f0-9]{6}$/i.test(style.tint)) {
    const [r, g, b] = style.tint
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16));
    const dark = r * 299 + g * 587 + b * 114 < 140000;
    work.style.setProperty("--paper", style.tint);
    work.style.setProperty("--text", dark ? "#fff" : "#211620");
    work.style.setProperty("--soft", "var(--text)");
    work.style.setProperty("--rose", "var(--text)");
  }
  for (const [k, v] of Object.entries({
    size: style.size + "px",
    measure: style.measure + "px",
    leading: style.leading / 10,
    font: style.font,
  }))
    work.style.setProperty("--" + k, v);
  document
    .querySelectorAll("[data-paper]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.paper === style.paper)),
    );
  store("style", style);
}
for (let k of ["size", "measure", "leading", "font"]) {
  const el = $("#" + k);
  el.value = style[k];
  el.oninput = () => {
    const p = progress();
    style[k] = el.value;
    apply();
    main.scrollTop = p * (main.scrollHeight - main.clientHeight);
  };
}
document.querySelectorAll("[data-paper]").forEach(
  (b) =>
    (b.onclick = () => {
      style.paper = b.dataset.paper;
      apply();
    }),
);
$("#paper-tint").value = style.tint || "#fff0f5";
$("#paper-tint").oninput = (e) => {
  style.paper = "tint";
  style.tint = e.target.value;
  apply();
};
$("#settings").onclick = () => prefs.showModal();
apply();

// Resolve only cards actually viewed. An unavailable rating never blocks reading or playback.
const observers = new Set(),
  scores = new Map();
const ratingLanes = Array.from({ length: 3 }, () => Promise.resolve());
let ratingIndex = 0;
function rateCard(item, card) {
  const observer = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    observers.delete(observer);
    const lane = ratingIndex++ % ratingLanes.length;
    ratingLanes[lane] = ratingLanes[lane]
      .then(async () => {
        if (!card.isConnected || item.score) return;
        let v = scores.get(item.id);
        if (!scores.has(item.id)) {
          await new Promise((resolve) => setTimeout(resolve, 180));
          if (!card.isConnected) return;
          try {
            const j = await subjectInfo(item.id);
            if (!j) return;
            if (j.rating?.total && j.date?.startsWith(item.year)) v = j.rating;
          } catch {}
          scores.set(item.id, v);
        }
        if (!v) return;
        item.count = v.total;
        item.score = v.score;
        card.querySelector("b").textContent = "★ " + v.score.toFixed(1);
        card.querySelector("strong + span").textContent =
          item.year +
          " · " +
          item.size +
          " 集 · " +
          v.total.toLocaleString() +
          " 人评分";
      })
      .catch(() => {});
  });
  observers.add(observer);
  observer.observe(card);
}
let stopWatchReviews;
function discussion(item) {
  stopWatchReviews?.();
  const box = $("#discuss"),
    pane = $("#replies");
  pane.replaceChildren();
  box.ontoggle = null;
  box.hidden = item.kind !== "anime" || !item.id;
  box.open = false;
  if (box.hidden) return;
  box.ontoggle = () => {
    if (box.open && current === item && work.open && !pane.hasChildNodes()) {
      pane.append(make("p", "Bangumi 短评 · 可能含剧透"));
      const list = make("div");
      pane.append(list);
      stopWatchReviews = showReviews(list, item.id);
    }
  };
}

let shelfFilter = "",
  schedule = [],
  day = chinaDay();
const panel = $("#panel"),
  tools = $("#media-tools"),
  states = ["想看", "在看", "看过", "搁置", "弃番"],
  reading = ["想读", "在读", "读完", "搁置", "弃读"];
function sheet(title) {
  $("#panel h2").textContent = title;
  const body = $("#panel-body");
  body.replaceChildren();
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  return body;
}
const linePrefs = read("calendar-options", {
  order: "count",
  dropped: false,
  done: false,
});
$("#tune").onclick = () => $("#timeline").showModal();
for (const [selector, mode] of [
  ["#playable", "any"],
  ["#direct-only", "direct"],
]) {
  $(selector).onclick = () => {
    linePrefs.sourceMode = linePrefs.sourceMode === mode ? "" : mode;
    store("calendar-options", linePrefs);
    renderCalendar(key($("#q").value));
  };
}
for (const el of document.querySelectorAll("#timeline input")) {
  el.checked =
    el.type === "radio" ? el.value === linePrefs.order : !!linePrefs[el.name];
  el.onchange = () => {
    linePrefs[el.name] = el.type === "radio" ? el.value : el.checked;
    store("calendar-options", linePrefs);
    renderCalendar(key($("#q").value));
  };
}
function programItem(id, title, data) {
  return {
    ...data,
    kind: "anime",
    recordKey: "anime:bgm:" + id,
    key: key(title + (data.original || "")),
    id,
    title,
    year: data.date?.slice(0, 4),
    sources: [],
    tags: [],
    custom: new Map(),
  };
}
function attachRoutes(item, rows) {
  item.episodeRoutes = rows;
  item.sources = [...new Set([...rows.map(([n]) => n), ...item.sources])];
  item.size = Math.max(item.size || 0, rows[0]?.[1]?.length || 0);
}
function lookupKey(item) {
  return broadcasts.has(item.id) ? item.id : catalogKey(item);
}
async function refreshProgram(item) {
  const id = lookupKey(item);
  if (!id) throw Error("未知条目");
  const [results, saved] = await Promise.all([
    json("/library/api/read/airing/" + id, AbortSignal.timeout(8500)),
    routeFile(item).catch(() => null),
  ]);
  if (!Array.isArray(results)) throw Error("查询失败");
  const names = routeNames.filter((n) => !off.has(n));
  const checked = results.filter(([n]) => names.includes(n));
  const routes = combineRoutes(saved, checked, names);
  if (routes.length) {
    attachRoutes(item, routes);
    foundRoutes.set(id, routes);
    if (!catalog.includes(item)) await merge(false);
    else if (tab === "calendar") renderCalendar(key($("#q").value));
  }
  return checked;
}
function renderCalendar(term) {
  const week = $("#week"),
    daily = $("#daily"),
    today = chinaDay();
  week.replaceChildren();
  releaseArt(daily);
  daily.replaceChildren();
  if (!schedule.length) return;
  const find = lookupAiring;
  for (let i = 0; i < 7; i++) {
    const label = "一二三四五六日"[i];
    const b = make("button", "周" + label);
    if (i === today) b.append(make("small", "今"));
    b.setAttribute("aria-pressed", String(!term && i === day));
    b.ariaLabel = "星期" + label + (i === today ? " 今天" : "");
    b.onclick = () => {
      day = i;
      $("#q").value = "";
      renderCalendar("");
    };
    week.append(b);
  }
  const days = term
    ? schedule.flat().filter(([id, name, data]) => {
        const item = find(id, name, data);
        return (
          namesFor(id, name, data).some((t) =>
            releaseKey(t).includes(releaseKey(term)),
          ) || item?.release?.includes(releaseKey(term))
        );
      })
    : schedule[day];
  const all = orderDay(days, linePrefs, (id, title, data) =>
    record(find(id, title, data) || programItem(id, title, data)),
  ).map((row) => {
    const item = find(row.id, row.title, row.data);
    const available = item ? sourcesFor(item).filter((n) => !off.has(n)) : [];
    const direct = available.filter((n) => !siteNames.includes(n));
    const label = direct.length
      ? direct.length + " 条线路 · " + item.size + " 集"
      : available.length
        ? available.includes("DM84")
          ? "DM84 · 内嵌播放"
          : available.join(" / ") + " · 原站"
        : row.data.official
          ? "官方视频 · YouTube"
          : item && sourcesFor(item).length
            ? "播放源已关闭"
            : "可查源";
    return {
      ...row,
      item,
      label,
      rank: direct.length
        ? 3
        : available.length
          ? 2
          : row.data.official
            ? 1
            : 0,
    };
  });
  const rows =
    linePrefs.sourceMode === "direct"
      ? all.filter((r) => r.rank === 3)
      : linePrefs.sourceMode === "any"
        ? all.filter((r) => r.rank > 0)
        : all;
  $("#playable").setAttribute(
    "aria-pressed",
    String(linePrefs.sourceMode === "any"),
  );
  $("#direct-only").setAttribute(
    "aria-pressed",
    String(linePrefs.sourceMode === "direct"),
  );
  $("#availability span").textContent =
    "站内线路 " +
    all.filter((r) => r.rank === 3).length +
    " 部 · 其他入口 " +
    all.filter((r) => r.rank === 1 || r.rank === 2).length +
    " 部";
  const date = new Date(Date.now() + 28800000);
  $("#library-title").textContent =
    date.getUTCFullYear() +
    "年" +
    "冬春夏秋"[Math.floor(date.getUTCMonth() / 3)] +
    "季新番";
  $("#stats").textContent =
    (term ? "本周匹配 " : "放送日历 · ") + rows.length + " 部";
  if (!rows.length)
    daily.append(make("p", "没有匹配的番剧，试试其他日期或筛选条件。"));
  for (const { id, title, data, item, label, rank } of rows) {
    const cover = data.cover || item?.cover;
    const b = button("", () =>
      details(find(id, title, data) || programItem(id, title, data)),
    );
    b.dataset.match = ["missing", "official", "site", "stream"][rank];
    b.dataset.id = id;
    const pic = make("div");
    pic.className = "cal-art";
    const img = make("img");
    loadCover(img, cover, () => {
      img.src = "/library/unannounced.svg";
    });
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";

    pic.append(img);
    const info = make("div"),
      score = data.score || item?.score,
      num = data.count || item?.count;
    info.append(
      make("strong", title),
      make(
        "span",
        [data.eps ? data.eps + " 话" : null, data.date, data.studio]
          .filter(Boolean)
          .join(" / "),
      ),
    );
    const meta = make("div");
    meta.className = "cal-meta";
    meta.append(make("b", score ? "★ " + score.toFixed(1) : "暂无评分"));
    if (data.rank) meta.append(make("span", "#" + data.rank));
    if (num) meta.append(make("span", num.toLocaleString() + " 人评"));
    info.append(make("em", label), meta);
    b.append(pic, info);
    daily.append(b);
  }
}
function setupTools(item) {
  const book = item.kind === "book",
    list = book ? reading : states;
  options($("#track"), [
    ["", book ? "阅读状态" : "追番状态"],
    ...list.map((t) => [t, t]),
  ]);
  $("#track").value = record(item).status || "";
  $("#pick-route").hidden = book;
  $("#marks").hidden = !book;
  $("#extras").hidden = book || !!parts[index]?.frame;
}
$("#track").onchange = (e) => {
  const status = e.target.value;
  mark({ status, saved: !!status || record(current).saved });
  $("#save").textContent = record(current).saved ? "已收藏" : "收藏";
};
$("#about").onclick = () => details(current);
function family(item) {
  const t = key(item.title.replace("（日文网络版）", ""))
    .replace("药师少女的独语", "药屋少女的呢喃")
    .replace("败北女角太多了", "败犬女主太多了");
  return t.replace(
    /第[一二三四五六七八九十\d]+季.*$|(?:新编集版|冰结之绊|雪之回忆)$|到了异世界就拿出真本事.*$/,
    "",
  );
}
function pick(item) {
  return chooseSource(item, {
    names: [
      ...siteNames.filter((n) => counts[n]),
      ...routeNames,
      ...item.sources.filter((n) => !builtin.includes(n)),
    ].filter((n) => !off.has(n)),
    roads: () => getRoads(item),
    links: externalLinks(item, off),
    label: current === item ? parts[index]?.title : record(item).label,
    prefer:
      current === item
        ? activeSource
        : filterSource.value || record(item).source,
    refresh:
      lookupKey(item) && routeNames.some((n) => !off.has(n))
        ? refreshProgram
        : null,
    start(name, list) {
      $("#subject").close();
      if (current === item && parts[index]) {
        const selected = activeSource;
        const match = sameEpisode(
          list.find((r) => r.name === name).parts,
          parts[index].title,
        );
        if (match < 0) {
          watch.tab("roads");
          return;
        }
        setRoads(list);
        route.value = selected;
        switchRoad(name, match);
      } else openWork(item, name);
    },
  });
}
$("#pick-route").onclick = () => pick(current);
async function details(item) {
  if (item.kind === "anime") {
    const actual = catalog.find((i) => identity(i) === identity(item)) || item;
    return showSubject(actual, {
      pick,
      hasProfile: Object.hasOwn(initial.dates, actual.id),
      history: record(actual),
      play() {
        $("#subject").close();
        if (current !== actual) void openWork(actual);
      },
      saved: () => record(actual).saved,
      favorite() {
        const next = !record(actual).saved;
        if (next) rememberLike(actual);
        historyMap[identity(actual)] = {
          ...record(actual),
          saved: next,
          total: actual.size || 0,
          changed: Date.now(),
        };
        store("history", historyMap);
        if (current === actual)
          $("#save").textContent = next ? "已收藏" : "收藏";
        if (next && !catalog.includes(actual)) catalog.push(actual);
        search();
      },
      related: () =>
        catalog
          .filter(
            (i) =>
              i.kind === "anime" &&
              i.id !== actual.id &&
              family(i) === family(actual),
          )
          .sort(
            (a, b) =>
              String(a.date || a.year || "9999").localeCompare(
                String(b.date || b.year || "9999"),
              ) || a.title.localeCompare(b.title, "zh", { numeric: true }),
          ),
      canPlay:
        actual.sources.some((n) => !off.has(n)) ||
        !!(actual.sites?.DM84 && !off.has("DM84")) ||
        !!actual.official?.length,
      hasLinks: externalLinks(actual, off).length > 0,
      canSearch: lookupKey(actual) && routeNames.some((n) => !off.has(n)),
      disabled: lookupKey(actual) && !routeNames.some((n) => !off.has(n)),
      manage() {
        $("#subject").close();
        $("#manage").click();
      },
      visit(id) {
        const i = catalog.find((i) => i.kind === "anime" && i.id === id);
        if (!i) return false;
        details(i);
        return true;
      },
    });
  }
  const body = sheet(item.title),
    anime = item.kind === "anime",
    intro = make("div");
  intro.className = "synopsis";
  if (item.cover) {
    const img = make("img");
    img.loading = "lazy";
    img.decoding = "async";
    img.src = url(item.cover);
    img.alt = "";
    img.onerror = () => img.remove();
    intro.append(img);
  }
  const meta = make("div");
  meta.append(
    make(
      "strong",
      [
        item.author,
        item.year,
        item.score ? "★ " + item.score : null,
        item.size ? item.size + (anime ? " 集" : " 章") : null,
      ]
        .filter(Boolean)
        .join(" · "),
    ),
    make("p", item.tags.filter(Boolean).slice(1, 7).join(" / ")),
    button(
      current === item ? "返回作品" : anime ? "开始观看" : "开始阅读",
      () => {
        panel.close();
        if (current !== item) openWork(item);
      },
    ),
  );
  intro.append(meta);
  body.append(intro);
  const desc = make("p", item.sources.join(" · "));
  body.append(desc);
  if (!anime && item.narou)
    body.append(make("p", item.size + " 话 · 可在线提取，也可打开原站阅读。"));
  else if (!anime && item.web) {
    const info = make("p", "正在读取章节预览…");
    body.append(info);
    json(directoryPath(item))
      .then((rows) => {
        info.textContent =
          "目录预览　" +
          rows
            .slice(0, 3)
            .map((row) => row[0])
            .join(" / ") +
          " …";
      })
      .catch(() => info.remove());
  }
  if (item.page) body.append(link("查看原站简介 ↗", item.page));
  void init("all").then(() => {
    if (!intro.isConnected || !panel.open) return;
    const related = catalog
      .filter(
        (i) =>
          identity(i) !== identity(item) &&
          family(i) === family(item) &&
          i.sources.some((n) => !off.has(n)),
      )
      .sort((a, b) => (a.year || "").localeCompare(b.year || ""));
    if (related.length) {
      body.append(make("h3", "同系列 · 按年份"));
      for (const i of related)
        body.append(
          button(
            (i.kind === "book" ? "原著 / " : i.year + " / ") + i.title,
            () => {
              panel.close();
              openWork(i);
            },
          ),
        );
    }
  });
}

const health = Object.assign(Object.create(null), read("experience", {})),
  playerPrefs = read("player", { speed: 1, alpha: 0.85, seconds: 7 });
const watch = createWatch({
  choose: select,
  switchTo: switchRoad,
  prefs: playerPrefs,
  persist: () => store("player", playerPrefs),
  probe: () => $("#recheck").click(),
  lookup: () => pick(current),
});
function experience(name, k) {
  const h = (health[name] ??= {});
  h[k] = (h[k] || 0) + 1;
  if (k === "errors") h.failedAt = Date.now();
  if (k === "plays") {
    h.playedAt = Date.now();
    delete h.failedAt;
  }
  store("experience", health);
}
function quality(name, ms) {
  const { errors = 0, plays = 0, waits = 0 } = health[name] || {};
  return (
    ms +
    (2000 * errors) / (1 + plays + errors) +
    400 * Math.min(4, waits / (plays + 1))
  );
}
let speechTimer,
  voiceSerial = 0,
  comments = [],
  cursor = 0;
function silence() {
  voiceSerial++;
  clearTimeout(speechTimer);
  window.speechSynthesis?.cancel();
}
function resetTools() {
  silence();
  excerpt = "";
  comments = [];
  cursor = 0;
  tools.replaceChildren();
  $("#turn").replaceChildren();
  delete work.dataset.paging;
}
function setting(box, label, key, min, max, step, object, save) {
  const row = make("label", label),
    input = make("input");
  input.type = "number";
  Object.assign(input, { min, max, step, value: object[key] ?? min });
  input.onchange = () => {
    object[key] = Math.min(max, Math.max(min, Number(input.value) || 0));
    input.value = object[key];
    save(object);
  };
  row.append(input);
  box.append(row);
}
function videoTools(video) {
  const speed = make("select");
  speed.ariaLabel = "播放速度";
  options(
    speed,
    [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3].map((n) => [n, n + "×"]),
  );
  speed.value = playerPrefs.speed;
  speed.onchange = () => {
    video.defaultPlaybackRate =
      video.playbackRate =
      playerPrefs.speed =
        Number(speed.value);
    store("player", playerPrefs);
  };
  speed.onchange();
  const lights = button(
    work.classList.contains("cinema") ? "开灯" : "关灯",
    () => {
      lights.textContent = work.classList.toggle("cinema") ? "开灯" : "关灯";
    },
  );
  tools.append(speed, lights);
  if (document.pictureInPictureEnabled)
    tools.append(
      button("画中画", async (e) => {
        try {
          if (document.pictureInPictureElement)
            await document.exitPictureInPicture();
          else await video.requestPictureInPicture();
        } catch {
          e.target.textContent = "暂不可用";
        }
      }),
    );
  const layer = make("div");
  layer.id = "bullets";
  player.append(layer);
  let request = 0,
    segment = -1,
    qqLink = "",
    serialPart = 0;
  const prefKey =
    identity(current) + "|" + (selectedEpisode || parts[index].title);
  const choices = read("danmaku", {}),
    saved = choices[prefKey] || {};
  let preferred = saved.source || "auto";
  const toggle = button("在线弹幕", () => {
    if (comments.length || toggle.dataset.busy || qqLink) {
      stopOnline();
    } else loadOnline(saved.id || "");
  });
  toggle.id = "online-dm";
  tools.insertBefore(toggle, lights);
  function stopOnline() {
    request++;
    qqLink = "";
    segment = -1;
    serialPart++;
    comments = [];
    cursor = 0;
    layer.replaceChildren();
    delete toggle.dataset.busy;
    toggle.textContent = "在线弹幕";
    playerPrefs.online = false;
    store("player", playerPrefs);
  }
  async function loadOnline(value = saved.id || "", remember = false) {
    const currentRequest = ++request;
    qqLink = "";
    serialPart++;
    toggle.dataset.busy = "1";
    toggle.textContent = "弹幕加载中…";
    const address = parts[index].url;
    try {
      const { onlineComments, videoId, platformId } = await import(
        "./danmaku.js"
      );
      if (media !== video || request !== currentRequest) return;
      const id = value ? platformId(value) : videoId(address);
      const sec = video.currentTime;
      const list = await onlineComments(id, preferred, sec);
      if (media !== video || request !== currentRequest) return;
      comments = list;
      if (remember) {
        saved.id = value ? id : "";
        saved.source = preferred;
        choices[prefKey] = saved;
        const entries = Object.entries(choices);
        store("danmaku", Object.fromEntries(entries.slice(-200)));
      }
      if (
        id.startsWith("https://v.qq.com/") &&
        ["auto", "qq"].includes(preferred)
      ) {
        qqLink = id;
        segment = Math.floor(sec / 30);
      }
      layer.replaceChildren();
      cursor = comments.findIndex((i) => i[0] >= video.currentTime);
      if (cursor < 0) cursor = comments.length;
      toggle.textContent = list.length
        ? "弹幕 " + list.length + " · 关"
        : "暂无弹幕";
      if (current.index != null) {
        playerPrefs.online = true;
        store("player", playerPrefs);
      }
    } catch {
      if (media === video && request === currentRequest)
        toggle.textContent = "弹幕失败 · 重试";
    } finally {
      if (currentRequest === request) delete toggle.dataset.busy;
    }
  }
  if (playerPrefs.online && current.index != null)
    video.addEventListener(
      "playing",
      () => {
        if (!request) loadOnline();
      },
      { once: true },
    );
  video.addEventListener("pause", () => layer.classList.add("paused"));
  video.addEventListener("playing", () => layer.classList.remove("paused"));

  async function readSegment() {
    if (
      !qqLink ||
      media !== video ||
      Math.floor(video.currentTime / 30) === segment
    )
      return;
    segment = Math.floor(video.currentTime / 30);
    const ticket = ++serialPart;
    try {
      const { onlineComments } = await import("./danmaku.js");
      const data = await onlineComments(qqLink, "qq", video.currentTime);
      if (ticket !== serialPart || media !== video) return;
      comments = data;
      cursor = comments.findIndex(([s]) => s >= video.currentTime - 0.25);
      if (cursor < 0) cursor = comments.length;
      toggle.textContent = "腾讯弹幕 · 关";
    } catch {
      if (ticket === serialPart && media === video)
        toggle.textContent = "分段暂不可用";
    }
  }
  video.addEventListener("seeked", () => {
    cursor = comments.findIndex((i) => i[0] >= video.currentTime);
    if (cursor < 0) cursor = comments.length;
    layer.replaceChildren();
  });
  video.addEventListener("timeupdate", () => {
    if (qqLink) void readSegment();
    while (
      cursor < comments.length &&
      comments[cursor][0] <= video.currentTime
    ) {
      const [time, text] = comments[cursor++];
      if (video.currentTime - time > 1 || layer.childElementCount > 20)
        continue;
      const el = make("span", text);
      el.style.top = 6 + (cursor % 6) * 11 + "%";
      el.style.opacity = playerPrefs.alpha;
      el.style.animationDuration = playerPrefs.seconds + "s";
      el.onanimationend = () => el.remove();
      layer.append(el);
    }
  });
  $("#extras").onclick = () => {
    const box = sheet("播放设置"),
      obj = {
        intro: record(current).intro || 0,
        outro: record(current).outro || 0,
      };
    box.append(make("p", "跳过时间按作品保存。两项设为 0 即关闭。"));
    setting(box, "片头秒数", "intro", 0, 600, 1, obj, mark);
    setting(box, "片尾秒数", "outro", 0, 600, 1, obj, mark);
    box.append(
      make("h3", "本集弹幕"),
      make(
        "p",
        '导入有权使用的 JSON 文件，格式为 [[秒数,"文字"]]。左右轻扫快退或快进 10 秒，上下滑动调亮度，双击暂停或播放。',
      ),
    );
    const provider = make("select");
    provider.ariaLabel = "弹幕来源";
    provider.id = "dm-provider";
    options(provider, [
      ["auto", "自动匹配"],
      ["247", "247 看"],
      ["qq", "腾讯视频"],
      ["zxz", "ZXZ 公共弹幕库"],
    ]);
    provider.value = preferred;
    const idInput = make("input");
    idInput.value = saved.id || "";
    idInput.placeholder = "本集的腾讯视频、爱奇艺、芒果、优酷网址或弹幕 ID";
    idInput.ariaLabel = idInput.placeholder;
    box.append(
      provider,
      make(
        "p",
        "自动匹配会查询 247 看和 ZXZ。腾讯视频需填本集公开链接，按播放进度加载。成功后仅记住本集的选择。",
      ),
      idInput,
      button("加载在线弹幕", () => {
        preferred = provider.value;
        if (
          preferred === "qq" &&
          !/^https:\/\/v\.qq\.com\/.*\/\w{11}\.html/.test(idInput.value.trim())
        ) {
          idInput.setCustomValidity("请填写腾讯视频公开单集地址");
          idInput.reportValidity();
          idInput.oninput = () => idInput.setCustomValidity("");
          return;
        }
        panel.close();
        loadOnline(idInput.value.trim(), true);
      }),
      button("关闭在线弹幕", () => {
        stopOnline();
        panel.close();
      }),
    );
    const file = make("input"),
      note = make("p");
    file.type = "file";
    file.accept = ".json";
    file.onchange = async () => {
      try {
        const f = file.files[0];
        if (f.size > 2e6) throw Error();
        const list = JSON.parse(await f.text());
        if (video !== media) return;
        if (
          !Array.isArray(list) ||
          !list.every(
            (i) =>
              Array.isArray(i) &&
              Number.isFinite(i[0]) &&
              typeof i[1] === "string" &&
              i[1].length < 160,
          )
        )
          throw Error();
        stopOnline();
        toggle.textContent = "本地弹幕 · 关";
        comments = list.sort((a, b) => a[0] - b[0]);
        cursor = 0;
        note.textContent = "已加载 " + list.length + " 条";
      } catch {
        note.textContent = "请检查弹幕格式或文件大小（上限 2 MB）";
      }
    };
    box.append(
      file,
      note,
      button("清空弹幕", () => {
        stopOnline();
        note.textContent = "已清空";
      }),
    );
    for (const [label, k, min, max, step] of [
      ["不透明度", "alpha", 0.1, 1, 0.1],
      ["飘过秒数", "seconds", 3, 20, 1],
    ])
      setting(box, label, k, min, max, step, playerPrefs, () =>
        store("player", playerPrefs),
      );
  };
}
function pageBy(dir) {
  const distance = Math.max(
    100,
    main.clientHeight -
      $("#turn").offsetHeight -
      ((Number(style.size) * style.leading) / 10) * 1.6,
  );
  if (dir > 0 && main.scrollTop + main.clientHeight >= main.scrollHeight - 3) {
    if (parts[index + 1]) select(index + 1);
    return;
  }
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (style.paging === "leaf" && motion) turnLeaf(dir);
  if (style.paging === "cover" && motion)
    article.animate(
      [
        { transform: "translateX(" + dir * 25 + "px)", opacity: 0.45 },
        { transform: "none", opacity: 1 },
      ],
      180,
    );
  main.scrollBy({
    top: distance * dir,
    behavior: style.paging === "slide" && motion ? "smooth" : "instant",
  });
}
let touch;
$("#view").addEventListener(
  "touchstart",
  (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true },
);
$("#view").addEventListener(
  "touchend",
  (e) => {
    if (!touch || e.touches.length || getSelection()?.toString()) return;
    const end = e.changedTouches[0],
      dx = touch.clientX - end.clientX,
      dy = touch.clientY - end.clientY;
    touch = null;
    if (Math.abs(dx) < 65 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    if (media && Number.isFinite(media.duration))
      media.currentTime = Math.max(
        0,
        Math.min(media.duration, media.currentTime + Math.sign(dx) * 10),
      );
    else if (style.paging && style.paging !== "scroll" && ready)
      pageBy(Math.sign(dx));
  },
  { passive: true },
);
$("#paging").value = style.paging || "scroll";
$("#paging").onchange = (e) => {
  style.paging = e.target.value;
  store("style", style);
  turns();
};
function turns() {
  const bar = $("#turn");
  bar.replaceChildren();
  if (style.paging && style.paging !== "scroll")
    bar.append(
      button("‹ 上一页", () => pageBy(-1)),
      button("下一页 ›", () => pageBy(1)),
    );
}
function readerTools(n) {
  if (current.complete && current.name === activeSource)
    tools.append(
      button("搜全文", () => {
        const target = sheet("在书中查找");
        const q = make("input"),
          status = make("small"),
          hits = make("div");
        q.type = "search";
        q.placeholder = "输入人名、句子或章节名";
        q.setAttribute("aria-label", q.placeholder);
        q.className = "find-passage";
        hits.className = "passages";
        status.role = "status";
        target.append(q, status, hits);
        q.focus();
        const currentToken = token;
        let delay;
        q.oninput = () => {
          clearTimeout(delay);
          hits.replaceChildren();
          status.textContent = "";
          const term = q.value.trim().toLowerCase();
          if (!term) return;
          delay = setTimeout(() => {
            if (token !== currentToken || !q.isConnected || !panel.open) return;
            let count = 0;
            for (const [k, part] of parts.entries()) {
              let para = 0;
              for (const block of [part.title, ...part.blocks]) {
                if (typeof block !== "string") continue;
                for (const text of block.split(/\r?\n/)) {
                  if (!text.trim()) continue;
                  const line = para++;
                  const at = text.toLowerCase().indexOf(term);
                  if (at < 0) continue;
                  if (++count > 60) continue;
                  const hit = button("", async () => {
                    panel.close();
                    if (k !== index) await select(k, 0);
                    if (parts[k] !== part || !work.open || index !== k) return;
                    const dest = line
                      ? article.querySelectorAll(":scope > p")[line - 1]
                      : article.querySelector("h2");
                    if (!dest) return;
                    dest.scrollIntoView({ block: "center" });
                    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
                      dest.animate(
                        [
                          { backgroundColor: "#eaaa5059" },
                          { backgroundColor: "transparent" },
                        ],
                        { duration: 2100 },
                      );
                    saveProgress();
                  });
                  hit.append(
                    make("strong", part.title),
                    make(
                      "span",
                      (at > 16 ? "…" : "") +
                        text.slice(Math.max(0, at - 16), at),
                    ),
                    make("mark", text.slice(at, at + term.length)),
                    text.slice(at + term.length, at + term.length + 32) +
                      (text.length > at + term.length + 32 ? "…" : ""),
                  );
                  hits.append(hit);
                }
              }
            }
            status.textContent = count
              ? count + " 处匹配" + (count > 60 ? "，显示前 60 处" : "")
              : "本书中未找到匹配内容";
          }, 150);
        };
      }),
    );

  if (
    (["古典原典", "花庭文库", "插图原典"].includes(activeSource) ||
      current.native ||
      (current.complete && current.name === activeSource)) &&
    "serviceWorker" in navigator
  )
    tools.append(button("存为离线", (e) => cacheReading(e.currentTarget)));
  turns();
  if (!navigator.connection?.saveData)
    for (const next of parts.slice(n + 1, n + 3)) {
      if (
        next.url &&
        !next.blocks &&
        url(next.url).startsWith(location.origin + "/library/")
      )
        resource(next.url)
          .then((r) => r.text())
          .then((t) => {
            if (t.trim()) next.blocks = [t];
          })
          .catch(() => {});
    }
  if (parts.some((p) => p.blocks?.some((b) => typeof b !== "string")))
    tools.append(
      button("插画馆", () => {
        const box = sheet("本书插画");
        for (const [i, p] of parts.entries())
          for (const b of p.blocks || [])
            if (typeof b !== "string") {
              const img = make("img");
              img.loading = "lazy";
              img.alt = b.caption || p.title;
              if (b.bytes) {
                img.src = URL.createObjectURL(
                  new Blob([b.bytes], { type: b.mime }),
                );
                blobs.push(img.src);
              } else {
                img.onerror = () => {
                  img.onerror = null;
                  if (b.fallback) img.src = url(b.fallback);
                };
                img.src = url(b.image);
              }
              img.onclick = () => {
                $("#zoom img").src = img.src;
                $("#zoom").showModal();
              };
              box.append(
                img,
                button("转到 " + p.title, () => {
                  panel.close();
                  select(i);
                }),
              );
            }
      }),
    );
  if (window.speechSynthesis)
    tools.append(
      button("听书", () => {
        const box = sheet("听书"),
          sel = make("select"),
          syn = window.speechSynthesis,
          pref = read("speech", { rate: 1, sleep: 0 });
        const voices = syn.getVoices();
        options(sel, [["", "系统默认"], ...voices.map((v, i) => [i, v.name])]);
        box.append(sel);
        setting(box, "语速", "rate", 0.5, 2, 0.1, pref, () =>
          store("speech", pref),
        );
        setting(box, "定时停止（分钟）", "sleep", 0, 120, 1, pref, () =>
          store("speech", pref),
        );
        box.append(
          button("从当前段落朗读", () => {
            silence();
            panel.close();
            const session = voiceSerial;
            const lines = [...article.querySelectorAll("p")]
              .filter(
                (p) =>
                  p.getBoundingClientRect().bottom >=
                  main.getBoundingClientRect().top,
              )
              .flatMap((p) =>
                (p.textContent.match(/[\s\S]{1,160}/gu) || []).map((t) => [
                  p,
                  t,
                ]),
              );
            if (pref.sleep)
              speechTimer = setTimeout(silence, pref.sleep * 60000);
            let i = 0;
            function speak() {
              if (session !== voiceSerial || i >= lines.length) return;
              const [p, t] = lines[i++];
              const u = new SpeechSynthesisUtterance(t);
              u.rate = pref.rate;
              u.lang = current.file ? "ja-JP" : "zh-CN";
              if (voices[sel.value]) u.voice = voices[sel.value];
              u.onend = speak;
              p.scrollIntoView({ block: "nearest" });
              syn.speak(u);
            }
            speak();
          }),
          button("暂停 / 继续", () =>
            syn.paused ? syn.resume() : syn.pause(),
          ),
          button("停止", silence),
        );
      }),
    );
}
let excerpt = "";
document.addEventListener("selectionchange", () => {
  const s = getSelection();
  if (s?.toString() && article.contains(s.anchorNode))
    excerpt = s.toString().slice(0, 500);
});
$("#marks").onclick = () => {
  const box = sheet("书签与笔记"),
    notes = record(current).notes || [],
    input = make("textarea");
  input.placeholder = "添加感想或保存当前进度";
  input.maxLength = 1000;
  input.value = excerpt;
  box.append(
    input,
    button("添加书签", () => {
      mark({
        notes: [
          {
            chapter: index,
            pos: ready ? progress() : 0,
            label: parts[index]?.title || "",
            text: input.value,
          },
          ...notes,
        ].slice(0, 100),
      });
      excerpt = "";
      $("#marks").click();
    }),
  );
  for (const [i, n] of notes.entries()) {
    box.append(
      make("p", n.text),
      button(n.label, () => {
        panel.close();
        select(n.chapter, n.pos);
      }),
      button("删除", () => {
        mark({ notes: notes.filter((_, j) => i !== j) });
        $("#marks").click();
      }),
    );
  }
};

import { pack, mergeRecords, syncDav } from "./records.js";
const stats = read("stats", {}),
  favorites = read("hearts", {}),
  todayKey = () => dayKey();
function rememberLike(item) {
  const date = todayKey().slice(0, 7);
  const month = (favorites[date] ??= {});
  const id = identity(item);
  if (month[id]) return;
  month[id] = { kind: item.kind, title: item.title };
  store("hearts", favorites);
}
let lastInput = Date.now(),
  activityStart = null;
for (const e of ["scroll", "touchstart", "keydown", "pointerdown"])
  document.addEventListener(
    e,
    () => {
      if (Date.now() - lastInput > 120000 && current?.kind === "book")
        activityStart = null;
      lastInput = Date.now();
      if (current?.kind === "book" && ready && !document.hidden)
        activityStart ??= Date.now();
    },
    { passive: true, capture: true },
  );

function activeNow() {
  if (!current || !ready || !work.open || document.hidden) return false;
  return current.kind === "anime"
    ? media && !media.paused && !media.seeking && media.readyState >= 3
    : Date.now() - lastInput <= 120000 || window.speechSynthesis?.speaking;
}
function activityItem() {
  return { key: identity(current), kind: current.kind, title: current.title };
}
function sampleActivity(stop = false) {
  const now = Date.now(),
    prior = activityStart;
  activityStart = !stop && activeNow() ? now : null;
  if (prior === null || !current || now <= prior) return;
  const anime = current.kind === "anime";
  const end =
    !anime && !window.speechSynthesis?.speaking
      ? Math.min(now, lastInput + 120000)
      : now;
  if (end <= prior) return;
  const seconds = Math.min(12, (end - prior) / 1000);
  const item = activityItem();
  const extent = anime ? 1 : Math.round(article.innerText.length * progress());
  const date = new Date(end),
    midnight = new Date(date).setHours(0, 0, 0, 0);
  const after = Math.min(seconds, (end - midnight) / 1000);
  if (seconds > after)
    addActivity(
      stats,
      new Date(midnight - 1),
      item,
      index,
      seconds - after,
      extent,
    );
  if (after > 0) addActivity(stats, date, item, index, after, extent);
  store("stats", stats);
}
setInterval(() => sampleActivity(), 10000);
document.addEventListener("visibilitychange", () =>
  sampleActivity(document.hidden),
);
window.addEventListener("pagehide", () => sampleActivity(true));

let personalActions;
async function openPersonal(kind,event){
  const trigger=event?.currentTarget;
  if (trigger?.getAttribute("aria-busy")==="true") return;
  trigger?.setAttribute("aria-busy","true");
  try {
    if (!personalActions) {
      const api=await import("./personal.js");
      personalActions??=personalTools(api);
    }
    if (!trigger || (trigger.isConnected && trigger.getClientRects().length)) await personalActions[kind]();
  } catch {
    const message=sheet("我的花庭");
    message.append(button("加载失败，点击重试",()=>{panel.close();void openPersonal(kind)}));
  } finally {trigger?.removeAttribute("aria-busy")}
}
function personalTools({createAlbum,createPicker}){
  const album = createAlbum(stats, favorites, async (id, kind) => {
    let i = catalog.find((i) => identity(i) === id);
    if (!i) {
      await init(kind);
      i = catalog.find((i) => identity(i) === id);
    }
    if (!i || (!i.official && !sourcesFor(i).some((n) => !off.has(n)))) return;
    return () => {
      if ($("#panel").open) $("#panel").close();
      return i.kind === "anime" ? details(i) : openWork(i);
    };
  });
  const pick = createPicker({
    read,
    store,
    record,
    details,
    items: () => catalog,
    load: () => init("anime"),
    playable: (i) =>
      i.official?.length ||
      sourcesFor(i).some((n) => n !== "aafun" && !off.has(n)),
  });
  return {album,pick};
}
const showAlbum = e => openPersonal("album",e);
$("#bookmarks").onclick=showAlbum;
$("#surprise").onclick=e=>openPersonal("pick",e);
$("#personal").onclick = () => {
  const box = sheet("我的花庭"),
    year = todayKey().slice(0, 4),
    days = Object.entries(stats).filter(([d]) => d.startsWith(year)),
    hours = {},
    titles = new Map(),
    episodes = new Set(),
    chars = new Map();
  let film = 0,
    book = 0;
  for (const [, d] of days) {
    film += d.anime;
    book += d.book;
    for (const [k, v] of Object.entries(d.hours))
      hours[k] = (hours[k] || 0) + v;
    for (const [id, v] of Object.entries(d.items)) {
      titles.set(id, (titles.get(id) || 0) + 1);
      for (const [n, value] of Object.entries(v.parts)) {
        const k = id + "|" + n;
        if (v.kind === "anime") episodes.add(k);
        else chars.set(k, Math.max(chars.get(k) || 0, value));
      }
    }
  }
  const top = [...titles].sort((a, b) => b[1] - a[1])[0]?.[0],
    hour = Object.keys(hours).sort((a, b) => hours[b] - hours[a])[0];
  let streak = 0;
  const date = new Date();
  if (!stats[todayKey()]?.book) date.setDate(date.getDate() - 1);
  while (
    stats[
      new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10)
    ]?.book
  ) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  const mode = make("select"),
    modeLabel = make("label", "全站明暗");
  mode.id = "library-mode";
  options(mode, [
    ["day", "日间"],
    ["night", "夜间"],
    ["system", "跟随系统"],
    ["cycle", "随时间切换"],
  ]);
  try {
    mode.value =
      localStorage.getItem("lyrain-ely3-cycle") === "1"
        ? "cycle"
        : localStorage.getItem("lyrain-ely3-scheme") || "day";
  } catch {}
  modeLabel.append(mode);
  box.append(
    modeLabel,
    button("个人数据中心 · 同步与恢复", async () => {
      const { openCenter } = await import("./cloud.js");
      openCenter();
    }),
    Object.assign(
      button("访问诊断 · 主站与镜像", () => {}),
      { id: "check-network" },
    ),
    button("爱莉的书签 · 每月回忆卡", showAlbum),
    button("离线收藏的站内全文", (e) => shelfCache(e.currentTarget)),
    button("导航与书影备份 · 导入 / 导出", async (event) => {
      const trigger = event.currentTarget;
      trigger.disabled = true;
      try {
        const { openBackup } = await import("./portable.js");
        if (trigger.closest("dialog[open]")) openBackup();
      } catch {
        result.textContent = "备份工具加载失败，请稍后重试。";
      } finally {
        trigger.disabled = false;
      }
    }),
  );
  $("#check-network").setAttribute("data-diagnose", "");
  const report = make("section");
  report.className = "report";
  report.append(
    make(
      "strong",
      year +
        " · " +
        (book + film === 0
          ? "初见花庭"
          : book > film
            ? "卷中旅人"
            : "光影收藏家"),
    ),
    make(
      "p",
      "活跃 " +
        days.length +
        " 天　·　观看 " +
        episodes.size +
        " 集　·　约 " +
        [...chars.values()].reduce((a, b) => a + b, 0).toLocaleString() +
        " 字",
    ),
    make(
      "p",
      "观影 " +
        Math.floor(film / 60) +
        " 分钟　·　阅读 " +
        Math.floor(book / 60) +
        " 分钟",
    ),
    make(
      "p",
      "今日阅读 " + Math.floor((stats[todayKey()]?.book || 0) / 60) + " 分钟",
    ),
  );
  if (top)
    report.append(
      make(
        "p",
        "常在 " +
          hour +
          " 时相遇　·　" +
          (catalog.find((i) => identity(i) === top)?.title || "已移除作品"),
      ),
    );
  report.append(make("p", "连续阅读 " + streak + " 天"));
  box.append(
    report,
    make(
      "p",
      "从本次升级起按本机活跃时间统计。字数按章节进度估算，外站阅读不计入。",
    ),
  );
  const reminders = button("", () => {
    store("reminders", !read("reminders", true));
    showReminderSetting();
    search();
  });
  function showReminderSetting() {
    const on = read("reminders", true);
    reminders.textContent = on ? "追番提醒已开启" : "追番提醒已关闭";
    reminders.setAttribute("aria-pressed", String(on));
  }
  showReminderSetting();
  box.append(
    make("h3", "追番提醒"),
    make(
      "p",
      "在推荐页和收藏页显示追番的今日排期与新增集数。排期以放送日历为准，不代表已有播放源。",
    ),
    reminders,
  );
  const result = make("p");
  result.role = "status";
  const applyData = (data) => {
    const merged = mergeRecords(historyMap, data);
    localStorage.setItem("lyrain-library-history", JSON.stringify(merged));
    Object.assign(historyMap, merged);
    void init("all");
    search();
    result.textContent = "已合并 " + Object.keys(merged).length + " 条记录";
  };
  const choose = make("input");
  choose.type = "file";
  choose.accept = ".json";
  choose.hidden = true;
  choose.onchange = async () => {
    try {
      const f = choose.files[0];
      if (f.size > 5e6) throw Error("文件过大");
      applyData(JSON.parse(await f.text()));
    } catch {
      result.textContent = "合并失败，请检查文件或浏览器空间";
    }
    choose.value = "";
  };
  box.append(
    make("h3", "跨设备同步"),
    make(
      "p",
      "同步书架、进度、跳过设置和笔记，同一作品保留最近修改的记录。备份为明文，请保存在私人目录。",
    ),
    button("导出备份", () => {
      const a = make("a");
      a.download = "lyrain-history.json";
      a.href = URL.createObjectURL(
        new Blob([pack(historyMap)], { type: "application/json" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    }),
    choose,
    button("合并备份", () => choose.click()),
  );
  const dav = make("details");
  dav.append(
    make("summary", "旧版 WebDAV · 仅书影进度"),
    make(
      "p",
      "使用你信任的个人 HTTPS 目录，需支持跨域和条件写入。仅点击同步时发送至所填服务器，不保存密码。",
    ),
  );
  const inputs = ["https://…/个人目录/", "用户名", "应用专用密码"].map(
    (label, i) => {
      const input = make("input");
      input.placeholder = label;
      input.ariaLabel = label;
      input.type = ["url", "text", "password"][i];
      input.autocomplete = "off";
      dav.append(input);
      return input;
    },
  );
  panel.addEventListener("close", () => (inputs[2].value = ""), { once: true });
  dav.append(
    button("立即双向同步", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      result.textContent = "同步中…";
      try {
        const merged = await syncDav(...inputs.map((i) => i.value), historyMap);
        applyData(JSON.parse(pack(merged)));
      } catch (err) {
        result.textContent =
          err instanceof TypeError
            ? "连接失败，请检查地址和跨域设置"
            : err.message;
      } finally {
        inputs[2].value = "";
        btn.disabled = false;
      }
    }),
  );
  box.append(
    dav,
    result,
    make("h3", "离线阅读"),
    make(
      "p",
      "在站内全文、花庭文库或古典原典的章节内选择「存为离线」，再用同一浏览器访问书库。",
    ),
    button("清除离线缓存", async () => {
      await caches.delete("lyrain-reader-v1");
      result.textContent = "已清除离线缓存";
    }),
  );
};
async function cacheReading(btn) {
  btn.disabled = true;
  btn.textContent = "正在缓存…";
  try {
    const book = current;
    const assets = new Set([
      "/library/",
      ...(book.complete ? [] : ["books", "web", "aozora"]).map(
        (k) => "/library/" + k + ".json?v=7",
      ),
      ...Array.from(
        document.querySelectorAll(
          "script[src],link[rel=stylesheet],link[rel=modulepreload]",
        ),
        (el) => el.href || el.src,
      ),
    ]);
    if (book.volume) assets.add(book.volume);
    if (current.native)
      assets.add("/library/" + current.web.replace("web-", "text-"));
    const part = parts[index];
    if (part.url) assets.add(part.url);
    for (const b of part.blocks || []) if (b.image) assets.add(b.image);
    await navigator.serviceWorker.register("/library/offline.js", {
      scope: "/library/",
    });
    await navigator.serviceWorker.ready;
    const cache = await caches.open("lyrain-reader-v1");
    await cache.addAll(
      [...assets].filter((h) => url(h).startsWith(location.origin + "/")),
    );
    btn.textContent = book.complete ? "全文已离线" : "本章已离线";
  } catch {
    btn.disabled = false;
    btn.textContent = "缓存失败 · 重试";
  }
}
if (params.get("q") && !$("#q").value) {
  $("#q").value = params.get("q").slice(0, 160);
  linePrefs.sourceMode = "";
}
async function bootLibrary() {
  if (personalTab()) return openShelf();
  if (tab !== "anime")
    return tab === "book" && genre === "站内全文"
      ? loadCatalog("book", true)
      : init();
  // Draw from local data first. Reserve both full catalogs for an active search.
  // A single merge avoids rebuilding the same rows for each half of the seed.
  const previous = core.length;
  await Promise.all([
    loadCatalog("anime", true, true),
    loadCatalog("book", true, true),
  ]);
  if (core.length !== previous) await merge(false);
  if ($("#q").value) return init("all");
  if (!pending.size) {
    const local = await database("get").catch(() => []);
    if (local.length && !pending.size) {
      added = local;
      await merge(false);
    }
  }
  const active = Object.keys(historyMap).filter(
    (k) => historyMap[k]?.saved || historyMap[k]?.at,
  );
  if (active.length) await loadRecordedWorks(active);
}
const startup = bootLibrary();

// A theme list in another tab can change a bookmark while this page is
// playing a show or sitting in the browser's back/forward cache.
function refreshBookmarks() {
  const latest = read("history", {});
  let changed = false;
  for (const [key, row] of Object.entries(latest)) {
    if (!/^(anime|book):/.test(key) || !row || (typeof row.saved !== "boolean" && !row.at)) continue;
    const prior = historyMap[key];
    if (!Number.isFinite(row.changed) || row.changed <= (prior?.changed ?? prior?.at ?? -1)) continue;
    historyMap[key] = row;
    if (row.saved !== prior?.saved || row.status !== prior?.status ||
        (personalTab() && !work.open && (row.at !== prior?.at || row.pos !== prior?.pos))) changed = true;
  }
  if (!changed) return;
  if (current) $("#save").textContent = record(current).saved ? "已收藏" : "收藏";
  if (personalTab()) {
    const known = new Set(catalog.map(identity));
    if (Object.keys(latest).some(k => !known.has(k) && (tab === "shelf" ? latest[k]?.saved : latest[k]?.at)))
      void openShelf();
    else search();
  } else if (home) search();
}
window.addEventListener("storage", e => {
  if (e.key === "lyrain-library-history") refreshBookmarks();
});
window.addEventListener("pageshow", e => {
  if (e.persisted) refreshBookmarks();
});

async function openLinkedBook() {
  const hash = location.hash;
  const requested = new URLSearchParams(hash.slice(1)).get("read");
  if (
    !requested ||
    !["book", "anime"].includes(tab) ||
    !requested.startsWith(tab + ":")
  )
    return;
  let cancelled = false;
  const cancel = () => {
    cancelled = true;
  };
  document.addEventListener("input", cancel, { once: true });
  document.addEventListener("click", cancel, { once: true });
  try {
    await startup;
    if (!catalog.some((i) => identity(i) === requested)) await init(tab);
    if (cancelled || hash !== location.hash) return;
    const item = catalog.find(
      (i) => i.kind === tab && identity(i) === requested,
    );
    if (!item) {
      $("#stats").textContent = "未能加载这部作品，请检查网络或重新搜索。";
      return;
    }
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search,
    );
    if (current !== item) return openWork(item);
  } finally {
    document.removeEventListener("input", cancel);
    document.removeEventListener("click", cancel);
  }
}
window.addEventListener("hashchange", openLinkedBook);
void openLinkedBook();
