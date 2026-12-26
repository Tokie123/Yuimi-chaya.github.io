import { yearData } from "../../../library/annual.js";
import { durationLabel } from "../../../library/moments.js";
import css from "./year.css?inline";
const read = (k, f) => {
  try {
    return JSON.parse(localStorage.getItem("lyrain-" + k)) || f;
  } catch {
    return f;
  }
};
export function showYear() {
  const el = document.createElement("dialog");
  el.className = "yearbook";
  document.body.append(el);
  el.innerHTML =
    '<header><select aria-label="选择年份"></select><button aria-label="关闭年度回忆">×</button></header><section></section><nav><button>‹ 上一页</button><small></small><button>下一页 ›</button></nav>';
  const find = (s) => el.querySelector(s),
    where = find("section"),
    picker = find("select");
  const stats = read("library-stats", {}),
    hearts = read("library-hearts", {}),
    history = read("library-history", {}),
    days = read("ely3-days", []);
  const now = new Date(),
    thisYear = String(now.getFullYear());
  for (const year of [
    ...new Set([
      thisYear,
      ...[...days, ...Object.keys(stats), ...Object.keys(hearts)].map((d) =>
        d.slice(0, 4),
      ),
    ]),
  ]
    .sort()
    .reverse())
    picker.add(new Option(year + " 年", year));
  picker.value = thisYear;
  let page = 0,
    data;
  function line(text, tag = "p") {
    const e = document.createElement(tag);
    e.textContent = text;
    where.append(e);
    return e;
  }
  function render() {
    where.replaceChildren();
    const { read, watch, likes, shows, books, awards, months, hour } = data;
    line(
      ["花庭足迹", "十二个月的故事", "心动书单与片单", "花庭成就"][page],
      "h2",
    );
    if (page === 0) {
      const season = Math.floor(((now.getMonth() + 1) % 12) / 3);
      const garden = line("", "div");
      garden.className = "growing";
      garden.dataset.season = season;
      const items = [
        ...books.map((title) => [title, "✿"]),
        ...shows.map((title) => [title, "✦"]),
      ];
      if (items.length)
        for (const [i, [title, symbol]] of items.slice(0, 60).entries()) {
          const b = document.createElement("button");
          b.textContent = symbol;
          b.title = title;
          b.ariaLabel = title;
          b.style.fontSize = 17 + ((i * 11) % 13) + "px";
          b.onclick = () => (caption.textContent = title);
          garden.append(b);
        }
      else garden.textContent = "第一朵花，等你翻开一本书。";
      const caption = line(
        ["冬雪", "春樱", "夏夜", "秋露"][season] +
          " · " +
          books.length +
          " 朵花，" +
          shows.length +
          " 颗星" +
          (items.length > 60 ? " · 展示前 60 个" : ""),
      );
      line(
        data.days +
          " 天来过花庭 · " +
          (read + watch === 0
            ? "初见花庭"
            : read > watch
              ? "卷中旅人"
              : "光影收藏家"),
        "h3",
      );
      line("阅读 " + durationLabel(read) + "　观影 " + durationLabel(watch));
      if (hour !== null) line("这一年，你常常在 " + hour + " 点钟停留。");
    }
    if (page === 1) {
      const max = Math.max(1, ...months.map((m) => m.book + m.anime));
      for (const [i, m] of months.entries()) {
        const r = line(i + 1 + " 月", "div");
        r.className = "month-bar";
        const bar = document.createElement("i");
        bar.style.width = (100 * (m.book + m.anime)) / max + "%";
        r.append(bar, document.createTextNode(durationLabel(m.book + m.anime)));
      }
    }
    if (page === 2)
      for (const [label, items] of [
        ["读过", books],
        ["追过", shows],
        ["喜欢过", likes],
      ]) {
        line(label + " · " + items.length, "h3");
        line(items.join("　 /　 ") || "这一页还留着空白。");
      }
    if (page === 3) {
      line("按本机累计记录解锁");
      for (const [title, n, max, unit] of awards)
        line(
          (n >= max ? "✦ " : "◇ ") +
            title +
            "　" +
            Math.min(n, max) +
            " / " +
            max +
            " " +
            unit,
          "h3",
        );
      const link = line("写给未来的自己 →", "a");
      link.href = "/post/?capsule=1";
      link.setAttribute("data-astro-reload", "");
    }
    find("nav small").textContent = page + 1 + " / 4";
    find("nav button").disabled = page === 0;
    find("nav button:last-child").disabled = page === 3;
    where.scrollTop = 0;
  }
  picker.onchange = () => {
    page = 0;
    data = yearData(
      stats,
      hearts,
      history,
      days,
      picker.value,
      read("ely3-late", false),
    );
    render();
  };
  find("nav button").onclick = () => {
    page--;
    render();
  };
  find("nav button:last-child").onclick = () => {
    page++;
    render();
  };
  find("header button").onclick = () => el.close();
  el.onclose = () => el.remove();
  const style = document.createElement("style");
  style.textContent = css;
  el.append(style);
  picker.onchange();
  el.showModal();
}
