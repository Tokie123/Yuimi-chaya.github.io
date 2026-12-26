import { episodeKey, episodeRanges, timeLabel } from "./playback.js";
import { sameEpisode } from "./connections.js";

const $ = (s) => document.querySelector(s);
function button(text, click) {
  const el = document.createElement("button");
  el.textContent = text;
  el.onclick = click;
  return el;
}
function caption(el, text) {
  const small = document.createElement("small");
  small.textContent = text;
  el.append(small);
  return small;
}
const pressed = (el, on) => el.setAttribute("aria-pressed", String(on));
export function createWatch({
  choose,
  switchTo,
  prefs,
  persist,
  probe,
  lookup,
}) {
  const tabs = [...document.querySelectorAll("[data-watch-tab]")];
  const total = $("#episode-total"),
    ranges = $("#episode-ranges"),
    grid = $("#episodes");
  const order = $("#order-episodes"),
    mode = $("#episode-mode"),
    auto = $("#auto-next");
  const badges = new Map();
  let road,
    index,
    log,
    range = 0;
  function tab(key) {
    for (const b of tabs) {
      const on = b.dataset.watchTab === key;
      pressed(b, on);
      const pane = document.getElementById(b.getAttribute("aria-controls"));
      pane.hidden = !on;
      if (on && key === "comments") pane.open = true;
    }
  }
  for (const b of tabs) b.onclick = () => tab(b.dataset.watchTab);
  $("#current-road").onclick = () => tab("roads");
  $("#probe-roads").onclick = probe;
  $("#watch-lookup").onclick = lookup;
  function draw() {
    if (!road) return;
    const parts = road.parts;
    const groups = episodeRanges(parts.length);
    const { start, end } = groups[range];
    ranges.replaceChildren();
    if (groups.length > 1) {
      const buttons = groups.map(({ start, end }, i) => {
        const b = button(start + 1 + "–" + end, () => {
          range = i;
          draw();
        });
        pressed(b, i === range);
        return b;
      });
      ranges.append(...(prefs.reverse ? buttons.reverse() : buttons));
      const active = ranges.querySelector('[aria-pressed="true"]');
      ranges.scrollLeft +=
        active.getBoundingClientRect().left -
        ranges.getBoundingClientRect().left -
        (ranges.clientWidth - active.offsetWidth) / 2;
    }
    grid.classList.toggle("as-list", !!prefs.list);
    const buttons = parts.slice(start, end).map(({ title }, offset) => {
      const i = start + offset,
        key = episodeKey(title),
        at = log[key];
      const selected = i === index;
      const state = selected
        ? "当前集"
        : at === -1
          ? "已看完"
          : at > 0
            ? "看到 " + timeLabel(at)
            : "";
      const label = !prefs.list && key.startsWith("ep:") ? key.slice(3) : title;
      const b = button(label, () => {
        if (!selected) choose(i, at > 0 ? at : 0);
      });
      b.title = title + (state ? " · " + state : "");
      b.ariaLabel = b.title;
      b.dataset.episode = String(i);
      pressed(b, selected);
      if (state && prefs.list) caption(b, state);
      if (at === -1) b.className = "watched";
      else if (at > 0) b.className = "started";
      return b;
    });
    grid.replaceChildren(...(prefs.reverse ? buttons.reverse() : buttons));
    grid.scrollTop = 0;
  }
  function locate() {
    if (!road) return;
    tab("episodes");
    range = episodeRanges(road.parts.length).findIndex((g) => index < g.end);
    draw();
    const active = grid.querySelector('[aria-pressed="true"]');
    grid.scrollTop +=
      active.getBoundingClientRect().top -
      grid.getBoundingClientRect().top -
      (grid.clientHeight - active.offsetHeight) / 2;
  }
  $("#locate-episode").onclick = locate;
  for (const [el, field] of [
    [order, "reverse"],
    [mode, "list"],
    [auto, "autoNext"],
  ]) {
    pressed(el, field === "autoNext" ? prefs[field] !== false : !!prefs[field]);
    el.onclick = () => {
      prefs[field] = el.getAttribute("aria-pressed") !== "true";
      pressed(el, prefs[field]);
      persist();
      if (el !== auto) draw();
    };
  }
  function unavailable(label) {
    $("#current-road strong").textContent = label;
    tab("roads");
  }
  function reset(item) {
    $("#probe-roads").hidden = true;
    auto.hidden = true;
    road = null;
    badges.clear();
    grid.replaceChildren();
    ranges.replaceChildren();
    $("#road-list").replaceChildren();
    $("#current-road strong").textContent = "加载中";
    $("#road-count").textContent =
      total.textContent =
      $("#watch-status").textContent =
        "";
    $('[data-watch-tab="comments"]').disabled = !item.id;
    tab("episodes");
  }
  function render(roads, name, n, history) {
    road = roads.find((r) => r.name === name);
    const part = road.parts[n];
    index = n;
    log = history.episodeLog || {};
    $("#watch-status").textContent = part.title;
    $("#current-road strong").textContent = name;
    total.textContent = road.parts.length + " 集";
    $("#road-count").textContent = roads.length;
    auto.hidden = road.kind !== "direct";
    badges.clear();
    let direct = false;
    $("#road-list").replaceChildren(
      ...roads.map((r) => {
        const current = r === road;
        const target = current ? n : sameEpisode(r.parts, part.title);
        const row = button(r.name, () => switchTo(r.name, target));
        pressed(row, current);
        row.disabled = target < 0;
        row.title = current
          ? "当前线路"
          : target < 0
            ? "未匹配到本集"
            : "切换到 " + r.parts[target].title;
        const badge = caption(
          row,
          target < 0
            ? "本集缺失"
            : r.kind === "direct"
              ? "测速中…"
              : r.kind === "official"
                ? "官方播放器"
                : "内嵌播放",
        );
        if (target >= 0 && r.kind === "direct") {
          direct = true;
          badges.set(r.name, badge);
        }
        return row;
      }),
    );
    $("#probe-roads").hidden = !direct;
    locate();
  }
  function status(name, r) {
    const el = badges.get(name);
    if (el)
      el.textContent = !r
        ? "测速中…"
        : r.status === "ok"
          ? r.latency +
            " ms" +
            (Number.isFinite(r.quality) ? " · " + r.quality + " 分" : "")
          : r.status === "failed"
            ? "请求失败"
            : "待验证";
  }
  return { render, tab, reset, status, unavailable };
}
