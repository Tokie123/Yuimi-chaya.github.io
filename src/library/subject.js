import { loadArt, releaseArt } from "./art.js";
import { json, url } from "./sources";
import { checkStream } from "./stream-check.js";
import { sameEpisode } from "./connections";

const $ = (s) => document.querySelector(s);
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
const btn = (label, fn, cls) => {
  const b = node("button", label, cls);
  b.onclick = fn;
  return b;
};
function external(label, href) {
  const a = node("a", label);
  a.href = url(href);
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
function picture(src, deferred = false) {
  const i = node("img");
  i.alt = "";
  i.loading = "lazy";
  i.decoding = "async";
  const fallback = () => {
    i.src = "/library/unannounced.svg";
  };
  try {
    loadArt(i, src ? url(src) : null, fallback, deferred);
  } catch {
    fallback();
  }
  return i;
}
const local = new Map();
// Reuse the last successful metadata response if the network stalls.
async function metadata(path) {
  const cache = await window.caches
    ?.open("lyrain-metadata-v1")
    .catch(() => null);
  const saved = await cache?.match(path).catch(() => null);
  let previous;
  try {
    if (saved) previous = await saved.json();
  } catch {}
  const age = Date.now() - Number(saved?.headers.get("x-saved-at"));
  if (previous && age < 1800000) return previous;
  async function request() {
    const value = await json(path, AbortSignal.timeout(7500));
    if (value && cache)
      void cache
        .put(
          path,
          Response.json(value, {
            headers: { "x-saved-at": String(Date.now()) },
          }),
        )
        .catch(() => {});
    return value;
  }
  if (previous) {
    void request()
      .then((value) => local.set(path, Promise.resolve(value)))
      .catch(() => {});
    return previous;
  }
  return request().catch(request);
}
function once(path) {
  if (!local.has(path))
    local.set(
      path,
      (path.startsWith("/library/api/read/bgm/")
        ? metadata(path)
        : json(path, AbortSignal.timeout(6500))
      ).catch(() => {
        local.delete(path);
        return null;
      }),
    );
  return local.get(path);
}
export const bgm = "/library/api/read/bgm/";
export function showReviews(container, id) {
  container.replaceChildren();
  if (!id) {
    container.append(node("p", "暂无吐槽"));
    return () => {};
  }
  const controller = new AbortController();
  const tail = node("div", null, "review-tail");
  tail.setAttribute("role", "status");
  container.append(tail);
  const seen = new Set();
  let index = 0,
    busy = false,
    finished = false;
  const observer =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) void load();
          },
          { rootMargin: "0px 0px 240px 0px" },
        )
      : null;
  function append(rows) {
    const fragment = document.createDocumentFragment();
    for (const [user, score, body, time] of rows) {
      const key = JSON.stringify([user, time, body]);
      if (seen.has(key)) continue;
      seen.add(key);
      const row = node("div", null, "note-row");
      row.append(
        node("strong", user),
        node("time", new Date(time * 1000).toISOString().slice(0, 10)),
        node("b", score ? "★ " + score : ""),
        node("p", body),
      );
      fragment.append(row);
    }
    tail.before(fragment);
  }
  async function load() {
    if (busy || finished || controller.signal.aborted) return;
    busy = true;
    observer?.disconnect();
    tail.textContent = "正在加载吐槽…";
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 12000);
    const cancel = () => request.abort();
    controller.signal.addEventListener("abort", cancel);
    try {
      const data = await json(bgm + id + "/comments/" + index, request.signal);
      if (controller.signal.aborted) return;
      if (!Array.isArray(data.rows) || typeof data.more !== "boolean")
        throw Error();
      if (index === 0 && seen.size) {
        tail.parentNode.replaceChildren(tail);
        seen.clear();
      }
      append(data.rows);
      index++;
      finished = !data.more;
      if (finished)
        tail.textContent = seen.size
          ? "已显示全部 " + seen.size + " 条吐槽"
          : "暂无吐槽";
      else {
        tail.replaceChildren(btn("加载更多吐槽", load));
        observer?.observe(tail);
      }
    } catch {
      if (controller.signal.aborted) return;
      if (!index && !seen.size) {
        const snapshot = await once("/library/comments.json?v=8");
        if (controller.signal.aborted) return;
        append(snapshot?.[id] || []);
      }
      tail.replaceChildren(
        node("span", !index && seen.size ? "当前显示缓存吐槽" : "吐槽加载失败"),
        btn("重试", load),
      );
    } finally {
      clearTimeout(timeout);
      controller.signal.removeEventListener("abort", cancel);
      busy = false;
    }
  }
  void load();
  return () => {
    observer?.disconnect();
    controller.abort();
  };
}
let stopSubjectReviews;
export const subjectInfo = (id) => once(bgm + id);
const relatedURL = (id) => "https://bgm.tv/subject/" + id;

