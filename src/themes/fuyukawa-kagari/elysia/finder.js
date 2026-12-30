import { neededBuckets } from "../../../library/search-shards.js";
import { searchKey, siteUrl } from "./garden-data.js";
import { readList, visitDay } from "./journal.js";
import "./finder.css";
import { normalize, workKey, resultRank } from "../../../library/catalog.js";

// These links are part of the on-demand finder bundle. The launchpad
// works even if the site index is slow or temporarily unavailable.
const shortcuts = [
  ["花庭周刊","/weekly/","周报 每周精选 每周挑战 好站","博客"],
  ["月度手帐","/journal/","手账 日记 碎碎念 月报 记录 年度回顾","envelope"],
  ["爱莉希雅的花园","/elysia/","秘密花园 真我画廊 往世乐土 壁纸 花语 来信","flower"],
  ["主题番单","/library/picks/","站长推荐 追番 动漫 精选","书影"],
  ["花庭夜行线","/night-line/","末班车 黑猫 车票 互动小说 原创故事","moon"],
  ["数字收藏馆","/collection/","壁纸 画师 软件 开发工具 互联网旧物 游戏收藏","作品"],
  ["杂谈与随笔","/blog/","笔记存档 博客 文章","shine"],
  ["花庭书影","/library/","阅读 小说 动漫 番剧 追番 书架","导航"],
].map(row => ["专栏", ...row]);
const sections = new Set(["专栏","周刊","番单","故事","馆藏","文章"]);
export function mountFinder(dialog, actions) {
  const input = dialog.querySelector("input");
  const result = dialog.querySelector(".find-results");
  const status = dialog.querySelector(".find-status");
  const tabs = [...dialog.querySelectorAll(".find-tabs button")];
  let tab = 0, catalog, loading = false, active = 0;
  const tabIds = [0,4,1,2,3];
  let visibleLimit = 40, moved = false;
  const get = key => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const parse = (key, fallback) => {
    try { return JSON.parse(get(key)) ?? fallback; } catch { return fallback; }
  };
  const list = key => {
    const value = parse(key, []);
    return Array.isArray(value) ? value : [];
  };
  let fetching = false, failed = false;
  const term = text => normalize(text) || text.toLowerCase();
  function entry(type, label, detail, full) {
    const book = type === "小说";
    const id = workKey(book ? "book" : "anime", label, book ? "" : detail);
    return {type, label, detail, full, id, title: term(label),
      search: term(type + label + detail + (full ? "站内全文" : ""))};
  }
  const localBooks = JSON.parse(dialog.dataset.books || "[]").map(([title, author]) => entry("小说", title, author, true));
  const chunks=new Map(), requests=new Map();
  let lookup,desired="",delay;
  function getPart(id){
    if(!requests.has(id)){
      const promise=fetch("/indexes/"+id+".json",{signal:AbortSignal.timeout(14000)})
        .then(r=>{if(!r.ok)throw Error();return r.json()})
        .finally(()=>requests.delete(id));
      requests.set(id,promise);
    }
    return requests.get(id);
  }
  // Coalesce input and cap concurrency. An obsolete query may warm the cache,
  // but it cannot replace a newer result list.
  function requestWorks(query,ids) {
    const target=JSON.stringify([query,ids]);
    if (target===desired)return;
    desired=target;
    failed=false;
    fetching=true;
    clearTimeout(delay);
    delay=setTimeout(async()=>{
      if(!lookup && !ids){
        try {lookup=await getPart("lookup")} catch { /* all buckets remain searchable */ }
      }
      if(target!==desired)return;
      const queue=neededBuckets(lookup,query,ids).filter(i=>!chunks.has(i));
      async function worker(){
        while(queue.length && desired===target && dialog.open) {
          const i=queue.shift();
          try {
            const rows=await getPart(i);
            chunks.set(i,rows.map(([name,desc,full])=>entry(i<4?"小说":"番剧",name,desc,full)));
          } catch {if(desired===target)failed=true;}
        }
      }
      await Promise.all([worker(),worker(),worker()]);
      if(target===desired) {
        fetching=false;
        if(dialog.open)refresh();
      }
    },ids?0:160);
  }
  function cancelSearch(){
    clearTimeout(delay);
    desired="";
    failed=fetching=false;
  }
  dialog.addEventListener("close",cancelSearch);
  // Preserve a keyboard selection when a slower second index arrives.
  function refresh() {
    const focus = result.contains(document.activeElement);
    const current = focus ? document.activeElement : moved ? result.children[active] : null;
    const top = result.scrollTop;
    render(visibleLimit);
    if (!current) return;
    const pos = [...result.children].findIndex(item =>
      current.href ? item.href === current.href : item.textContent === current.textContent);
    if (pos < 0) return;
    moved = true;
    active = pos;
    highlight();
    result.scrollTop = top;
    if (focus) result.children[pos].focus({preventScroll:true});
    result.children[pos].scrollIntoView({block:"nearest"});
  }
  function render(limit = 40) {
    visibleLimit = limit;
    moved = false;
    active = 0;
    tabs.forEach((button, i) => button.setAttribute("aria-pressed", String(tabIds[i] === tab)));
    const query = input.value.trim().split(/\s+/).map(term);
    const landing = !tab && !query[0];
    result.classList.toggle("launchpad", landing);
    if (!landing && !catalog && !loading && !indexFailed) void load();
    const hearts = list("lyrain-cabinet-hearts-v1");
    const sites = list("lyrain-garden-favorites");
    const stars = list("lyrain-arcade-favorites");
    const journal = parse("lyrain-arcade-journal-v1", {});
    const reads = readList("reads");
    const days = readList("days");
    const year = new Date().getFullYear();
    const flowers = readList("flowers");
    const all = [
      ...shortcuts,
      ...Object.keys(actions).map(label => ["指令", label, actions[label]]),
      ...[["首页","/"],["花庭星邮局 · 给未来的信","/post/"],["书库 · 站内全文","/library/?type=book&full=1"],["追番日历","/library/?type=calendar"],["花庭导航","/nav/"],["课后游戏室","/games/"],["作品手帐","/projects/"],["关于我","/about/"],["个人网盘","https://pan.lyrain.cn/"]].map(([label,url])=>["站内",label,url]),
      ...(landing ? [] : catalog || []),
      ...list("lyrain-garden-custom").filter(s=>typeof s?.name==="string" && s.url && siteUrl(s.url)===s.url).map(s=>["网站",s.name,s.url,"我的网址 "+(s.desc||"")]),
    ];
    const rows = all.map(([type, label, url, detail = "", id]) => {
      let fav = false, visit, sub = type;
      if (type === "馆藏") fav = hearts.includes(id);
      if (type === "游戏") {
        fav = stars.includes(id);
        visit = journal.history?.[id];
        if (visit) sub += " · " + visit.count + " 次";
      }
      if (type === "网站") { fav = sites.includes(url); detail = searchKey(label, detail, url); }
      if (type === "文章") {
        fav = !!get("lyrain-ely3-saved-" + url);
        visit = reads.find(v => v?.id === url);
        if (visit) sub += " · " + visit.progress + "%";
      }
      return { type, label, url, sub, fav, at: visit?.at || 0, detail, icon: type === "专栏" ? id : null };
    });
    let summary = ["花庭速达","馆藏、文章、书影、网站与游戏","最近阅读、播放和游玩 · 仅存本机","","按标题、主题或作品名查找"][tab];
    let view = rows.filter(row => {
      if (landing && row.type === "网站") return false;
      if (tab === 4 && !sections.has(row.type)) return false;
      if (tab === 1 && !row.fav || tab === 2 && !row.at) return false;
      return query.every(q => term(row.type + row.label + row.detail +
        (typeof row.url === "string" ? row.url : "")).includes(q));
    });
    const history = parse("lyrain-library-history", {});
    const needsWorks = tab !== 4 && (tab ? Object.keys(history).length > 0 : !!query[0]);
    const ids=tab ? Object.keys(history).filter(k=>tab===1?history[k]?.saved:history[k]?.at) : null;
    if(needsWorks)requestWorks(query,ids);
    else cancelSearch();
    if (needsWorks) {
      const index=new Map(localBooks.map(i=>[i.id,i]));
      for(const n of neededBuckets(lookup,query,ids))
        for(const i of chunks.get(n)||[])index.set(i.id,i);
      for(const item of index.values()) {
        const {id, type, full} = item;
        const rec = history[id];
        if ((tab === 1 && !rec?.saved) || (tab >= 2 && !rec?.at)) continue;
        if (tab !== 3 && !query.every(q => item.search.includes(q))) continue;
        const row = {...item, sub: full ? "站内全文" : type, fav: rec?.saved, at: rec?.at || 0};
        if (tab === 3) rows.push(row);
        else view.push(row);
      }
    }
    if ((tab === 0 || tab === 4) && query[0]) {
      const needle = query.join("");
      for (const r of view) {
        const title = r.title || term(r.label);
        r.rank = resultRank(title, needle, query[0], r.full, r.label);
      }
      view.sort((a,b) => b.rank - a.rank || b.at - a.at);
      summary = "找到 " + view.length + " 项";
    }
    if (tab === 4 && !query[0]) view = view.filter(row => row.type !== "专栏");
    if (tab === 2) view.sort((a,b) => b.at - a.at);
    if (tab === 3) {
      const recent = rows.filter(r => r.at && new Date(r.at).getFullYear() === year);
      const recap = ["文章","小说","番剧","游戏"].map(type => type + " " + recent.filter(r => r.type === type).length).join(" · ");
      const medals = Array.isArray(journal.medals) ? journal.medals : [];
      const visits = days.filter(d => String(d).startsWith(year + "-")).length;
      summary = year + " 年来访 " + visits + " 天 · 累计 " + days.length + " 天";
      view = [
        { label: "水晶花 " + flowers.length + " / 4", sub: "探索", detail: "在博客、导航、游戏和作品页的页脚收集花朵，点亮极光。", url: "/blog/" },
        { label: "游戏勋章 " + medals.length + " 枚", sub: "游戏", detail: medals.join(" · ") || "去游戏室开启第一次挑战", url: "/games/" },
        { label: "这一年的足迹", sub: String(year), detail: "近期记录 · " + recap, url: () => open(2) },
      ];
    }
    input.hidden = tab === 3;
    status.textContent = summary + (needsWorks && failed ? " · 部分书影索引未加载，重新打开可重试" : "") + (landing ? "" : loading || (needsWorks && fetching) ? " · 加载中" : !catalog ? " · 索引暂不可用，重新打开可重试" : "");
    result.replaceChildren();
    for (const row of view.slice(0,limit)) {
      const {label, sub, fav, detail, id, full, type} = row;
      const url = row.url ?? (type === "小说"
        ? "/library/?type=book" + (full ? "&full=1" : "") + "#read=" + encodeURIComponent(id)
        : "/library/?type=anime&q=" + encodeURIComponent(label));
      const item = document.createElement(typeof url === "string" ? "a" : "button");
      if (typeof url === "string") {
        const resolved = new URL(url, location.origin);
        if (!["https:", "http:"].includes(resolved.protocol)) continue;
        item.href = resolved.href;
        if (/^\/(library|last-train|post|realm|night-line|collection|journal|weekly|elysia)\//.test(resolved.pathname)) item.setAttribute("data-astro-reload","");
        if (resolved.origin !== location.origin || resolved.pathname.startsWith("/arcade/")) {
          item.target = "_blank";
          item.rel = "noopener noreferrer";
        }
      }
      item.onclick = () => {
        dialog.close();
        if (typeof url === "function") url();
      };
      const caption = document.createElement("span"), kind = document.createElement("small");
      caption.textContent = label;
      if (tab === 3 || (detail && (type === "小说" || type === "番剧"))) {
        const note = document.createElement("small");
        note.textContent = detail;
        caption.append(note);
      }
      kind.textContent = (fav ? "♥ " : "") + sub;
      if (landing && row.icon) {
        item.classList.add("shortcut");
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        const use = document.createElementNS(svg.namespaceURI, "use");
        svg.setAttribute("aria-hidden", "true");
        use.setAttribute("href", "#" + row.icon);
        svg.append(use);
        item.append(svg, caption);
      } else item.append(caption, kind);
      result.append(item);
    }
    if (view.length > limit) {
      const more = document.createElement("button");
      more.type = "button";
      more.textContent = "再看 " + Math.min(40,view.length-limit) + " 项";
      more.onclick = () => {
        const top = result.scrollTop;
        render(limit+40);
        active = limit;
        moved = true;
        highlight();
        result.scrollTop = top;
        result.children[limit]?.focus({preventScroll:true});
      };
      result.append(more);
    }
    if (!result.children.length && !loading && !(needsWorks && fetching)) result.textContent = "这里还没有匹配的内容。";
    result.scrollTop = 0;
    highlight();
  }
  function highlight() {
    [...result.children].forEach((el,i) => el.classList.toggle("chosen", i === active));
  }
  let indexFailed = false;
  async function load() {
    if (catalog || loading) return;
    loading = true;
    try {
      const res = await fetch("/lab-index.json", { signal: AbortSignal.timeout(9000) });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows)) catalog = rows;
      }
    } catch {} finally {
      loading = false;
      indexFailed = !catalog;
      if (dialog.open) refresh();
    }
  }
  function open(i = 0) {
    visitDay();
    const preserve = dialog.open && (tab === 0 || tab === 4) && (i === 0 || i === 4) && i !== tab;
    tab = i;
    cancelSearch();
    if (!preserve) input.value = "";
    indexFailed = false;
    render();
    if (!dialog.open) dialog.showModal();
    if (!input.hidden) input.focus();
  }
  tabs.forEach((b,i)=>b.onclick = () => open(tabIds[i]));
  input.oninput = e => { if (!e.isComposing) render(); };
  input.oncompositionend = () => render();
  input.onkeydown = e => {
    const count = result.children.length;
    if (e.isComposing || !count || !["ArrowDown","ArrowUp","ArrowLeft","ArrowRight"].includes(e.key)) return;
    const grid = result.classList.contains("launchpad") && active < shortcuts.length;
    const side = e.key === "ArrowLeft" || e.key === "ArrowRight";
    if (side && !grid) return;
    e.preventDefault();
    moved = true;
    const step = grid && !side ? 2 : 1;
    active = (active + (e.key === "ArrowDown" || e.key === "ArrowRight" ? step : -step) + count) % count;
    highlight();
    result.children[active].scrollIntoView({block:"nearest"});
  };
  dialog.querySelector("form").onsubmit = e => { e.preventDefault(); if (!e.isComposing) result.children[active]?.click(); };
  dialog.querySelector(".find-head button").onclick = () => dialog.close();
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  document.addEventListener("astro:before-swap", () => dialog.close());
  return open;
}
