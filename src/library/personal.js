import {
  coverLight,
  interests,
  rankToday,
  monthReport,
  dayKey,
  durationLabel,
} from "./moments.js";
import { drawMemory } from "./memory-card.js";
import { siteImage, loadCover, releaseArt } from "./art.js";
import { url } from "./sources.js";
const $ = (s) => document.querySelector(s);
function node(tag, value) {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  return el;
}

export function createRoom(work, read, store) {
  const trigger = $("#room"),
    glow = $("#room-glow");
  let item,
    light = read("ambient", true) !== false,
    generation = 0;
  const colors = new Map();
  async function illuminate() {
    const launch = ++generation;
    work.classList.toggle("lit", light);
    glow.setAttribute("aria-pressed", String(light));
    if (!light || !item?.cover || !work.classList.contains("screening")) return;
    try {
      const src = siteImage(url(item.cover));
      if (!colors.has(src)) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
        img.src = src;
        await img.decode();
        if (generation !== launch) return;
        const canvas = node("canvas");
        canvas.width = canvas.height = 32;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 32, 32);
        const palette = coverLight(ctx.getImageData(0, 0, 32, 32).data);
        if (!palette) return;
        if (colors.size >= 30) colors.delete(colors.keys().next().value);
        colors.set(src, palette);
      }
      const [a, b] = colors.get(src);
      work.style.setProperty("--light-left", a);
      work.style.setProperty("--light-right", b);
    } catch {
      /* Missing or cross-origin art retains the rose and violet palette. */
    }
  }
  function show(on) {
    work.classList.toggle("screening", on);
    glow.hidden = !on;
    trigger.setAttribute("aria-pressed", String(on));
    trigger.querySelector("span").textContent = on ? "退出放映室" : "放映室";
    if (on) void illuminate();
    else generation++;
  }
  trigger.onclick = () => show(!work.classList.contains("screening"));
  glow.onclick = () => {
    light = !light;
    store("ambient", light);
    void illuminate();
  };
  return {
    reset(next) {
      item = next;
      show(false);
      trigger.hidden = true;
      work.style.removeProperty("--light-left");
      work.style.removeProperty("--light-right");
    },
    available() {
      trigger.hidden = false;
    },
    exit() {
      if (!work.classList.contains("screening")) return false;
      show(false);
      trigger.focus({ preventScroll: true });
      return true;
    },
  };
}

export function createAlbum(stats, favorites, openItem) {
  const dialog = $("#album"),
    month = $("#album-month"),
    note = $("#memory-note"),
    save = $("#save-memory");
  let generation = 0;
  async function display() {
    const current = ++generation;
    const data = monthReport(stats, favorites, month.value);
    const list = $("#memory-list");
    list.replaceChildren();
    const card = $("#memory");
    save.disabled = true;
    note.textContent = "正在制作回忆卡…";
    card.style.opacity = ".35";
    const sheet = node("canvas");
    sheet.width = card.width;
    sheet.height = card.height;
    for (const [title, items] of [
      ["读过的书", data.books],
      ["追过的番", data.shows],
      ["喜欢过的作品", data.likes],
    ]) {
      if (!items.length) continue;
      const group = node("details");
      group.append(node("summary", title + " · " + items.length));
      for (const entry of items) {
        const link = node("button");
        link.append(
          node("span", entry.title),
          node("span", entry.days ? entry.days + " 天" : "查看"),
        );
        link.onclick = async () => {
          link.disabled = true;
          const item = await openItem(entry.id, entry.kind).catch(() => null);
          link.disabled = false;
          if (current !== generation || !dialog.open) return;
          if (!item) {
            link.lastChild.textContent = "暂未收录";
            return;
          }
          dialog.close();
          item();
        };
        group.append(link);
      }
      list.append(group);
    }
    await drawMemory(sheet, data);
    if (current !== generation || !dialog.open) return;
    card.getContext("2d").drawImage(sheet, 0, 0);
    card.style.opacity = "1";
    const summary =
      month.value +
      "，阅读 " +
      durationLabel(data.book) +
      "，观影 " +
      durationLabel(data.anime) +
      "，喜欢 " +
      data.likes.length +
      " 部作品";
    card.setAttribute("aria-label", summary);
    note.textContent = list.children.length
      ? "展开下方清单，重温这个月的故事。"
      : "这个月还没有记录，开始阅读或追番后会自动更新。";
    save.disabled = false;
  }
  month.onchange = display;
  save.onclick = () => {
    const filename = "花庭回忆卡-" + month.value + ".png";
    $("#memory").toBlob((blob) => {
      if (!blob) {
        note.textContent = "保存失败，请稍后重试。";
        return;
      }
      const link = node("a");
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    }, "image/png");
  };
  return () => {
    const now = dayKey().slice(0, 7);
    const months = new Set([
      now,
      ...Object.keys(stats).map((k) => k.slice(0, 7)),
      ...Object.keys(favorites),
    ]);
    month.replaceChildren(
      ...[...months]
        .sort()
        .reverse()
        .map((m) => new Option(m.replace("-", " 年 ") + " 月", m)),
    );
    dialog.showModal();
    dialog.scrollTop = 0;
    void display();
  };
}