function histogram(rating) {
  const wrap = node("div", null, "histogram");
  wrap.append(node("strong", "评分分布"));
  if (!rating?.total || !rating.count) {
    wrap.append(node("p", "暂无评分分布"));
    return wrap;
  }
  const bars = node("div"),
    max = Math.max(...Object.values(rating.count), 1);
  for (let score = 1; score <= 10; score++) {
    const count = rating.count[score] || 0;
    const b = node("span", score);
    b.dataset.tip =
      ((count / rating.total) * 100).toFixed(2) +
      "% · " +
      count.toLocaleString() +
      " 人";
    b.tabIndex = 0;
    b.ariaLabel = score + " 分，" + b.dataset.tip;
    b.style.setProperty("--bar", (count / max) * 100 + "%");
    bars.append(b);
  }
  wrap.append(bars);
  return wrap;
}
export function showSubject(item, ui) {
  const dialog = $("#subject"),
    id = item.id,
    root = $("#subject-content");
  const hero = node("section", null, "subject-hero"),
    poster = picture(item.cover),
    meta = node("div", null, "subject-meta"),
    nav = node("div", null, "subject-tabs"),
    content = node("section", null, "subject-page"),
    footer = node("div", null, "subject-foot");
  const heading = node("h2", id === 27364 ? "冰菓" : item.title);
  heading.id = "subject-title";
  const bg = picture(item.cover);
  poster.loading = "eager";
  bg.loading = "eager";
  poster.onload = () =>
    poster.classList.toggle(
      "landscape",
      poster.naturalWidth > poster.naturalHeight,
    );
  bg.className = "backdrop";
  const data = node("div"),
    follow = btn("", () => {
      ui.favorite();
      update();
    });
  function update() {
    follow.textContent = ui.saved() ? "♥ 已追" : "♡ 追番";
    follow.setAttribute("aria-pressed", String(!!ui.saved()));
  }
  update();
  meta.append(heading, data);
  if (item.id || item.sources.length || item.sites || item.official)
    meta.append(follow);
  let chart = histogram();
  hero.append(bg, poster, meta, chart);
  if (id) footer.append(external("Bangumi ↗", relatedURL(id)));
  if (ui.canPlay) {
    const resume = ui.history.label;
    const label = resume
      ? "续看 · " + resume
      : item.official && !item.sources.length
        ? "官方播放"
        : "立即播放";
    const play = btn("▶  " + label, ui.play, "accent");
    play.title = label;
    footer.append(
      btn("选源", () => ui.pick(item), "choose"),
      play,
    );
  } else if (ui.canSearch || ui.hasLinks) {
    footer.append(
      btn(
        ui.canSearch ? "查找播放源" : "查看原站链接 ↗",
        () => ui.pick(item),
        "accent",
      ),
    );
  } else if (item.sources.length || item.sites || ui.disabled)
    footer.append(btn("管理播放源", ui.manage));
  else footer.append(node("span", "本期目录暂未匹配"));
  releaseArt(root);
  stopSubjectReviews?.();
  dialog.onclose = () => {
    stopSubjectReviews?.();
    releaseArt(root);
  };
  root.replaceChildren(hero, nav, content, footer);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const base = bgm + id;
  const active = () => dialog.open && hero.isConnected;
  const detail = id
    ? !ui.hasProfile
      ? subjectInfo(id)
      : once("/library/profile-" + (id % 12) + ".json?v=8").then(
          (p) => p?.[id] || once(base),
        )
    : Promise.resolve(null);
  const tabs = [
    ["summary", "概览"],
    ["comments", "吐槽"],
    ["characters", "角色"],
    ["subjects", "关联"],
    ["persons", "制作人员"],
  ];
  const show = (key) => {
    stopSubjectReviews?.();
    stopSubjectReviews = null;
    const attribution = footer.querySelector("a");
    if (attribution) attribution.hidden = key === "comments";
    for (const b of nav.children)
      b.setAttribute("aria-pressed", String(b.dataset.key === key));
    const page = node("div");
    releaseArt(content);
    content.replaceChildren(page);
    const present = () => active() && page.isConnected;
    if (key === "summary") {
      const text = node("p", id ? "正在加载简介…" : "自定义番剧");
      page.append(node("h3", "简介"), text);
      const tags = node("div", null, "subject-tags");
      page.append(tags);
      function display(info) {
        const list =
          info?.tags?.slice(0, 14) ||
          item.tags.filter(Boolean).map((name) => ({ name }));
        tags.replaceChildren(
          ...list.map((t) =>
            node("span", t.name + (t.count ? "  " + t.count : "")),
          ),
        );
      }
      display(null);
      detail.then((info) => {
        if (!present()) return;
        text.textContent =
          info?.summary ||
          [item.year, item.area, item.sources.join(" · ")]
            .filter(Boolean)
            .join(" / ") ||
          "暂无简介";
        display(info);
        if (!info && id)
          page.append(
            btn("重新加载简介", () => {
              local.delete(bgm + id);
              showSubject(item, ui);
            }),
          );
      });
      return;
    }
    page.textContent = "正在加载…";
    if (key === "comments") {
      stopSubjectReviews = showReviews(page, id);
      return;
    }
    const inline = [27364, 464376, 554779, 400602, 328609].includes(id);
    (async () => {
      const saved = inline
        ? await once("/library/credits-" + id + ".json")
        : null;
      const rows = saved?.[key] || (id ? await once(base + "/" + key) : null);
      if (!present()) return;
      page.replaceChildren();
      if (key === "subjects" && ui.related().length) {
        page.append(node("h3", "站内系列 · 按发行时间"));
        for (const s of ui.related())
          page.append(
            btn([s.year, s.title].filter(Boolean).join(" · "), () =>
              ui.visit(s.id),
            ),
          );
        if (rows?.length) page.append(node("h3", "更多关联作品"));
      }
      if (Array.isArray(rows))
        for (const row of rows.slice(0, 60)) {
          const name = row.name_cn || row.name;
          const type =
            key === "characters"
              ? "character"
              : key === "persons"
                ? "person"
                : "subject";
          const el = external("", "https://bgm.tv/" + type + "/" + row.id);
          if (key === "subjects")
            el.onclick = (e) => {
              if (ui.visit(row.id)) e.preventDefault();
            };
          el.className = "credit-row";
          if (row.images?.small) el.append(picture(row.images.small, true));
          el.append(
            node("strong", name),
            node(
              "span",
              [row.relation, row.actors?.map((a) => a.name).join(" / ")]
                .filter(Boolean)
                .join(" · "),
            ),
          );
          page.append(el);
        }
      if (!page.childElementCount && key === "subjects")
        for (const s of ui.related())
          page.append(btn(s.title, () => ui.visit(s.id)));
      if (!page.childElementCount) {
        page.append(node("p", rows ? "暂无相关资料" : "资料暂时无法加载。"));
        if (id)
          page.append(
            btn("重试", () => show(key)),
            external("查看 Bangumi ↗", relatedURL(id)),
          );
      }
    })();
  };
  for (const [key, text] of tabs) {
    const b = btn(text, () => show(key));
    b.dataset.key = key;
    nav.append(b);
  }
  function write(info) {
    const r = info?.rating,
      date = info?.date || item.date || item.year,
      score = r?.score || item.score,
      num = r?.total || item.count;
    data.replaceChildren(
      node(
        "p",
        [
          date ? date + " 开播" : "",
          info?.eps
            ? info.eps + " 话"
            : item.size
              ? "已收录 " + item.size + " 集"
              : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
      node("strong", score ? "★ " + score.toFixed(1) : "暂无评分"),
      node("span", num ? "　" + num.toLocaleString() + " 人评分" : ""),
      node("p", r?.rank ? "Bangumi　#" + r.rank : ""),
    );
    if (r) {
      const next = histogram(r);
      chart.replaceWith(next);
      chart = next;
    }
  }
  write(null);
  detail.then((info) => {
    if (active()) write(info);
  });
  show("summary");
}
export async function chooseSource(item, config, checked = null) {
  const { prefer, label, names, refresh, links, start } = config;
  const modal = $("#chooser"),
    list = node("div"),
    report = node("div", null, "lookup-status");
  const summary = node("span", "正在读取分集目录…");
  report.setAttribute("role", "status");
  report.append(summary);
  list.append(report);
  $("#choice-info").textContent =
    "「" + item.title + "」" + (label ? " · " + label : "");
  $("#choice-list").replaceChildren(list);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  const active = () => list.isConnected && modal.open;
  const roads = await config.roads();
  if (!active()) return;
  const failed = new Set(
    checked?.filter(([, parts]) => !parts).map(([name]) => name),
  );
  let matched = 0;
  for (const kind of ["direct", "embed", "official"]) {
    const group = roads
      .filter((r) => r.kind === kind)
      .sort((a, b) => Number(b.name === prefer) - Number(a.name === prefer));
    if (!group.length) continue;
    list.append(
      node(
        "h3",
        { direct: "站内播放", embed: "内嵌播放", official: "官方播放器" }[kind],
      ),
    );
    for (const road of group) {
      const { name, parts } = road;
      const n = label ? sameEpisode(parts, label) : 0;
      const play = btn(
        name,
        () => {
          modal.close();
          start(name, roads);
        },
        "source-option",
      );
      play.disabled = n < 0;
      if (n >= 0) matched++;
      const count = parts.length + " 集";
      const status = node(
        "span",
        n < 0
          ? "本集缺失"
          : kind === "direct"
            ? count + " · 测速中…"
            : count + " · 内嵌",
      );
      play.append(status);
      list.append(play);
      if (n >= 0 && kind === "direct")
        void checkStream(parts[n].url).then((r) => {
          status.textContent =
            count +
            " · " +
            (r.status === "ok"
              ? r.latency + " ms"
              : r.status === "failed"
                ? "请求失败"
                : "待验证");
        });
    }
  }
  summary.textContent =
    (matched ? matched + " 条可选线路" : "未匹配到站内线路") +
    (failed.size
      ? " · " + failed.size + " 个源请求失败"
      : checked
        ? " · 已更新"
        : "");
  const update = btn("更新线路", async () => {
    update.disabled = true;
    summary.textContent = "正在核对来源目录和分季…";
    try {
      const rows = await refresh(item);
      if (active()) void chooseSource(item, config, rows);
    } catch {
      summary.textContent = matched
        ? "查询失败，已保留原线路"
        : "暂时无法查询，请稍后重试";
      update.disabled = false;
      update.textContent = "重试";
    }
  });
  if (refresh) report.append(update);
  const missing = names.filter(
    (n) => !roads.some((r) => r.name === n) && !item.sites?.[n],
  );
  if (missing.length) {
    const group = node("details");
    group.append(node("summary", "其他来源 · " + missing.length));
    for (const name of missing) {
      const row = node("p", name);
      row.append(
        node(
          "span",
          failed.has(name)
            ? "请求失败"
            : item.sources.includes(name)
              ? "读取失败"
              : "目录未匹配",
        ),
      );
      group.append(row);
    }
    list.append(group);
  }
  if (links.length) {
    const group = node("details");
    group.open = !matched && !refresh;
    group.append(node("summary", "原站链接 · 新窗口打开"));
    for (const [title, href] of links)
      group.append(external(title + " ↗", href));
    list.append(group);
  }
  if (!matched && refresh && !checked) update.click();
}
