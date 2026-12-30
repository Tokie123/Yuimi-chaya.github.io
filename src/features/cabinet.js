// Native lazy loading can queue several offscreen cards over a slow connection.
const reveal = (link) => {
  const image = link.querySelector("img[data-near]");
  if (image) {
    image.src = image.dataset.near;
    image.removeAttribute("data-near");
  }
};
const watcher =
  window.IntersectionObserver &&
  new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          reveal(entry.target);
          watcher.unobserve(entry.target);
        }
    },
    { rootMargin: "100px 0px" },
  );
for (const link of document.querySelectorAll(".photo")) {
  if (watcher) watcher.observe(link);
  else reveal(link);
}
const $ = (s) => document.querySelector(s);
const sections = [...document.querySelectorAll(".shelf")];
const tabs = [...document.querySelectorAll("[data-filter]")];
const query = $("#filter"),
  toggle = $("#stars"),
  key = "lyrain-cabinet-hearts-v1";
let only = false,
  fav = new Set(),
  blocked = false;
const normalize = (s) => s.normalize("NFKC").toLowerCase().trim();
function read() {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(data)) throw new Error();
    fav = new Set(data.filter((v) => typeof v === "string"));
  } catch {
    blocked = true;
  }
}
function paint() {
  const terms = normalize(query.value).split(/\s+/);
  const active =
    sections.find((s) => "#" + s.id === location.hash)?.id || "all";
  let count = 0;
  for (const tab of tabs) {
    if (tab.dataset.filter === active) tab.setAttribute("aria-current", "true");
    else tab.removeAttribute("aria-current");
  }
  for (const section of sections) {
    let found = false;
    for (const card of section.querySelectorAll("[data-id]")) {
      const liked = fav.has(card.dataset.id);
      const button = card.querySelector(".heart");
      button.textContent = liked ? "♥" : "♡";
      button.setAttribute("aria-pressed", String(liked));
      card.hidden =
        (active !== "all" && section.id !== active) ||
        (only && !liked) ||
        !terms.every((t) => normalize(card.dataset.words).includes(t));
      if (!card.hidden) {
        count++;
        found = true;
      }
    }
    section.hidden = !found;
  }
  toggle.setAttribute("aria-pressed", String(only));
  toggle.textContent = (only ? "♥" : "♡") + " 只看喜欢 " + fav.size;
  $("#showing").textContent = count + " 件馆藏";
  $("#empty").hidden = !!count;
  if (blocked)
    $("#problem").textContent = "本机存储不可用，新的喜欢只在当前页面有效。";
}
for (const btn of document.querySelectorAll(".heart"))
  btn.onclick = () => {
    const id = btn.closest("[data-id]").dataset.id;
    if (!blocked) read();
    fav.has(id) ? fav.delete(id) : fav.add(id);
    if (!blocked)
      try {
        localStorage.setItem(key, JSON.stringify([...fav]));
      } catch {
        blocked = true;
      }
    paint();
  };
function select(hash) {
  if (location.hash !== hash) history.replaceState(history.state, "", hash);
  paint();
}
tabs.forEach(
  (t) =>
    (t.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      select(t.hash);
    }),
);
$("#reset").onclick = () => {
  query.value = "";
  only = false;
  select("#shelves");
  query.focus();
};
toggle.onclick = () => {
  only = !only;
  paint();
};
query.oninput = paint;
window.addEventListener("hashchange", paint);
window.addEventListener("pageshow", () => {
  if (!blocked) read();
  paint();
});
window.addEventListener("storage", (e) => {
  if (e.key === key || !e.key) {
    read();
    paint();
  }
});
read();
paint();
