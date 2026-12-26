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
    if (action.includes("library") || action.includes("post"))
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
    quiet,
    wallToday,
  } = api;
  const labels = {
    today: "此刻",
    book: "继续阅读",
    anime: "接着追番",
    studio: "花庭音乐厅",
    year: "花庭足迹",
    find: "搜索全站",
  };
  const ids = Object.keys(labels);
  const order = [
    ...new Set([
      ...parse("lyrain-ely3-order", []).filter((k) => ids.includes(k)),
      ...ids,
    ]),
  ];
  const hidden = new Set(parse("lyrain-ely3-hidden", []));
  const style = document.createElement("style");
  style.textContent = css;
  $("#scene").append(style);
  const list = $("#day-items");
  const focus = document.createElement("dialog");
  focus.id = "garden-focus";
  focus.innerHTML =
    "<div><time></time><p></p><button>音乐厅 ↗</button><button>退出专注</button></div>";
  $("#scene").append(focus);
  focus.querySelector("button").onclick = () =>
    window.open("/music/?window=1", "_blank", "noopener");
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
        a.append(sub);
        item.append(a);
      } else if (k === "find")
        item.append(control("找作品、文章和工具   ⌕", () => openFinder()));
      else if (k === "studio")
        item.append(control("打开音乐厅  ↗", "/music/", "a"));
      else
        item.append(
          control("我的四季与回忆  →", async () => {
            const { showYear } = await import("./year.js");
            showYear();
          }),
        );
      list.append(item);
    }
    tick();
  }
  const drawer = document.createElement("dialog");
  drawer.className = "day-config";
  $("#scene").append(drawer);
  function configure() {
    const saved = new Set(parse("lyrain-ely3-lovedWalls", []));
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
  let last = 0;
  $(".hero").addEventListener("pointermove", (e) => {
    if (
      e.pointerType !== "mouse" ||
      quiet() ||
      get("petals", "1") === "0" ||
      Date.now() - last < 140
    )
      return;
    last = Date.now();
    const petal = document.createElement("i");
    petal.className = "trail-flower";
    petal.style.left = e.clientX + "px";
    petal.style.top = e.clientY + "px";
    document.body.append(petal);
    petal
      .animate(
        [
          { opacity: 0.9 },
          { opacity: 0, transform: "translate(12px,46px) rotate(125deg)" },
        ],
        850,
      )
      .finished.finally(() => petal.remove());
  });
  function night() {
    const h = new Date().getHours();
    if (h < 5) set("late", 1);
    const on = (h >= 22 || h < 5) && get("nightSky", "1") === "1";
    document.body.classList.toggle("midnight", on);
    if (
      on &&
      h >= 23 &&
      !document.querySelector(".rest-note") &&
      get("rested", "") !== new Date().toDateString()
    ) {
      set("rested", new Date().toDateString());
      const note = control("夜深了，早点休息吧。　×", () => note.remove());
      note.className = "rest-note";
      document.body.append(note);
      setTimeout(() => note.remove(), 9500);
    }
  }
  active = () => {
    render();
    night();
  };
  active();
  setInterval(() => {
    if (!document.hidden) {
      tick();
      night();
    }
  }, 30000);
  window.addEventListener("storage", active);
  window.addEventListener("pageshow", active);
}