export function createPicker({
  read,
  store,
  items,
  load,
  record,
  playable,
  details,
}) {
  const dialog = $("#daily-pick"),
    stage = $("#suggestion"),
    open = $("#pick-open"),
    roll = $("#pick-roll"),
    hide = $("#pick-hide"),
    reset = $("#pick-reset"),
    clear = $("#pick-clear"),
    tastes = $("#tastes");
  const muted = new Set(read("muted-shows", [])),
    chosen = new Set(read("tastes", []).filter((t) => interests.includes(t)));
  let rows = [],
    cursor = 0,
    loading = false,
    interacted = false;
  function render() {
    releaseArt(stage);
    stage.replaceChildren();
    const hit = rows[cursor];
    hide.disabled = open.disabled = !hit;
    roll.disabled = rows.length < 2;
    reset.hidden = !muted.size;
    clear.setAttribute("aria-pressed", String(!chosen.size));
    for (const b of tastes.children)
      b.setAttribute("aria-pressed", String(chosen.has(b.textContent)));
    if (!hit) {
      stage.append(
        node(
          "p",
          loading
            ? "正在整理片单…"
            : chosen.size
              ? "暂时没找到符合题材的未看番剧，试试其他题材。"
              : "没有可推荐的新番剧，可恢复隐藏作品或检查可用来源。",
        ),
      );
      return;
    }
    const { item: i, labels, why } = hit;
    const poster = node("div", i.title.slice(0, 10));
    poster.className = "pick-poster";
    if (i.cover) {
      const img = node("img");
      img.alt = "";
      poster.append(img);
      loadCover(img, url(i.cover), () => img.remove());
    }
    const info = node("div");
    info.append(
      node(
        "small",
        ["今日推荐", i.year, i.score ? "★ " + i.score.toFixed(1) : ""]
          .filter(Boolean)
          .join("  ·  "),
      ),
      node("h3", i.title),
      node("span", labels.slice(0, 4).join(" · ")),
      node("p", why),
    );
    stage.append(poster, info);
  }
  function rank(keep) {
    const last = keep ? rows[cursor]?.item.recordKey : null;
    rows = rankToday(items(), record, dayKey(), [...chosen], muted, playable);
    cursor = Math.max(
      0,
      rows.findIndex((r) => r.item.recordKey === last),
    );
    render();
  }
  function preferences() {
    interacted = true;
    store("tastes", [...chosen]);
    rank(false);
  }
  for (const t of interests) {
    const b = node("button", t);
    b.onclick = () => {
      if (chosen.has(t)) chosen.delete(t);
      else chosen.add(t);
      preferences();
    };
    tastes.append(b);
  }
  clear.onclick = () => {
    chosen.clear();
    preferences();
  };
  roll.onclick = () => {
    interacted = true;
    cursor = (cursor + 1) % rows.length;
    render();
  };
  hide.onclick = () => {
    interacted = true;
    muted.add(rows[cursor].item.recordKey);
    store("muted-shows", [...muted]);
    rank(false);
  };
  reset.onclick = () => {
    muted.clear();
    store("muted-shows", []);
    rank(false);
  };
  open.onclick = () => {
    const hit = rows[cursor];
    dialog.close();
    details(hit.item);
  };
  dialog.onclose = () => releaseArt(stage);
  return async () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    interacted = false;
    loading = true;
    rank(false);
    try {
      await load();
    } finally {
      loading = false;
      if (dialog.open) rank(interacted);
    }
  };
}
