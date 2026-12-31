import { parseHistory, toggleSaved } from "./watchlist-state.js";
const key = "lyrain-library-history";
const normal = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}]/gu, "");
const shelves = [...document.querySelectorAll(".shelf")];
const entries = shelves.flatMap((shelf, i) => {
  const list = document.querySelector(".chooser").children[i].textContent;
  const extra = list + " " + shelf.querySelector("h2").textContent;
  return [...shelf.querySelectorAll(".works article")].map((item) => ({
    item,
    shelf,
    title: item.querySelector("h3").textContent,
    id: new URLSearchParams(item.querySelector(".item").hash.slice(1)).get(
      "read",
    ),
    btn: item.querySelector("button"),
    text: normal(extra + item.textContent),
  }));
});
const input = document.querySelector("#pick-search"),
  only = document.querySelector("#only-saved");
const count = document.querySelector("#pick-count"),
  tip = document.querySelector("#pick-tip");
let records = {},
  starred = false;
function refresh() {
  try {
    records = parseHistory(localStorage.getItem(key));
    tip.hidden = true;
    return true;
  } catch {
    tip.hidden = false;
    tip.textContent = "无法读取本机书影收藏，原记录未更改。";
    return false;
  }
}
function paint() {
  const words = input.value.trim().split(/\s+/).map(normal);
  let hits = 0,
    saved = 0;
  for (const { id, item, title, text, btn } of entries) {
    const pinned = !!records[id]?.saved;
    if (pinned) saved++;
    item.hidden =
      (starred && !pinned) || !words.every((word) => text.includes(word));
    if (!item.hidden) hits++;
    btn.textContent = pinned ? "♥ 已收藏" : "♡ 收藏";
    btn.setAttribute("aria-pressed", String(pinned));
    btn.setAttribute(
      "aria-label",
      (pinned ? "取消收藏" : "收藏") + " · " + title,
    );
    btn.hidden = false;
  }
  shelves.forEach((s) => {
    s.hidden = !s.querySelector("article:not([hidden])");
  });
  only.setAttribute("aria-pressed", String(starred));
  only.textContent = "只看收藏 " + saved;
  count.textContent = hits ? hits + " 部作品" : "没有匹配的作品";
  document.querySelector("#clear-picks").hidden = !starred && !input.value;
}
function clear() {
  input.value = "";
  starred = false;
  paint();
}
for (const { btn, id, title } of entries) {
  btn.onclick = () => {
    if (!refresh()) return;
    try {
      const next = toggleSaved(records, id, title, Date.now());
      localStorage.setItem(key, JSON.stringify(next));
      records = next;
      paint();
      if (starred && !records[id].saved) only.focus({ preventScroll: true });
    } catch {
      tip.hidden = false;
      tip.textContent = "收藏未保存，请检查浏览器的存储设置。";
    }
  };
}
input.oninput = paint;
only.onclick = () => {
  starred = !starred;
  paint();
};
document.querySelector("#clear-picks").onclick = () => {
  clear();
  input.focus();
};
for (const link of document.querySelectorAll(
  ".chooser a,.favorites a[href^='#']",
))
  link.onclick = clear;
function revealHash() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.closest(".shelf") && target.closest("[hidden]")) {
    clear();
    target.scrollIntoView();
  }
}
document.querySelector("#filters").hidden = false;
refresh();
paint();
revealHash();
addEventListener("hashchange", revealHash);
addEventListener("pageshow", (e) => {
  if (e.persisted) {
    refresh();
    paint();
    revealHash();
  }
});
addEventListener("storage", (e) => {
  if (e.key === key || !e.key) {
    refresh();
    paint();
  }
});
