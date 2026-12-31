import { letters } from "./letters.js";
import {
  savedKey,
  letterNumber,
  todayNumber,
  turnLetter,
  letterStars,
  matches,
  letterLink,
} from "./letter-state.js";

const byId = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const book = byId("letters");
const query = byId("letter-search");
const pin = byId("keep");
const mine = byId("mine");
const tip = byId("letter-tip");

let fixed = null,
  current,
  stars = new Set(),
  blocked = false;
function readStars() {
  try {
    stars = letterStars(localStorage.getItem(savedKey));
  } catch {
    blocked = true;
    tip.textContent = "本机收藏不可用，新收藏只在此页保留。";
    tip.hidden = false;
  }
}
function paintStar() {
  const yes = stars.has(current);
  pin.setAttribute("aria-pressed", String(yes));
  pin.querySelector("span").textContent = yes ? "已收藏" : "收藏";
}
function display() {
  const now = new Date();
  const today = todayNumber(now);
  current = fixed ?? today;
  const [flower, meaning, body] = letters[current - 1];
  byId("flower").textContent = flower + " · " + meaning;
  byId("letter-body").textContent = body;
  byId("date").textContent =
    current === today
      ? now.toLocaleDateString("zh-CN", { month: "long", day: "numeric" })
      : "No. " + pad(current);
  byId("ordinal").textContent =
    (current === today ? "今日来信" : "花庭来信") + "　 /　" + pad(current);
  paintStar();
}
function choose(number) {
  fixed = number;
  display();
  const url = new URL(location.href);
  if (number) url.searchParams.set("flower", String(number));
  else url.searchParams.delete("flower");
  url.hash = "letter";
  history.replaceState(history.state, "", url);
}
function list() {
  const page = byId("letter-list");
  const only = mine.getAttribute("aria-pressed") === "true";
  page.replaceChildren();
  letters.forEach(([flower, meaning, body], i) => {
    const n = i + 1,
      saved = stars.has(n);
    if (
      (only && !saved) ||
      !matches([pad(n), flower, meaning, body].join(" "), query.value)
    )
      return;
    const button = document.createElement("button");
    const no = document.createElement("i"),
      name = document.createElement("strong"),
      title = document.createElement("small");
    no.textContent = pad(n);
    name.textContent = flower + (saved ? " ♥" : "");
    title.textContent = meaning;
    if (n === current) button.setAttribute("aria-current", "true");
    button.onclick = () => {
      book.close();
      choose(n);
    };
    button.append(no, name, title);
    page.append(button);
  });
  byId("letter-count").textContent =
    (page.childElementCount
      ? page.childElementCount + " 封"
      : only && !stars.size
        ? "还没有收藏的花笺"
        : "未找到相符的信") +
    "　·　收藏 " +
    stars.size;
}
function refresh() {
  if (!blocked) readStars();
  display();
  if (book.open) list();
}
function restore() {
  fixed = letterNumber(new URL(location.href).searchParams.get("flower"));
  refresh();
}
pin.onclick = () => {
  if (!blocked) readStars();
  stars.has(current) ? stars.delete(current) : stars.add(current);
  if (!blocked) {
    try {
      localStorage.setItem(savedKey, JSON.stringify([...stars]));
    } catch {
      tip.textContent = "保存失败，本次更改只在此页有效。";
      tip.hidden = false;
      blocked = true;
    }
  }
  paintStar();
};
byId("booklet").onclick = () => {
  query.value = "";
  mine.setAttribute("aria-pressed", "false");
  list();
  book.showModal();
  const page = byId("letter-list");
  page.scrollTop = 0;
  page.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
};
query.oninput = list;
mine.onclick = () => {
  mine.setAttribute(
    "aria-pressed",
    String(mine.getAttribute("aria-pressed") !== "true"),
  );
  list();
  byId("letter-list").scrollTop = 0;
};
byId("prev").onclick = () => choose(turnLetter(current, -1));
byId("next").onclick = () => choose(turnLetter(current, 1));
byId("today").onclick = () => choose(null);
restore();
document.querySelector(".buttons").hidden = false;
document.querySelector(".keepsakes").hidden = false;
window.addEventListener("pageshow", restore);
window.addEventListener("popstate", restore);
window.addEventListener("storage", (e) => {
  if (!e.key || e.key === savedKey) refresh();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
function schedule() {
  const tomorrow = new Date();
  tomorrow.setHours(24, 0, 0, 0);
  setTimeout(
    () => {
      display();
      schedule();
    },
    tomorrow.getTime() - Date.now() + 250,
  );
}
schedule();

const make = byId("make-card");
make.onclick = async () => {
  make.disabled = true;
  make.setAttribute("aria-busy", "true");
  const n = current;
  try {
    const { compose } = await import("./postcard.js");
    if (current === n && !document.querySelector("dialog[open]"))
      compose(n, letters[n - 1], letterLink(location.origin, n));
  } catch {
    tip.hidden = false;
    tip.textContent = "明信片暂时打不开，请刷新后重试。";
  } finally {
    make.disabled = false;
    make.removeAttribute("aria-busy");
  }
};
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      dialog.close();
  });
}

