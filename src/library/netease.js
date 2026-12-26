import { catalog, cloudUrl, filterMusic, playlistId } from "./cn-catalog.js";
const $ = (s) => document.querySelector(s);
function read(key) {
  try {
    const data = JSON.parse(localStorage.getItem("lyrain-cloud-" + key));
    if (Array.isArray(data)) return data;
  } catch {}
  return [];
}
function el(name, text) {
  const node = document.createElement(name);
  node.textContent = text;
  return node;
}
function external(text, url) {
  const a = el("a", text);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
let cache;
export function openCloud() {
  const root = $("#cloud-room");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "1";
  const category = $("#cloud-category"),
    field = $("#cloud-query"),
    status = $("#cloud-status"),
    more = $("#cloud-next"),
    list = $("#cloud-results");
  const fav = new Map(
    read("songs")
      .filter(
        (s) =>
          s &&
          cloudUrl("song", s.id) &&
          typeof s.title === "string" &&
          typeof s.artist === "string",
      )
      .map((s) => [s.id, { ...s, places: new Map() }]),
  );
  const links = new Map(
    read("links")
      .filter(
        (s) => s && cloudUrl("playlist", s.id) && typeof s.name === "string",
      )
      .map((s) => [s.id, s.name]),
  );
  let only = false,
    loaded = false,
    rows = [],
    limit = 24;
  const store = (k, v) => {
    try {
      localStorage.setItem("lyrain-cloud-" + k, JSON.stringify(v));
    } catch {
      status.textContent = "无法保存到本机，请检查存储权限。";
    }
  };
  function draw() {
    const term = field.value.trim();
    const found = filterMusic(
      only ? [...fav.values()].reverse() : rows,
      term,
      category.value,
    );
    status.textContent = found.length
      ? found.length + " 首 · 在网易云网页打开"
      : only
        ? "没有对应的收藏"
        : !loaded
          ? "榜单暂不可用，仍可去网易云搜索"
          : term
            ? "榜单未收录，试试去网易云搜索"
            : "暂无歌曲";
    $("#cloud-saved").setAttribute("aria-pressed", String(only));
    const origin = $("#cloud-origin");
    origin.hidden = !category.value;
    if (category.value)
      origin.href = cloudUrl("discover/toplist", category.value);
    list.replaceChildren(
      ...found.slice(0, limit).map((row, i) => {
        const item = el("div", ""),
          info = el("div", ""),
          heart = el("button", ""),
          a = external("听歌 ↗", cloudUrl("song", row.id));
        const pos = category.value ? row.places.get(category.value) : i + 1;
        const name = el("strong", row.title),
          artist = el("small", row.artist);
        info.append(name, artist);
        info.title = row.title + " · " + row.artist;
        const update = () => {
          heart.textContent = fav.has(row.id) ? "♥" : "♡";
          heart.ariaLabel =
            (fav.has(row.id) ? "取消收藏 " : "收藏 ") + row.title;
          heart.setAttribute("aria-pressed", String(fav.has(row.id)));
        };
        update();
        heart.onclick = () => {
          if (fav.has(row.id)) fav.delete(row.id);
          else fav.set(row.id, row);
          if (only) draw();
          else update();
          store(
            "songs",
            [...fav.values()].map(({ id, title, artist }) => ({
              id,
              title,
              artist,
            })),
          );
        };
        a.ariaLabel = "在网易云打开 " + row.title + " " + row.artist;
        item.append(el("small", String(pos).padStart(2, "0")), info, heart, a);
        return item;
      }),
    );
    more.hidden = found.length <= limit;
  }
  const reset = () => {
    limit = 24;
    draw();
  };
  field.oninput = reset;
  category.onchange = () => {
    only = false;
    reset();
  };
  $("#cloud-saved").onclick = () => {
    only = !only;
    category.value = "";
    field.value = "";
    reset();
  };
  more.onclick = () => {
    limit += 24;
    draw();
  };
  $("#cloud-form").onsubmit = (e) => {
    e.preventDefault();
    if (!field.value.trim()) {
      field.focus();
      return;
    }
    window.open(
      cloudUrl("search", field.value),
      "_blank",
      "noopener,noreferrer",
    );
  };
  function bookmarks() {
    $("#saved-links").replaceChildren(
      ...[...links].reverse().map(([id, name]) => {
        const row = el("div", ""),
          remove = el("button", "移除");
        remove.ariaLabel = "移除 " + name;
        remove.onclick = () => {
          links.delete(id);
          saveLinks();
        };
        row.append(external(name + " ↗", cloudUrl("playlist", id)), remove);
        return row;
      }),
    );
  }
  function saveLinks() {
    bookmarks();
    store(
      "links",
      [...links].map(([id, name]) => ({ id, name })),
    );
  }
  $("#cloud-bookmarks").onclick = () => {
    const box = $("#cloud-links");
    box.hidden = !box.hidden;
    $("#cloud-bookmarks").setAttribute("aria-expanded", String(!box.hidden));
    if (!box.hidden) bookmarks();
  };
  $("#link-form").onsubmit = (e) => {
    e.preventDefault();
    const input = $("#link-url"),
      id = playlistId(input.value);
    if (!id) {
      input.setCustomValidity("请填写网易云网页版歌单链接或数字 ID");
      input.reportValidity();
      input.oninput = () => input.setCustomValidity("");
      return;
    }
    links.set(id, $("#link-title").value.trim() || "歌单 " + id);
    saveLinks();
    e.target.reset();
  };
  async function load() {
    try {
      const data =
        cache ??
        (await fetch("/cn-charts.json", {
          credentials: "omit",
          signal: AbortSignal.timeout(8500),
        }).then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        }));
      if (!root.isConnected) return;
      rows = catalog(data.lists);
      if (!rows.length) throw Error();
      cache = data;
      loaded = true;
      const lists = Object.entries(data.lists);
      for (const [id, l] of lists) {
        category.add(new Option(l.genre + " · " + l.entries.length, id));
      }
      const dates = lists.map(([, l]) => l.date).sort();
      $("#cloud-meta").textContent =
        rows.length +
        " 首 · " +
        lists.length +
        " 个榜单 · " +
        (dates[0] === dates.at(-1)
          ? dates[0]
          : "部分榜单更新于 " + dates.at(-1));
      for (const row of rows) if (fav.has(row.id)) fav.set(row.id, row);
    } catch {
      if (!root.isConnected) return;
      const retry = el("button", "重新加载榜单");
      retry.onclick = () => {
        retry.disabled = true;
        load();
      };
      $("#cloud-meta").replaceChildren(retry);
    }
    draw();
  }
  void load();
}
