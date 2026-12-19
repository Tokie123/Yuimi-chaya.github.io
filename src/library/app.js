import {
  url,
  resource,
  json,
  subscribe,
  readFile,
  database,
  splitText,
} from "./sources";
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
const work = $("#work"),
  main = $("#detail"),
  player = $("#player"),
  article = $("article"),
  route = $("#route"),
  chapter = $("#chapter"),
  message = $("#message"),
  prefs = $("#prefs");
const historyMap = read("history", {}),
  off = new Set(read("off", [])),
  style = read("style", {
    paper: "rice",
    size: 20,
    leading: 20,
    measure: 700,
    font: "serif",
  });
const builtin = [
  "魔都",
  "优质资源",
  "红牛",
  "Linovelib",
  "菠萝包 SF",
  "刺猬猫",
  "番茄小说",
  "纵横中文网",
  "17K 小说网",
  "非凡",
  "电影天堂",
  "花庭文库",
  "古典原典",
  "语料库",
  "青空文库",
  "青空文库 CDN",
];
let added = [],
  catalog = [],
  tab =
    new URLSearchParams(location.search).get("type") === "book"
      ? "book"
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
const key = (s) =>
  String(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
const identity = (x) => [x.kind, key(x.title), x.year || ""].join(":");
const record = (x) => historyMap[identity(x)] || {};
function mark(data) {
  if (!current) return;
  historyMap[identity(current)] = { ...record(current), ...data };
  store("history", historyMap);
}
function options(el, pairs) {
  el.replaceChildren(...pairs.map(([val, t]) => new Option(t, val)));
}
function enabled(item) {
  return item.sources.filter(
    (n) => !off.has(n) && (!$("#source").value || n === $("#source").value),
  );
}
let genre = "";
function updateList() {
  $("#library-title").textContent = {
    anime: "番剧放映厅",
    book: "花庭书库",
    shelf: "我的书架",
    recent: "最近浏览",
  }[tab];
  const featured =
    tab === "anime" || tab === "book"
      ? catalog
          .filter(
            (i) =>
              i.kind === tab && i.cover && i.sources.some((n) => !off.has(n)),
          )
          .slice(0, 3)
      : [];
  $("#highlights").replaceChildren(
    ...featured.map((item) => {
      const tile = button("", () => openWork(item));
      const img = make("img");
      img.onerror = () => img.remove();
      img.src = url(item.cover);
      img.alt = "";
      img.decoding = "async";
      tile.append(img, make("span", item.title));
      return tile;
    }),
  );
  const tags =
    tab === "anime"
      ? [
          "日韩",
          "国创",
          "TV",
          "剧场版",
          "OVA",
          "网络动画",
          "多线路",
          "2026",
          "2025",
          "奇幻",
          "校园",
          "恋爱",
          "日常",
          "冒险",
          "音乐",
          "悬疑",
          "科幻",
          "战斗",
          "治愈",
          "搞笑",
        ]
      : tab === "book"
        ? [
            "日系轻小说",
            "原创轻小说",
            "网络小说",
            "同人衍生",
            "异世界",
            "校园恋爱",
            "悬疑推理",
            "玄幻仙侠",
            "科幻游戏",
            "古风言情",
            "中文经典",
            "日文原著",
            "站内阅读",
            "本地导入",
          ]
        : ["番剧", "小说"];
  if (!tags.includes(genre)) genre = "";
  const bins = [
    "",
    ...tags.filter((t) => catalog.some((i) => i.tags.includes(t))),
  ];
  $("#genres").replaceChildren(
    ...bins.map((t) => {
      const b = button(t || "全部", () => {
        genre = t;
        $("#source").value = "";
        updateList();
        $("#genres [aria-pressed=true]")?.scrollIntoView({
          inline: "nearest",
          block: "nearest",
        });
      });
      b.setAttribute("aria-pressed", String(t === genre));
      return b;
    }),
  );
  const source = $("#source"),
    before = source.value;
  const names = new Set(
    catalog
      .filter(
        (i) =>
          (!["book", "anime"].includes(tab) || i.kind === tab) &&
          (!genre || i.tags.includes(genre)),
      )
      .flatMap((i) => i.sources),
  );
  options(source, [
    ["", "全部来源"],
    ...[...names].filter((n) => !off.has(n)).map((n) => [n, n]),
  ]);
  if (names.has(before) && !off.has(before)) source.value = before;
  $("#sort").hidden = tab !== "anime";
  document
    .querySelectorAll("[data-tab]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.tab === tab)),
    );
  search();
  if (tab === "book") inspectProviders();
}
function search() {
  clearTimeout(lastSearch);
  for (const ob of observers) ob.disconnect();
  observers.clear();
  const term = key($("#q").value);
  const groups = $("#collections");
  groups.replaceChildren();
  const picks = $("#picks");
  picks.replaceChildren();
  if (
    !term &&
    !genre &&
    !$("#source").value &&
    ["anime", "book"].includes(tab)
  ) {
    const available = catalog.filter(
      (i) => i.kind === tab && enabled(i).length,
    );
    const resume = available
      .filter((i) => record(i).at)
      .sort((a, b) => record(b).at - record(a).at);
    const anime = tab === "anime";
    const list = resume.length
      ? resume
      : anime
        ? available
            .filter((i) => i.count >= 5000)
            .sort((a, b) => b.score - a.score || b.count - a.count)
        : ["日系轻小说", "网络小说", "原创轻小说", "中文经典"]
            .map((t) => available.find((i) => i.tags.includes(t) && !i.cover))
            .filter(Boolean);
    if (list.length) {
      picks.append(
        make(
          "h2",
          resume.length
            ? anime
              ? "继续观看"
              : "接着读"
            : anime
              ? "高分口碑 · 5,000 人以上评分"
              : "书单 · 换个口味",
        ),
      );
      for (const [i, item] of list.slice(0, 4).entries()) {
        const tile = button("", () => openWork(item));
        tile.append(
          make("b", String(i + 1).padStart(2, "0")),
          make("strong", item.title),
          make(
            "span",
            resume.length
              ? record(item).label
              : anime
                ? "★ " + item.score.toFixed(1) + " · " + item.year
                : item.author,
          ),
        );
        picks.append(tile);
      }
    }
    const featured =
      tab === "anime"
        ? ["2026", "多线路", "剧场版", "音乐"]
        : ["日系轻小说", "网络小说", "原创轻小说", "站内阅读"];
    for (const name of featured) {
      const set = catalog.filter(
        (i) => i.kind === tab && i.tags.includes(name) && enabled(i).length,
      );
      if (!set.length) continue;
      const card = button("", () => {
        genre = name;
        updateList();
        $("#stats").scrollIntoView({ block: "start" });
      });
      card.append(make("strong", name), make("span", set.length + " 部作品 →"));
      groups.append(card);
    }
  }
  results = catalog.filter(
    (i) =>
      (tab === "shelf"
        ? record(i).saved
        : tab === "recent"
          ? record(i).at
          : i.kind === tab) &&
      (!genre || i.tags.includes(genre)) &&
      (!term || i.key.includes(term)) &&
      enabled(i).length,
  );
  const sort = $("#sort").value;
  if (tab === "recent") results.sort((a, b) => record(b).at - record(a).at);
  else if (tab === "anime" && sort)
    results.sort((a, b) => (+b[sort] || 0) - (+a[sort] || 0));
  shown = 24;
  $("#cards").replaceChildren();
  paint(0);
}
function paint(start) {
  $("#stats").textContent =
    (errors.length ? errors.join("、") + " 未加载 · " : "") +
    results.length +
    " 部作品" +
    (results.length
      ? ""
      : tab === "shelf"
        ? " · 打开作品后点击收藏"
        : tab === "recent"
          ? " · 阅读或播放后会在这里留下记录"
          : " · 试试缩短关键词，或在管理源中添加内容");
  for (let i of results.slice(start, shown)) {
    const card = button("", () => openWork(i)),
      cover = make("div"),
      art = make("span", i.title.slice(0, 14));
    cover.className = "cover";
    cover.style.setProperty("--h", String(290 + (i.title.charCodeAt(0) % 95)));
    cover.append(art);
    if (i.cover) {
      const img = make("img");
      img.alt = "";
      img.loading = "lazy";
      img.onerror = () => img.remove();
      img.src = url(i.cover);
      cover.append(img);
    }
    if (i.kind === "anime")
      cover.append(make("b", i.score ? "★ " + i.score.toFixed(1) : "暂无评分"));
    else if (i.web)
      cover.append(make("b", i.external ? "原站打开" : "原站预览"));
    const info = record(i),
      sub =
        i.kind === "book"
          ? [i.author, i.web ? i.name : ""].filter(Boolean).join(" · ")
          : [
              i.year,
              i.size + " 集",
              i.count
                ? i.count.toLocaleString() + " 人评分"
                : enabled(i).length + " 个源",
            ].join(" · ");
    card.append(
      cover,
      make("strong", (info.saved ? "♡ " : "") + i.title),
      make("span", sub),
    );
    if (info.at) card.append(make("em", "续看 · " + info.label));
    $("#cards").append(card);
    if (i.id && !i.score) rateCard(i, card);
  }
  $("#more").hidden = shown >= results.length;
}
$("#more").onclick = () => {
  let n = shown;
  shown += 24;
  paint(n);
};
$("#q").oninput = () => {
  clearTimeout(lastSearch);
  lastSearch = setTimeout(search, 130);
};
$("#find").onclick = search;
$("#q").onkeydown = (e) => {
  if (e.key === "Enter") search();
};
$("#sort").onchange = $("#source").onchange = search;
document.querySelectorAll("[data-tab]").forEach(
  (b) =>
    (b.onclick = () => {
      tab = b.dataset.tab;
      genre = "";
      $("#q").value = "";
      $("#source").value = "";
      updateList();
    }),
);
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
let core = [];
async function init() {
  const [shows, books, ao, web] = await Promise.all(
    ["shows", "books", "aozora", "web"].map((k) =>
      json("/library/" + k + ".json?v=4").catch(() => {
        errors.push(k);
        return null;
      }),
    ),
  );
  for (const item of web || [])
    core.push({ ...item, kind: "book", sources: [item.name] });
  for (let b of books?.items || [])
    core.push({
      ...b,
      sources: b.volume
        ? ["古典原典"]
        : b.page
          ? ["古典原典", "语料库"]
          : ["花庭文库"],
    });
  for (let s of shows || []) core.push({ ...s, kind: "anime" });
  for (let [title, author, file] of ao || [])
    core.push({
      title,
      author,
      file,
      kind: "book",
      sources: ["青空文库", "青空文库 CDN"],
    });
  await merge();
}
async function merge() {
  added = await database("get").catch(() => []);
  const map = new Map();
  for (const item of core)
    map.set(identity(item), {
      ...item,
      sources: [...item.sources],
      custom: new Map(),
    });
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
  for (let i of catalog) {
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
            i.web ? "" : "站内阅读",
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
  providers();
  updateList();
}
function providers() {
  const pane = $("#providers");
  pane.replaceChildren();
  for (const n of [...builtin, ...added.map((s) => s.name)]) {
    const row = make("div"),
      check = make("input"),
      label = make(
        "label",
        n + " · " + catalog.filter((i) => i.sources.includes(n)).length,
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
    genre = "";
    $("#q").value = "";
    $("#source").value = "";
    await merge();
    $("#source").value = s.name;
    search();
    note.textContent = "已保存 " + s.name + " · " + s.items.length + " 部作品";
  } catch (e) {
    note.textContent =
      "导入失败：" + e.message + "。请检查文件格式、网络和跨域权限。";
  }
}
$("#manage").onclick = () => {
  $("#notice").textContent = "";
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
  if (book.custom.has(name)) return book.custom.get(name)[0]?.url;
  return book.volume || book.parts?.[0]?.url || (book.web && book.page);
}
function inspectProviders() {
  for (const row of $("#providers").children) {
    const name = row.dataset.source;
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
    void checkEndpoint(address, { opaque: !!book.web }).then((r) => {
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
    if (current.page && activeSource === "古典原典")
      el.append(link("Project Gutenberg · 简体整理 ↗", current.page));
  }
}
async function openWork(item) {
  current = item;
  $("#connections p").hidden = item.kind === "book";
  connectionPanel.hidden = true;
  connectionPanel.open = false;
  resultList.replaceChildren();
  const prev = record(item);
  work.classList.toggle("reader", item.kind === "book");
  $("#title").textContent = item.title;
  $("#save").textContent = prev.saved ? "已收藏" : "收藏";
  $("#settings").hidden = item.kind !== "book";
  const routes = item.sources.filter((n) => !off.has(n));
  options(
    route,
    routes.map((n) => [n, n]),
  );
  if (routes.includes($("#source").value)) route.value = $("#source").value;
  else if (routes.includes(prev.source)) route.value = prev.source;
  work.showModal();
  discussion(item);
  credits();
  loadSource(prev.index || 0, prev.pos || 0);
  if (item.id) {
    try {
      const v = await json("https://api.bgm.tv/v0/subjects/" + item.id);
      if (v.rating?.total && v.date?.startsWith(item.year)) {
        item.score = v.rating.score;
        item.count = v.rating.total;
        if (current === item) credits();
      }
    } catch {}
  }
}
$("#save").onclick = () => {
  mark({ saved: !record(current).saved });
  $("#save").textContent = record(current).saved ? "已收藏" : "收藏";
};
function clean() {
  clearTimeout(playTimeout);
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
  $("progress").value = 0;
  main.scrollTop = 0;
}
function failure(err) {
  message.replaceChildren(
    make("span", err),
    button("重试", () => loadSource(index, record(current).pos || 0)),
  );
  if (route.options.length > 1)
    message.append(
      button("切换来源", () => {
        route.selectedIndex = (route.selectedIndex + 1) % route.options.length;
        route.onchange();
      }),
    );
}
async function loadSource(n, pos = 0, switching = false) {
  clean();
  const serial = token;
  activeSource = route.value;
  credits();
  message.textContent = "加载目录中…";
  parts = [];
  chapter.replaceChildren();
  $("#next").disabled = $("#prev").disabled = true;
  try {
    const item = current;
    let items = item.custom.get(activeSource) || item.parts;
    const web = item.web && item.name === activeSource;
    $("#settings").hidden = item.kind !== "book" || !!web;
    if (web) {
      items = (await json("/library/" + item.web)).map(([title, href]) => ({
        title,
        href,
      }));
    } else if (item.volume && activeSource === "古典原典") {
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
    } else if (!items) {
      if (!item.episodeRoutes)
        item.episodeRoutes = (
          await json("/library/routes-" + (item.index % 96) + ".json?v=4")
        )[item.index];
      items = item.episodeRoutes
        .find(([name]) => name === activeSource)[1]
        .map(([title, url]) => ({ title, url }));
    }
    if (serial !== token) return;
    parts = items;
    if (current.kind === "book") $("#connections").hidden = false;
    options(
      chapter,
      parts.map((p, i) => [i, p.title]),
    );
    await select(Math.min(n, parts.length - 1), pos, switching);
  } catch {
    if (serial === token) failure("目录暂时不可用，请重试或换源。");
  }
}
function progress() {
  return current?.kind === "anime"
    ? media?.currentTime || record(current).pos || 0
    : main.scrollTop / Math.max(1, main.scrollHeight - main.clientHeight);
}
function saveProgress() {
  if (ready && work.open) mark({ pos: progress() });
}
route.onchange = () =>
  loadSource(index, ready ? progress() : record(current).pos || 0);
chapter.onchange = () => select(+chapter.value);
$("#prev").onclick = () => select(index - 1);
$("#next").onclick = () => select(index + 1);
$("#top").onclick = () => {
  main.scrollTop = 0;
  chapter.focus();
};
function updateProgress() {
  if (!ready) return;
  $("progress").value = progress();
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
work.querySelector("[data-close]").onclick = () => {
  saveProgress();
  work.close();
};
work.oncancel = saveProgress;
work.onclose = () => {
  checking++;
  $("#replies").replaceChildren();
  clearTimeout(timer);
  clean();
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
async function inspectRoutes(item, title, fresh = false) {
  const generation = ++checking;
  connectionPanel.hidden = false;
  resultList.replaceChildren();
  let urls = item.episodeRoutes || [];
  if (item.index != null && !item.episodeRoutes) {
    item.episodeRoutes = (
      await json("/library/routes-" + (item.index % 96) + ".json?v=4")
    )[item.index];
    urls = item.episodeRoutes;
  }
  if (generation !== checking || current !== item) return [];
  checkedRoutes = Array.from(route.options, ({ value: name }) => {
    const list =
      item.custom.get(name) ||
      urls
        ?.find(([source]) => source === name)?.[1]
        .map(([title, url]) => ({ title, url }));
    if (!list) return null;
    const episode = sameEpisode(list, title);
    if (episode < 0) return null;
    const candidate = { name, episode };
    candidate.check = statusRow(
      name,
      checkEndpoint(list[episode].url, { fresh }),
    ).then((r) => {
      candidate.result = r;
      return r;
    });
    return candidate;
  }).filter(Boolean);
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
let selectedEpisode;
async function select(n, pos = 0, switching = false) {
  if (!parts[n]) return;
  clean();
  const serial = token;
  index = n;
  chapter.value = String(n);
  const part = parts[n],
    book = current.kind === "book";
  if (!switching) {
    attempted = new Set();
    selectedEpisode = part.title;
    if (book) inspectBook(part);
  }
  article.hidden = !book;
  player.hidden = book;
  $("#prev").disabled = n === 0;
  $("#next").disabled = n === parts.length - 1;
  $("#prev").textContent = book ? "上一章" : "上一集";
  $("#next").textContent = book ? "下一章" : "下一集";
  message.textContent = book ? "正在排版…" : "正在连接播放源…";
  mark({
    index: n,
    label: part.title,
    source: activeSource,
    pos,
    at: Date.now(),
  });
  try {
    if (book) {
      if (part.href) {
        message.textContent = "";
        article.hidden = true;
        const box = make("div");
        box.className = "online-book";
        box.append(
          link("在" + activeSource + "阅读本章 ↗", part.href),
          link("完整目录 ↗", current.page),
        );
        box.append(
          make(
            "p",
            current.external
              ? "该平台仅支持原站阅读。选好章节后点击上方链接，本站记住章节。"
              : "原站预览 · 如遇空白、登录或付费章节，请在原站继续阅读。",
          ),
        );
        if (!current.external) box.append(frame(part.href, part.title));
        message.append(box);
        return;
      }
      const blocks = part.blocks || [await (await resource(part.url)).text()];
      if (serial !== token) return;
      message.textContent = "";
      article.append(make("h2", part.title));
      for (const b of blocks) {
        if (typeof b === "string") {
          for (const line of b.split(/\r?\n/))
            if (line.trim()) article.append(make("p", line.trim()));
        } else {
          const fig = make("figure"),
            img = make("img");
          if (b.bytes) {
            img.src = URL.createObjectURL(
              new Blob([b.bytes], { type: b.mime }),
            );
            blobs.push(img.src);
          } else img.src = url(b.image);
          img.alt = b.caption || "章节插图";
          img.tabIndex = 0;
          img.loading = "lazy";
          img.onclick = () => {
            $("#zoom img").src = img.src;
            $("#zoom").showModal();
          };
          img.onkeydown = (e) => {
            if (e.key === "Enter") img.click();
          };
          img.onerror = () => {
            fig.textContent = "插图加载失败";
          };
          fig.append(img);
          if (b.caption) fig.append(make("figcaption", b.caption));
          article.append(fig);
        }
      }
      article.append(
        n < parts.length - 1
          ? button("继续下一章 →", () => select(n + 1))
          : make("small", "—　全文完　—"),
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
      updateProgress();
    } else {
      attempted.add(activeSource);
      const checks = switching
        ? Promise.resolve(checkedRoutes)
        : inspectRoutes(current, selectedEpisode).catch(() => []);
      for (let [i, p] of parts.entries()) {
        const b = button(p.title, () => select(i));
        b.setAttribute("aria-pressed", String(i === n));
        $("#episodes").append(b);
      }
      const video = (media = make("video"));
      video.controls = true;
      video.playsInline = true;
      video.preload = "auto";
      player.append(video);
      let switchingNow = false;
      const failed = async () => {
        if (serial !== token || switchingNow) return;
        switchingNow = true;
        clearTimeout(playTimeout);
        const offset = video.currentTime || pos;
        message.textContent = "线路异常，正在寻找同一集的备用线路…";
        const candidates = (await checks).filter((c) => !attempted.has(c.name));
        if (candidates.length > 1)
          await Promise.race([
            Promise.all(candidates.map((c) => c.check)),
            new Promise((resolve) => setTimeout(resolve, 1200)),
          ]);
        const latency = (c) =>
          c.result?.status === "ok"
            ? c.result.latency
            : c.result?.status === "failed"
              ? Infinity
              : 7000;
        candidates.sort((a, b) => latency(a) - latency(b));
        if (serial !== token) return;
        if (!candidates.length) {
          clean();
          return failure("当前集的可切换线路已尝试完，请重试或手动换源。");
        }
        const next = candidates[0];
        route.value = next.name;
        void loadSource(next.episode, offset, true);
      };
      playTimeout = setTimeout(failed, 15000);
      video.onplaying = () => {
        if (serial === token) clearTimeout(playTimeout);
      };
      video.onwaiting = () => {
        if (serial === token && !switchingNow && !video.paused) {
          clearTimeout(playTimeout);
          playTimeout = setTimeout(failed, 15000);
        }
      };
      video.onloadedmetadata = () => {
        if (serial !== token) return;
        if (switchingNow) return;
        if (video.paused) clearTimeout(playTimeout);
        message.textContent = "";
        if (pos && pos < video.duration - 3) video.currentTime = pos;
        ready = true;
      };
      video.ontimeupdate = () => {
        if (
          serial === token &&
          ready &&
          Math.abs(video.currentTime - (record(current).pos || 0)) > 4
        )
          saveProgress();
      };
      video.onpause = () => {
        if (serial === token) {
          if (ready) clearTimeout(playTimeout);
          saveProgress();
        }
      };
      video.onended = () => {
        if (serial === token && parts[n + 1]) select(n + 1);
      };
      video.onerror = failed;
      const src = url(part.url);
      if (
        /\.m3u8($|[?#])/i.test(src) &&
        (!video.canPlayType("application/vnd.apple.mpegurl") ||
          (["红牛", "魔都", "优质资源"].includes(activeSource) &&
            window.MediaSource?.isTypeSupported(
              'video/mp4; codecs="avc1.42E01E"',
            )))
      ) {
        const { default: Hls } = await import("hls.js/dist/hls.light.mjs");
        if (serial !== token) return;
        if (!Hls.isSupported()) return failed();
        const h = (engine = new Hls({
          maxBufferLength: 24,
          enableWorker: true,
        }));
        h.on(Hls.Events.ERROR, (_, e) => {
          if (e.fatal) failed();
        });
        h.loadSource(src);
        h.attachMedia(video);
      } else video.src = src;
      video.play().catch(() => {});
    }
  } catch {
    if (serial === token) failure("内容加载失败，请检查来源或切换线路。");
  }
}
function apply() {
  work.dataset.paper = style.paper;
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
$("#settings").onclick = () => prefs.showModal();
apply();
init();

// Resolve only cards actually viewed. An unavailable rating never blocks reading or playback.
const observers = new Set(),
  scores = new Map();
let queue = Promise.resolve();
function rateCard(item, card) {
  const observer = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    observers.delete(observer);
    queue = queue
      .then(async () => {
        if (!card.isConnected || item.score) return;
        let v = scores.get(item.id);
        if (!scores.has(item.id)) {
          await new Promise((resolve) => setTimeout(resolve, 420));
          if (!card.isConnected) return;
          try {
            const res = await resource(
              "https://api.bgm.tv/v0/subjects/" + item.id,
              AbortSignal.timeout(5500),
            );
            const j = await res.json();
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
function frame(address, title) {
  const f = make("iframe");
  f.title = title;
  f.sandbox = "allow-scripts allow-same-origin";
  f.referrerPolicy = "no-referrer";
  f.src = url(address);
  return f;
}
function discussion(item) {
  const box = $("#discuss"),
    pane = $("#replies");
  pane.replaceChildren();
  box.hidden = item.kind !== "anime" || !item.id;
  box.open = false;
  if (box.hidden) return;
  const path = "/subject/" + item.id + "/comments";
  const lines = make("div"),
    live = make("div"),
    bar = make("div");
  bar.className = "discussion-controls";
  const home = "https://bangumi.tv" + path;
  function show(host) {
    live.replaceChildren(
      frame("https://" + host + path + "#comment_box", "Bangumi 原站短评"),
    );
    for (const b of bar.querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b.textContent === host));
  }
  bar.append(
    ...["bangumi.tv", "bgm.tv"].map((host) => button(host, () => show(host))),
    link("原站 ↗", home),
  );
  pane.append(lines, bar, live);
  box.ontoggle = async () => {
    if (!box.open || current !== item || lines.hasChildNodes()) return;
    if (item.preview) {
      lines.append(make("p", "近期短评节选 · 可能含剧透"));
      try {
        const reviews = (await json("/library/comments.json"))[item.id];
        if (!reviews?.length) throw Error();
        for (const [name, rating, text, date] of reviews) {
          const block = make("blockquote");
          block.append(
            make(
              "strong",
              name +
                (rating ? "　★ " + rating : "") +
                "　·　" +
                new Date(date * 1000).toISOString().slice(0, 10),
            ),
            make("p", text),
          );
          lines.append(block);
        }
        lines.append(make("p", "查看实时短评，任选下方站点。"));
        return;
      } catch {
        lines.replaceChildren();
      }
    }
    lines.append(make("p", "实时短评 · 如果加载缓慢，可切换下方站点。"));
    show("bangumi.tv");
  };
}