const note = document.querySelector(".saved");
const frames = [...document.querySelectorAll(".frame")];
const viewer = byId("viewer"),
  frame = byId("frame");
let position = 0,
  portrait = false;
function setWall(n) {
  note.hidden = false;
  try {
    localStorage.setItem("lyrain-ely3-wall", String(n));
    localStorage.setItem("lyrain-ely3-cycle", "0");
    localStorage.setItem("lyrain-ely3-dailyWall", "0");
    note.querySelector("span").textContent =
      "已换上「" + frames[n].querySelector("h3").textContent + "」";
    note.querySelector("a").hidden = false;
  } catch {
    note.querySelector("span").textContent = "浏览器不允许保存壁纸设置。";
    note.querySelector("a").hidden = true;
  }
}
function showArt(n) {
  position = (n + frames.length) % frames.length;
  const item = frames[position];
  const title = item.querySelector("h3").textContent;
  const base = item.querySelector("a").getAttribute("href").slice(0, -5);
  const fallback = base + (portrait ? "-mobile" : "") + ".webp";
  const size = portrait ? (base.endsWith("/C") ? "portrait" : "phone") : "wide";
  const src = base.replace("/elysia/", "/elysia/fast/") + "-" + size + ".avif";
  byId("view-name").textContent = pad(position + 1) + "　" + title;
  byId("orient").textContent = portrait ? "横版" : "竖版";
  byId("view-source").href = portrait ? src : base + "-wide.webp";
  const status = byId("image-state");
  status.textContent = "载入中…";
  const img = new Image();
  img.alt = title;
  img.decoding = "async";
  img.onload = () => {
    if (img === frame.firstChild)
      status.textContent = img.naturalWidth + " × " + img.naturalHeight;
  };
  img.onerror = () => {
    if (img !== frame.firstChild) return;
    if (img.getAttribute("src") !== fallback) {
      byId("view-source").href = fallback;
      img.src = fallback;
    } else status.textContent = "图片加载失败，可在新页打开。";
  };
  frame.replaceChildren(img);
  img.src = src;
}
frames.forEach((item, i) => {
  const btn = item.querySelector("[data-wall]");
  btn.hidden = false;
  btn.onclick = () => setWall(i);
  item.querySelector("a").onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !viewer.showModal)
      return;
    e.preventDefault();
    portrait = false;
    showArt(i);
    viewer.showModal();
  };
});
byId("back-art").onclick = () => showArt(position - 1);
byId("next-art").onclick = () => showArt(position + 1);
byId("orient").onclick = () => {
  portrait = !portrait;
  showArt(position);
};
byId("use-art").onclick = () => {
  setWall(position);
  viewer.close();
  note.scrollIntoView({ block: "nearest" });
};
viewer.onkeydown = (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    showArt(position + (e.key === "ArrowLeft" ? -1 : 1));
  }
};
viewer.onclose = () => frame.replaceChildren();
let start;
frame.ontouchstart = (e) => {
  start = e.touches.length === 1 ? e.touches[0] : null;
};
frame.ontouchend = (e) => {
  if (!start || e.touches.length) return;
  const end = e.changedTouches[0],
    dx = end.clientX - start.clientX;
  if (
    Math.abs(dx) > 55 &&
    Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.5
  )
    showArt(position + (dx < 0 ? 1 : -1));
  start = null;
};
