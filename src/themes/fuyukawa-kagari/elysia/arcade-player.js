import { games, picks, retiredIds } from "./arcade";
import { mountClub } from "./game-club.js";

const storageKey = "lyrain-arcade-favorites";
function loadSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Set(games.filter((g) => ids.includes(g.id)).map((g) => g.id));
  } catch {
    return new Set();
  }
}

function mount(root) {
  const events = new AbortController();
  const on = (node, name, fn) =>
    node.addEventListener(name, fn, { signal: events.signal });
  const $ = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const byId = (id) => games.find((g) => g.id === id);
  const pressed = (node, active) =>
    node.setAttribute("aria-pressed", String(active));
  const dual = (node, second, title) => {
    node.setAttribute("aria-label", title);
    node.title = title;
    node.children[0].toggleAttribute("hidden", second);
    node.children[1].toggleAttribute("hidden", !second);
  };
  const about = $(".arc-about"),
    room = $(".arc-room"),
    hero = $(".arc-hero");
  const cards = all(".arc-list article");
  const favorites = loadSaved();
  let savedOnly = false,
    touch = false,
    category = "全部";
  function refresh() {
    let visible = 0;
    cards.forEach((card) => {
      const game = byId(card.dataset.id),
        fav = favorites.has(game.id);
      pressed(card.querySelector(".arc-heart"), fav);
      card.hidden =
        (savedOnly && !fav) ||
        (category !== "全部" && category !== game.group) ||
        (touch && game.input !== "触屏");
      if (!card.hidden) visible++;
    });
    all("[data-category]").forEach((b) =>
      pressed(b, category === b.dataset.category),
    );
    pressed($("[data-saved]"), savedOnly);
    pressed($("[data-touch]"), touch);
    $("[data-saved] span").textContent = favorites.size;
    $(".arc-count").textContent = visible + " 款";
    $(".arc-empty").hidden = visible !== 0;
    $(".arc-empty p").textContent =
      savedOnly && !favorites.size
        ? "还没有收藏，点一下封面上的爱心吧。"
        : "这个组合暂时没有游戏。";
  }
  const club = mountClub(root, { on, favorites, open: (g) => start(null, g) });
  refresh();
  on($("[data-saved]"), "click", () => {
    savedOnly = !savedOnly;
    refresh();
  });
  on($("[data-touch]"), "click", () => {
    touch = !touch;
    refresh();
  });
  on($("[data-reset]"), "click", () => {
    touch = savedOnly = false;
    category = "全部";
    refresh();
  });
  all("[data-category]").forEach((b) =>
    on(b, "click", () => {
      category = b.dataset.category;
      refresh();
    }),
  );

  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const now = new Date();
  let slide =
    Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
    ) % picks.length;
  let hold = reduced.matches;
  function show(dir = 0) {
    slide = (slide + dir + picks.length) % picks.length;
    const g = byId(picks[slide]);
    hero.style.setProperty("--sky", g.colors[0]);
    $(".arc-hero img").src = "/arcade/" + g.id + ".svg" + (hold ? "" : "#play");
    $(".arc-tag span").textContent = "0" + (slide + 1) + " / 0" + picks.length;
    $(".arc-copy h2").textContent = g.name;
    $(".arc-copy p").textContent = g.desc;
    $("[data-feature]").href = g.url;
    $("[data-feature]").setAttribute("aria-label", "立即游玩 " + g.name);
    dual($("[data-hold]"), hold, hold ? "继续轮播" : "暂停轮播");
  }
  show();
  on($("[data-hold]"), "click", () => {
    hold = !hold;
    show();
  });
  all("[data-dir]").forEach((b) =>
    on(b, "click", () => show(Number(b.dataset.dir))),
  );
  let origin = null;
  on(hero, "touchstart", (e) => {
    origin = e.touches[0];
  });
  on(hero, "touchcancel", () => {
    origin = null;
  });
  on(hero, "touchend", (e) => {
    if (!origin) return;
    const dx = e.changedTouches[0].clientX - origin.clientX,
      dy = e.changedTouches[0].clientY - origin.clientY;
    origin = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4)
      show(dx < 0 ? 1 : -1);
  });
  const timer = setInterval(() => {
    if (
      !hold &&
      !origin &&
      !document.hidden &&
      !room.open &&
      !root.querySelector("dialog[open]") &&
      !hero.matches(":focus-within") &&
      !(matchMedia("(hover:hover)").matches && hero.matches(":hover")) &&
      hero.getBoundingClientRect().bottom > 0
    )
      show(1);
  }, 8500);

  const stage = $(".arc-stage"),
    screen = $(".arc-screen"),
    wait = $(".arc-wait"),
    help = $(".arc-help"),
    full = $("[data-full]");
  let active = null,
    slow,
    late,
    resume = null,
    winY = 0;
  full.classList.toggle("web-only", !document.fullscreenEnabled);
  // A few desktop games use a fixed-width board even in narrow windows.
  const sizeFrame = () => {
    const frame = screen.firstElementChild;
    if (!frame || !screen.clientWidth) return;
    const narrowKano =
      active?.id === "kano" &&
      !/ipad|iphone|ipod|android|windows phone/i.test(navigator.userAgent);
    // The classic desktop board needs about 720px including the game header.
    if (active?.id === "2048") {
      const w = screen.clientWidth,
        h = screen.clientHeight;
      const compact = w < 540 || h < 520;
      const ratio = Math.min(
        1,
        h / (compact ? 448 : 732),
        w / (compact ? 320 : 552),
      );
      frame.style.width =
        (compact ? Math.min(500, w / ratio) : w / ratio) + "px";
      frame.style.height = h / ratio + "px";
      frame.style.position = "absolute";
      frame.style.left = "50%";
      frame.style.transformOrigin = "top center";
      frame.style.transform = "translateX(-50%) scale(" + ratio + ")";
      return;
    }
    // The host uses a fixed 640 × 480 canvas. Scale the frame with the window
    // and leave its original scrolling and credits accessible.
    if (active?.id === "toho") {
      const scale = Math.min(
        screen.clientWidth / 680,
        screen.clientHeight / 504,
      );
      Object.assign(frame.style, {
        position: "absolute",
        left: "50%",
        top: "50%",
        width: "680px",
        height: "504px",
        transformOrigin: "center",
        transform: "translate(-50%, -50%) scale(" + scale + ")",
      });
      return;
    }
    const min = narrowKano ? 640 : 0;
    const scale = min ? Math.min(1, screen.clientWidth / min) : 1;
    frame.style.width = frame.style.height = 100 / scale + "%";
    frame.style.transformOrigin = "top left";
    frame.style.transform = "scale(" + scale + ")";
  };
  const observer = new ResizeObserver(sizeFrame);
  observer.observe(screen);
  function cleanupTimers() {
    clearTimeout(slow);
    clearTimeout(late);
  }
  function launch() {
    cleanupTimers();
    wait.hidden = false;
    help.hidden = true;
    const iframe = document.createElement("iframe");
    iframe.title = active.name;
    iframe.referrerPolicy = "no-referrer";
    iframe.sandbox = "allow-scripts allow-same-origin allow-pointer-lock";
    iframe.allow = "fullscreen; gamepad";
    iframe.src = active.url;
    iframe.addEventListener(
      "load",
      () => {
        if (!iframe.isConnected) return;
        cleanupTimers();
        wait.hidden = help.hidden = true;
        iframe.focus({ preventScroll: true });
        if (active) club.loaded(active.id);
      },
      { once: true },
    );
    slow = setTimeout(() => {
      wait.hidden = true;
    }, 3800);
    late = setTimeout(() => {
      help.hidden = false;
    }, 10500);
    screen.replaceChildren(iframe);
    sizeFrame();
  }
  function start(e, g) {
    const radio = document.querySelector("#player");
    if (e && (g.external || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey)) {
      radio?.pause();
      return;
    }
    e?.preventDefault();
    if (room.open) return;
    winY = window.scrollY;
    if (radio && !radio.paused && !radio.ended) {
      resume = radio;
      radio.pause();
    }
    active = g;
    screen.dataset.game = g.id;
    $("#arc-playing").textContent =
      g.id === "toho" ? "东方弹幕 · 方向键移动，Z 连发" : g.name;
    $("[data-open]").href = $(".arc-help a").href = g.url;
    room.showModal();
    document.documentElement.classList.add("arc-busy");
    launch();
  }
  function reset() {
    if (!active) return;
    club.stop();
    active = null;
    cleanupTimers();
    screen.replaceChildren();
    if (document.fullscreenElement === stage)
      document.exitFullscreen().catch(() => {});
    stage.classList.remove("expanded");
    syncFull();
    document.documentElement.classList.remove("arc-busy");
    if (root.isConnected) window.scrollTo({ top: winY, behavior: "instant" });
    if (resume) {
      resume.play().catch(() => {});
      resume = null;
    }
  }
  function syncFull() {
    const enlarged =
      stage.classList.contains("expanded") ||
      document.fullscreenElement === stage;
    pressed(full, enlarged);
    dual(full, enlarged, enlarged ? "退出全屏" : "全屏");
  }
  on(full, "click", async () => {
    if (document.fullscreenElement === stage)
      await document.exitFullscreen().catch(() => {});
    else if (stage.classList.contains("expanded"))
      stage.classList.remove("expanded");
    else
      try {
        await stage.requestFullscreen();
      } catch {
        stage.classList.add("expanded");
      }
    syncFull();
  });
  on(document, "fullscreenchange", syncFull);
  on(room, "close", reset);
  on($("[data-exit]"), "click", () => room.close());
  on($("[data-reload]"), "click", launch);
  on($(".arc-help button"), "click", () => {
    help.hidden = true;
  });
  for (const link of all("[data-open],.arc-help a"))
    on(link, "click", () => {
      resume = null;
      room.close();
    });
  on($("[data-feature]"), "click", (e) => start(e, byId(picks[slide])));
  on($("[data-back]"), "click", () => about.close());
  for (const card of cards) {
    const game = byId(card.dataset.id),
      link = card.querySelector("a"),
      img = card.querySelector("img");
    on(link, "click", (e) => start(e, game));
    on(link, "pointerenter", (e) => {
      if (e.pointerType === "mouse" && !reduced.matches)
        img.src = "/arcade/" + game.id + ".svg#play";
    });
    on(link, "pointerleave", () => {
      if (img.src.endsWith("#play")) img.src = "/arcade/" + game.id + ".svg";
    });
    on(card.querySelector(".arc-heart"), "click", () => {
      if (favorites.has(game.id)) favorites.delete(game.id);
      else favorites.add(game.id);
      try {
        const previous = JSON.parse(localStorage.getItem(storageKey) || "[]");
        const archived = retiredIds.filter(
          (id) => Array.isArray(previous) && previous.includes(id),
        );
        localStorage.setItem(
          storageKey,
          JSON.stringify([...favorites, ...archived]),
        );
      } catch {}
      refresh();
      club.saved();
    });
    on(card.querySelector(".arc-more"), "click", () => {
      $("#arc-title").textContent = game.name;
      $(".arc-about p").textContent = game.desc;
      $(".arc-about small").textContent =
        game.group + " · " + game.input + " · " + game.author;
      $("[data-origin]").href = game.url;
      $("[data-source]").hidden = !game.repo;
      $("[data-source]").href = game.repo;
      about.showModal();
    });
  }
  return () => {
    club.dispose();
    events.abort();
    clearInterval(timer);
    observer.disconnect();
    reset();
  };
}
// Upgrade after the markup has been parsed, including Astro client navigations.
if (!customElements.get("lyrain-arcade"))
  customElements.define(
    "lyrain-arcade",
    class extends HTMLElement {
      connectedCallback() {
        this.dispose = mount(this);
      }
      disconnectedCallback() {
        this.dispose?.();
      }
    },
  );
