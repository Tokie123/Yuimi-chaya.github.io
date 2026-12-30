// Give this tiny helper its own Vite module ID so Rollup can inline it
// here instead of adding a shared chunk to every home visit.
import { featuredIssue } from "../../../features/week.js?dashboard";
import css from "./dashboard.css?inline";
let active;
const $ = (s) => document.querySelector(s);
const parse = (key, defaultValue) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? defaultValue;
  } catch {
    return defaultValue;
  }
};
function control(text, action, kind = "button") {
  const el = document.createElement(kind);
  el.textContent = text;
  if (kind === "a") {
    el.href = action;
    if (action.includes("library") || action.includes("post") || action.startsWith("/elysia/"))
      el.setAttribute("data-astro-reload", "");
  } else el.onclick = action;
  return el;
}
export function mount(api) {
  if (active) {
    active();
    return;
  }
  const {
    get,
    set,
    weather,
    openFinder,
    select,
    setCycle,
    index,
    wallToday,
  } = api;
  const labels = {
    today: "此刻",
    book: "继续阅读",
    anime: "接着追番",
    year: "花庭足迹",
    find: "搜索全站",
    letter: "爱莉希雅的花园",
  };
  const ids = Object.keys(labels);
  const options = name => {
    const value = parse("lyrain-ely3-" + name, []);
    return Array.isArray(value) ? value : [];
  };
  const order = [
    ...new Set([
      ...options("order").filter((k) => ids.includes(k)),
      ...ids,
    ]),
  ];
  const hidden = new Set(options("hidden").filter(k=>ids.includes(k)));
  if (hidden.size===ids.length) hidden.delete("today");
  const style = document.createElement("style");
  style.textContent = css;
  $("#scene").append(style);
  const list = $("#day-items");
  const flowers = (list.dataset.flowers || "").split(",");
  const weekly = $(".day-edition [data-headlines]");
  const headlines = weekly.dataset.headlines.split("|");
  let edition;
  const revealCover = () => list.style.setProperty("--day-cover","url(/elysia/B-card.webp?v=2)");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(item=>item.isIntersecting)) return;
      observer.disconnect();
      revealCover();
    },{rootMargin:"60px"});
    observer.observe(list);
  } else revealCover();
  const focus = document.createElement("dialog");
  focus.id = "garden-focus";
  focus.innerHTML =
    "<div><time></time><p></p><button>退出专注</button></div>";
  $("#scene").append(focus);
  focus.querySelector("button:last-child").onclick = () => focus.close();
  const enter = () => {
    focus.style.backgroundImage =
      'linear-gradient(#26172b48,#180c27a1),url("' +
      ($(".wall img")?.src ||
        "/elysia/" + document.body.dataset.v + "-card.webp") +
      '")';
    focus.showModal();
    tick();
  };
  function tick() {
    const d = new Date(),
      h = d.getHours();
    const line =
      h < 5
        ? "夜深啦，记得给自己留个好梦。"
        : h < 11
          ? "早安，今天也要闪闪发光呀。"
          : h < 14
            ? "午安，给自己留一点闲暇吧。"
            : h < 18
              ? "下午好，要一起翻几页书吗？"
              : "晚上好，今天也辛苦啦。";
    $(".hero-diary-line").textContent = line;
    focus.querySelector("time").textContent = d.toTimeString().slice(0, 5);
    focus.querySelector("p").textContent = line;
    const now = $("#day-items time");
    if (now) now.textContent = d.toTimeString().slice(0, 5);
    const current = featuredIssue(d.getTime(), headlines.length);
    if (current !== edition) {
      edition = current;
      weekly.querySelector("i").textContent = "Vol. " + String(current + 1).padStart(2, "0");
      weekly.querySelector("strong").textContent = headlines[current];
    }
    const note = $("#day-items .letter span");
    if (note) {
      const day = Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) / 86400000;
      note.textContent = (flowers[day % flowers.length] || "今日花语") + "　→";
    }
  }
  function render() {
    const history = Object.entries(parse("lyrain-library-history", {}))
      .filter(([, r]) => r?.at)
      .sort((a, b) => b[1].at - a[1].at);
    list.replaceChildren();
    for (const k of order) {
      if (hidden.has(k)) continue;
      const item = document.createElement("div");
      item.className = "day-unit " + k;
      const h = document.createElement("small");
      h.textContent = labels[k];
      const symbol = {book:"博客", anime:"书影", year:"shine", find:"导航", letter:"envelope"}[k];
      if (symbol) h.insertAdjacentHTML("afterbegin", '<svg aria-hidden="true"><use href="#' + symbol + '"/></svg>');
      item.append(h);
      if (k === "today") {
        const time = document.createElement("time");
        item.append(
          time,
          control("专注模式  ↗", enter),
          control("查询天气", weather),
        );
        item.lastChild.className = "weather";
        try {
          const wx = JSON.parse(get("wx-cache", "null"));
          if (wx?.label && Date.now() - wx.at < 1800000)
            item.lastChild.textContent = wx.label;
        } catch {}
      } else if (k === "book" || k === "anime") {
        const row = history.find(([key]) => key.startsWith(k + ":"));
        const href = "/library/?type=" + k;
        const a = control(
          row
            ? row[1].title || row[0].split(":")[1]
            : k === "anime"
              ? "看看今日更新"
              : "翻开一本新书",
          href + (row ? "#read=" + encodeURIComponent(row[0]) : ""),
          "a",
        );
        const sub = document.createElement("span");
        sub.textContent = row
          ? [
              row[1].label,
              k === "book"
                ? Math.round(row[1].pos * 100) + "%"
                : Math.floor(row[1].pos / 60) + " 分钟",
            ].join(" · ")
          : "浏览书影  →";
        if (!row && k === "anime") {
          const picks = control("主题番单 →", "/library/picks/", "a");
          picks.className = "theme-picks";
          item.append(a,picks);
        } else {
          a.append(sub);
          item.append(a);
        }
      } else if (k === "letter") {
        const note = control("拆开今日来信", "/elysia/", "a");
        note.append(document.createElement("span"));
        item.append(note);
      } else if (k === "find")
        item.append(control("找作品与工具", () => openFinder()));
      else
        item.append(
          control("回看这一年", async () => {
            const { showYear } = await import("./year.js");
            showYear();
          }),
        );
      if (k !== "today") {
        const main = item.querySelector("a,button");
        if (k === "year" || k === "find") {
          const hint = document.createElement("span");
          hint.textContent = k === "year" ? "四季回忆  →" : "书影与专栏  →";
          main.append(hint);
        }
        main.classList.add("day-main");
      }
      list.append(item);
    }
    tick();
  }
  const drawer = document.createElement("dialog");
  drawer.className = "day-config";
  $("#scene").append(drawer);
  function configure() {
    const saved = new Set(options("lovedWalls"));
    drawer.innerHTML = "<h2>布置首页</h2><p>壁纸与氛围</p>";
    const here = index();
    const fav = control(saved.has(here) ? "♥ 已收藏" : "♡ 收藏当前", () => {
      saved.has(here) ? saved.delete(here) : saved.add(here);
      set("lovedWalls", JSON.stringify([...saved]));
      configure();
    });
    const toggle = control(
      get("dailyWall", "0") === "1" ? "锁定当前壁纸" : "每天换一张",
      () => {
        const daily = get("dailyWall", "0") !== "1";
        setCycle(false);
        select(daily ? wallToday() : here, true);
        set("dailyWall", daily ? 1 : 0);
        configure();
      },
    );
    drawer.append(
      fav,
      toggle,
      control("专注模式", () => {
        drawer.close();
        enter();
      }),
    );
    const sky = control(
      get("nightSky", "1") === "1" ? "深夜花庭 · 开" : "深夜花庭 · 关",
      () => {
        set("nightSky", get("nightSky", "1") === "1" ? 0 : 1);
        night();
        configure();
      },
    );
    drawer.append(sky);
    const loved = document.createElement("div");
    for (const i of saved)
      if (Number.isInteger(i) && i >= 0 && i < 5) {
        const b = control("", () => {
          select(i, true);
          configure();
        });
        const img = new Image();
        img.src = "/elysia/" + "ABCDE"[i] + "-thumb.webp";
        img.alt = "收藏壁纸 " + "ABCDE"[i];
        b.append(img);
        loved.append(b);
      }
    drawer.append(loved);
    for (const [i, k] of order.entries()) {
      const row = document.createElement("div");
      const visible = control((hidden.has(k) ? "○ " : "✓ ") + labels[k], () => {
        if (!hidden.has(k) && hidden.size === ids.length - 1) return;
        if (hidden.has(k)) hidden.delete(k);
        else hidden.add(k);
        set("hidden", JSON.stringify([...hidden]));
        render();
        configure();
      });
      visible.setAttribute("aria-pressed", String(!hidden.has(k)));
      row.append(visible);
      for (const d of [-1, 1]) {
        const b = control(d === -1 ? "↑" : "↓", () => {
          [order[i], order[i + d]] = [order[i + d], order[i]];
          set("order", JSON.stringify(order));
          render();
          configure();
        });
        b.ariaLabel = (d === -1 ? "上移" : "下移") + labels[k];
        b.disabled = !order[i + d];
        row.append(b);
      }
      drawer.append(row);
    }
    drawer.append(control("完成", () => drawer.close()));
  }
  $("#edit-day").onclick = () => {
    configure();
    drawer.showModal();
  };
  function night() {
    const h = new Date().getHours();
    if (h < 5) set("late", 1);
    const on = (h >= 22 || h < 5) && get("nightSky", "1") === "1";
    document.body.classList.toggle("midnight", on);
  }
  active = () => {
    render();
    night();
  };
  active();
  setInterval(() => {
    if (!document.hidden && !$("#home").hidden) {
      tick();
      night();
    }
  }, 30000);
  window.addEventListener("storage", active);
  window.addEventListener("pageshow", active);
}
