import { json, url } from "./sources";
import { checkEndpoint } from "./connections";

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
function picture(src) {
  const i = node("img");
  i.alt = "";
  i.loading = "lazy";
  i.decoding = "async";
  i.onerror = () => {
    i.onerror = null;
    i.src = "/library/unannounced.svg";
  };
  try {
    i.src = url(src);
  } catch {
    i.onerror();
  }
  return i;
}
const local = new Map();
function once(path) {
  if (!local.has(path))
    local.set(
      path,
      json(path, AbortSignal.timeout(6500)).catch(() => {
        local.delete(path);
        return null;
      }),
    );
  return local.get(path);
}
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
  if (item.sources.length || item.sites || item.official) meta.append(follow);
  let chart = histogram();
  hero.append(bg, poster, meta, chart);
  if (id) footer.append(external("Bangumi ↗", relatedURL(id)));
  if (ui.canPlay || ui.canSearch || item.official)
    footer.append(
      btn(
        ui.canPlay
          ? "▶　开始观看"
          : item.official
            ? "▶　官方视频"
            : "查找播放源",
        () => ui.pick(item),
        "accent",
      ),
    );
  else if (item.sources.length || item.sites || ui.disabled)
    footer.append(btn("管理播放源", ui.manage));
  else footer.append(node("span", "本期目录暂未匹配"));
  root.replaceChildren(hero, nav, content, footer);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const base = "https://api.bgm.tv/v0/subjects/" + id;
  const active = () => dialog.open && hero.isConnected;
  const detail = id
    ? once("/library/profile-" + (id % 12) + ".json?v=8").then(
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
    for (const b of nav.children)
      b.setAttribute("aria-pressed", String(b.dataset.key === key));
    const page = node("div");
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
      });
      return;
    }
    page.textContent = "正在加载…";
    if (key === "comments") {
      once("/library/comments.json?v=8").then((list) => {
        if (!present()) return;
        page.replaceChildren();
        const comments = list?.[id] || [];
        for (const [user, score, body, time] of comments) {
          const row = node("div", null, "note-row");
          row.append(
            node("strong", user),
            node("time", new Date(time * 1000).toISOString().slice(0, 10)),
            node("b", score ? "★ " + score : ""),
            node("p", body),
          );
          page.append(row);
        }
        if (!comments.length)
          page.append(node("p", "这部作品还没有本地短评。"));
        if (id)
          page.append(
            external("查看 Bangumi 最新吐槽 ↗", relatedURL(id) + "/comments"),
          );
      });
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
          if (row.images?.small) el.append(picture(row.images.small));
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
const sites = {
  DM84: (id) => "https://dm84.top/v/" + id + ".html",
  aafun: (id) => "https://www.moonci.com/anime/" + id + ".html",
};
// Present the provider's own public episode page, never inject its markup into Lyrain.
function sitePlayer(name, id, item) {
  const modal = $("#site-player"),
    screen = $("#site-screen"),
    select = $("#site-episode");
  $("#site-name").textContent = name + " · " + item.title;
  const official = name === "YouTube";
  select.replaceChildren(
    ...(official
      ? item.official.map(([label, video]) => new Option(label, video))
      : Array.from(
          { length: item.siteEpisodes?.[name] || item.size || 1 },
          (_, i) => new Option("第 " + (i + 1) + " 集", String(i + 1)),
        )),
  );
  const change = () => {
    const href = official
      ? "https://www.youtube.com/watch?v=" + select.value
      : "https://dm84.top/p/" + id + "-1-" + select.value + ".html";
    const frame = node("iframe");
    frame.title = name + " · " + item.title;
    frame.sandbox = "allow-scripts allow-same-origin allow-presentation";
    frame.allow = "fullscreen; picture-in-picture";
    frame.referrerPolicy = official
      ? "strict-origin-when-cross-origin"
      : "no-referrer";
    frame.src = official
      ? "https://www.youtube-nocookie.com/embed/" + select.value
      : href;
    $("#site-open").href = href;
    screen.replaceChildren(frame);
  };
  select.onchange = change;
  modal.onclose = () => screen.replaceChildren();
  modal.showModal();
  change();
}
export async function chooseSource(item, config, checked = null) {
  const { names, prefer, start, routeFile, refresh } = config;
  const modal = $("#chooser"),
    list = node("div");
  $("#choice-list").replaceChildren(list);
  const count = names.filter(
    (n) => item.sources.includes(n) || item.sites?.[n],
  ).length;
  $("#choice-info").textContent = "「" + item.title + "」";
  const report = node("div", null, "lookup-status");
  report.setAttribute("role", "status");
  const failed = checked?.filter(([, parts]) => !parts).map(([n]) => n) || [];
  const summary = node(
    "span",
    count
      ? count + " 个来源匹配"
      : item.official
        ? "官方发布 · 需能访问 YouTube"
        : "本地目录未匹配",
  );
  if (checked) {
    const ok = checked.length - failed.length;
    summary.textContent =
      (ok ? "已查 " + ok + " 个源" : "本次查源未完成") +
      (count ? " · 共 " + count + " 个匹配" : ok ? " · 未找到同季正片" : "") +
      (failed.length ? " · " + failed.length + " 个源请求失败" : "");
  }
  report.append(summary);
  list.append(report);
  const update = btn("更新线路", async () => {
    update.disabled = true;
    update.textContent = "查询中…";
    summary.textContent = "正在核对来源目录和分季…";
    try {
      const rows = await refresh(item);
      if (list.isConnected && modal.open) chooseSource(item, config, rows);
    } catch {
      summary.textContent =
        "查询暂时失败" + (count ? "，已保留原线路" : "，请稍后重试");
      update.disabled = false;
      update.textContent = "重试";
    }
  });
  if (refresh) report.append(update);
  if (item.official?.length) {
    const row = node("details"),
      header = node("summary");
    row.open = !count;
    header.append(
      node("strong", "官方视频"),
      node("span", "YouTube · " + item.official.length + " 条"),
    );
    const play = btn(item.official[0][0], () =>
      sitePlayer("YouTube", null, item),
    );
    play.append(node("span", "▶ 官方播放器"));
    row.append(
      header,
      play,
      external(
        "在 YouTube 打开 ↗",
        "https://www.youtube.com/watch?v=" + item.official[0][1],
      ),
    );
    list.append(row);
  }
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  const picked =
    names.includes(prefer) &&
    (item.sources.includes(prefer) || item.sites?.[prefer])
      ? prefer
      : item.sources.find((n) => names.includes(n)) ||
        names.find((n) => item.sites?.[n]);
  const routes =
    item.index != null || item.episodeRoutes
      ? Promise.resolve(item.episodeRoutes || routeFile(item)).catch(() => null)
      : null;
  const matched = (n) => Number(!!item.sites?.[n] || item.sources.includes(n));
  for (const name of [...names].sort((a, b) => matched(b) - matched(a))) {
    const match = item.sites?.[name],
      native = item.sources.includes(name);
    const row = node("details"),
      label = node("summary"),
      status = node(
        "span",
        match || native
          ? match && item.siteEpisodes?.[name]
            ? item.siteEpisodes[name] + " 集"
            : "1 条"
          : failed.includes(name)
            ? "请求失败"
            : checked?.some(([n]) => n === name)
              ? "无匹配"
              : "目录未匹配",
      );
    if (failed.includes(name) && !native) row.dataset.error = "true";
    label.append(node("strong", name), status);
    row.append(label);
    list.append(row);
    row.open = name === picked;
    if (match && sites[name] && /^\d+$/.test(match[0])) {
      // Moonci relies on a same-origin top-level player and cannot run embedded.
      const play =
        name === "DM84"
          ? btn(match[1], () => sitePlayer(name, match[0], item))
          : external(
              match[1],
              "https://www.moonci.com/anime/" + match[0] + "/play/1-1.html",
            );
      play.append(
        node("span", name === "DM84" ? "▶ 来源站播放" : "月之祠播放 ↗"),
      );
      const a = external(
        name === "aafun" ? "月之祠 · 完整目录 ↗" : "DM84 · 完整目录 ↗",
        sites[name](match[0]),
      );
      row.append(play, a);
    } else if (native) {
      const play = btn(item.title, () => {
        modal.close();
        start(name);
      });
      play.append(node("span", "▶ 站内播放"));
      row.append(play);
      void (async () => {
        const data = await routes;
        if (!list.isConnected || !modal.open) return;
        const src =
          item.custom?.get(name)?.[0]?.url ||
          data?.find(([n]) => n === name)?.[1][0]?.[1];
        if (!src) {
          status.textContent = "检索失败";
          row.dataset.error = "true";
          play.replaceWith(
            btn("重新检索", () =>
              chooseSource(item, { ...config, prefer: name }),
            ),
          );
          return;
        }
        const length =
          item.custom?.get(name)?.length ||
          data?.find(([n]) => n === name)?.[1].length;
        const countLabel = length + " 集 · ";
        status.textContent = countLabel + "检测中";
        try {
          const r = await checkEndpoint(src);
          status.textContent =
            r.status === "ok"
              ? countLabel + r.latency + " ms"
              : r.status === "failed"
                ? countLabel + "检测失败"
                : countLabel + "待验证";
        } catch {
          status.textContent = countLabel + "待验证";
        }
      })();
    } else
      row.append(
        node(
          "p",
          failed.includes(name)
            ? "本次未能连接该源，请稍后重试。"
            : "此源已收录目录中没有同季条目。",
        ),
      );
  }
  if (!count && !item.official && refresh && !checked) update.click();
}
