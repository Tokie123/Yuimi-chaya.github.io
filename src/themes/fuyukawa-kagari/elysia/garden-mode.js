import {
  searchKey,
  quickMatches,
  words,
  siteUrl,
  movePin,
  statusLabel,
} from "./garden-data.js";

export function mountGarden(root, wall) {
  const one = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const box = one(".garden-search input"),
    form = one(".garden-search"),
    engine = one(".garden-search select");
  const saved = one("#garden-saved"),
    reset = one("#garden-reset"),
    none = one("#garden-none");
  const note = one("#g-note"),
    editor = one("#g-dialog"),
    mine = one("#group-mine");
  const prefix = "lyrain-garden-";
  const params = new URLSearchParams(location.search);
  let only = params.get("saved") === "1",
    editing = false,
    editingUrl = "",
    activeSearch = false;
  const read = (k, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(prefix + k)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  function save(k, value) {
    try {
      localStorage.setItem(prefix + k, JSON.stringify(value));
    } catch {
      note.textContent = "浏览器无法保存设置，本次更改仅在当前页有效。";
    }
  }
  const list = (k) => {
    const v = read(k, []);
    return Array.isArray(v) ? v : [];
  };
  const favorites = new Set(list("favorites")),
    opened = new Set(list("open"));
  const icons = (name) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#garden-icon-' +
    name +
    '"/></svg>';
  const element = (tag, cls, label) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label != null) el.textContent = label;
    return el;
  };
  function action(symbol, title, fn) {
    const b = element("button", "g-" + symbol);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.innerHTML = icons(symbol);
    b.onclick = fn;
    return b;
  }
  function wallpaper(id) {
    if (/^[ABCDE]$/.test(id))
      root.style.setProperty(
        "--garden-picture",
        "url(" + window.lyrainBanner(id) + ")",
      );
  }
  wallpaper(wall);
  const groups = all(".garden-group").map((section) => {
    const link = one('.garden-menu a[href="#' + section.id + '"]');
    const choice = one('[data-target="' + section.id + '"]');
    const h = section.querySelector("h2"),
      toggle = element("button", "g-toggle");
    toggle.type = "button";
    toggle.append(...h.childNodes);
    toggle.insertAdjacentHTML("beforeend", icons("chevron-down"));
    h.append(toggle);
    const grid = section.querySelector(".garden-grid");
    grid.id = section.id + "-links";
    toggle.setAttribute("aria-controls", grid.id);
    const group = {
      section,
      link,
      choice,
      grid,
      toggle,
      cards: [],
      matches: [],
    };
    toggle.onclick = () => {
      if (opened.has(section.id)) opened.delete(section.id);
      else opened.add(section.id);
      if (activeSearch) {
        group.searchFolded = !grid.hidden;
        if (group.searchFolded) opened.delete(section.id);
        else opened.add(section.id);
      }
      save("open", [...opened]);
      fold(group);
      foldLabel();
      track();
    };
    return group;
  });
  const byUrl = new Map();
  const customGroup = groups.find((g) => g.section === mine);
  let custom = [],
    pins = [],
    recent = [],
    recording = read("record", true) !== false;
  const tints = one(".garden-body").dataset.tints.split(",");
  function register(g, site) {
    site.text = searchKey(
      site.name,
      [g.section.dataset.name, site.sub, site.desc].join(" "),
      site.url,
    );
    g.cards.push(site);
    byUrl.set(site.url, site);
  }
  for (const [i, g] of groups.entries()) {
    for (const [j, a] of [...g.grid.children].entries()) {
      register(g, {
        name: a.textContent,
        url: a.getAttribute("href"),
        ...a.dataset,
        color: tints[(i + 3 * j) % tints.length],
      });
    }
    g.grid.replaceChildren();
  }
  function populate() {
    for (const s of customGroup.cards) byUrl.delete(s.url);
    customGroup.cards = [];
    for (const row of custom)
      register(customGroup, {
        ...row,
        personal: true,
        desc: row.desc || new URL(row.url).hostname,
      });
    one('#garden-jump option[value="group-mine"]').hidden = !custom.length;
    one('[data-group="group-mine"]').hidden = !custom.length;
  }
  function anchor(s) {
    const a = element("a");
    a.setAttribute("href", s.url);
    if (!s.url.startsWith("/")) a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = s.name + " · " + s.url;
    a.setAttribute("aria-label", s.name);
    const mark = element("span", "garden-mark");
    mark.setAttribute("aria-hidden", "true");
    mark.style.setProperty("--tint", s.color || "var(--rose)");
    if (s.logo) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      const use = document.createElementNS(svg.namespaceURI, "use");
      svg.setAttribute("viewBox", "0 0 24 24");
      use.setAttribute("href", "#garden-logo-" + s.logo);
      svg.append(use);
      mark.append(svg);
    } else mark.textContent = Array.from(s.name)[0];
    a.append(mark);
    return a;
  }
  function showAlert(s) {
    if (!s.alert || !s.card || s.card.dataset.alert) return;
    const badge = element("span", "g-status", s.alert.label);
    badge.title = s.alert.title;
    s.a.title += " · " + badge.title;
    s.a.setAttribute("aria-label", s.name + "，" + s.alert.label);
    s.a.querySelector("strong").after(badge);
    s.card.dataset.alert = "1";
  }
  function paintLike(s) {
    const liked = favorites.has(s.url);
    s.like.setAttribute("aria-pressed", String(liked));
    s.like.title = liked ? "取消收藏" : "收藏";
    s.like.setAttribute("aria-label", s.like.title + " " + s.name);
  }
  function materialize(s) {
    if (s.card) return s.card;
    const card = element(
      "article",
      s.personal ? "garden-link personal-site" : "garden-link",
    );
    if (s.sub) card.dataset.sub = s.sub;
    const a = anchor(s),
      span = element("span");
    span.append(element("strong", "", s.name), element("small", "", s.desc));
    a.append(span);
    s.pin = action("pin", "固定 " + s.name, () => togglePin(s.url));
    s.like = action("heart", "收藏 " + s.name, () => {
      if (favorites.has(s.url)) favorites.delete(s.url);
      else favorites.add(s.url);
      save("favorites", [...favorites]);
      paintLike(s);
      render();
    });
    card.append(a, s.like, s.pin);
    if (s.personal)
      card.append(action("pencil", "编辑 " + s.name, () => edit(s.url)));
    s.card = card;
    s.a = a;
    paintLike(s);
    paintPin(s);
    showAlert(s);
    return card;
  }
  function fillGroup(g) {
    const rows = g.matches;
    if (g.grid.hidden || g.section.hidden) {
      if (!g.rendered) return;
      cancelAnimationFrame(g.batch);
      g.rendered = null;
      g.grid.replaceChildren();
      return;
    }
    if (g.rendered === rows) return;
    cancelAnimationFrame(g.batch);
    g.rendered = rows;
    g.grid.replaceChildren();
    let cursor = 0;
    function appendBatch() {
      if (!root.isConnected || g.rendered !== rows) return;
      const fragment = document.createDocumentFragment();
      const end = Math.min(cursor + 18, rows.length);
      for (; cursor < end; cursor++) {
        const s = rows[cursor];
        if (s.sub && rows[cursor - 1]?.sub !== s.sub)
          fragment.append(element("h3", "garden-sub", s.sub));
        fragment.append(materialize(s));
      }
      g.grid.append(fragment);
      if (cursor < rows.length) g.batch = requestAnimationFrame(appendBatch);
    }
    appendBatch();
  }
  const seen = new Set(byUrl.keys());
  for (const row of list("custom")) {
    const url = siteUrl(row?.url);
    if (
      !url ||
      seen.has(url) ||
      typeof row?.name !== "string" ||
      !row.name.trim()
    )
      continue;
    custom.push({
      url,
      name: row.name.slice(0, 36),
      desc: String(row.desc || "").slice(0, 70),
    });
    seen.add(url);
  }
  populate();
  const keep = (urls) => [...new Set(urls)].filter((url) => byUrl.has(url));
  const quick = one(".g-frequent");
  const defaults = quick.dataset.defaults
    ? JSON.parse(quick.dataset.defaults)
    : [...quick.querySelectorAll("a")].map(a => a.getAttribute("href"));
  pins = keep(read("pins", null) === null ? defaults : list("pins"));
  recent = keep(list("recent")).slice(0, 12);
  const historyBox = one(".g-history");
  function paintPin(s) {
    if (!s.pin) return;
    const on = pins.includes(s.url);
    s.pin.setAttribute("aria-pressed", on);
    s.pin.title = (on ? "取消固定 " : "固定到常用 ") + s.name;
    s.pin.setAttribute("aria-label", s.pin.title);
  }
  function shortcut(url) {
    const s = byUrl.get(url),
      a = anchor(s);
    a.className = "g-shortcut";
    a.append(element("span", "", s.name));
    return a;
  }
  function paintPins() {
    quick.replaceChildren();
    if (!pins.length)
      quick.append(element("p", "", "点站点旁的图钉，把它放到这里。"));
    one("#g-edit").textContent = editing ? "完成" : "整理";
    one("#g-edit").setAttribute("aria-pressed", String(editing));
    quick.classList.toggle("editing", editing);
    pins.forEach((url, i) => {
      const item = element("div", "g-pin-item");
      item.dataset.index = i;
      const a = shortcut(url);
      item.append(a);
      if (editing) {
        const name = byUrl.get(url).name;
        const handle = action("grip-vertical", "拖动排序 " + name);
        handle.onpointerdown = (e) => drag(e, handle, item, i);
        const left = action("arrow-left", "前移 " + name, () =>
          move(i, i - 1, "left"),
        );
        const right = action("arrow-right", "后移 " + name, () =>
          move(i, i + 1, "right"),
        );
        left.disabled = i === 0;
        right.disabled = i === pins.length - 1;
        const remove = action("x", "取消固定 " + name, () => togglePin(url));
        const row = element("div", "g-moves");
        row.append(handle, left, right, remove);
        item.append(row);
      }
      quick.append(item);
    });
    for (const site of byUrl.values()) paintPin(site);
  }
  function togglePin(url) {
    pins = pins.includes(url)
      ? pins.filter((x) => x !== url)
      : pins.concat(url);
    save("pins", pins);
    paintPins();
  }
  function move(from, to, focus) {
    pins = movePin(pins, from, to);
    save("pins", pins);
    paintPins();
    if (focus) {
      const entry = quick.children[to];
      (
        entry.querySelector(".g-arrow-" + focus + ":enabled") ||
        entry.querySelector(".g-grip-vertical")
      ).focus();
    }
  }
  function drag(e, handle, item, from) {
    if (!e.isPrimary || e.button !== 0) return;
    handle.setPointerCapture(e.pointerId);
    let target = item;
    item.classList.add("g-moving");
    const pick = (event) => {
      const el = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest(".g-pin-item");
      target?.classList.remove("g-over");
      target = el;
      target?.classList.add("g-over");
    };
    handle.onpointermove = pick;
    handle.onpointerup =
      handle.onpointercancel =
      handle.onlostpointercapture =
        (event) => {
          handle.onpointerup =
            handle.onpointercancel =
            handle.onlostpointercapture =
            handle.onpointermove =
              null;
          if (event.type === "pointerup") pick(event);
          item.classList.remove("g-moving");
          target?.classList.remove("g-over");
          if (event.type === "pointerup" && target && target !== item)
            move(from, +target.dataset.index);
        };
  }
  one("#g-edit").onclick = () => {
    editing = !editing;
    paintPins();
  };
  function paintRecent() {
    const b = one("#g-record");
    b.textContent = recording ? "暂停记录" : "开启记录";
    b.setAttribute("aria-pressed", String(recording));
    one("#g-clear").disabled = !recent.length;
    historyBox.replaceChildren(...recent.map(shortcut));
    if (!recent.length)
      historyBox.append(
        element(
          "p",
          "",
          recording
            ? "从这里打开的站点会留在本机，最多显示 12 个。"
            : "已暂停记录访问。",
        ),
      );
  }
  function visit(e) {
    if (!recording || (e.type === "auxclick" && e.button !== 1)) return;
    const a = e.target.closest("a");
    if (!a) return;
    const url = a.getAttribute("href");
    if (!byUrl.has(url)) return;
    recent = [url, ...recent.filter((u) => u !== url)].slice(0, 12);
    save("recent", recent);
    setTimeout(paintRecent, 0);
  }
  root.addEventListener("click", visit, true);
  root.addEventListener("auxclick", visit, true);
  one("#g-record").onclick = () => {
    recording = !recording;
    save("record", recording);
    paintRecent();
  };
  one("#g-clear").onclick = () => {
    recent = [];
    save("recent", recent);
    paintRecent();
  };
  function edit(url = "") {
    editingUrl = url;
    const x = custom.find((i) => i.url === url);
    one("#g-heading").textContent = x ? "编辑网址" : "添加网址";
    one("#g-name").value = x?.name || "";
    one("#g-url").value = url;
    one("#g-desc").value = x?.desc || "";
    one("#g-pin").checked = !x || pins.includes(url);
    one("#g-delete").hidden = !x;
    one("#g-error").textContent = "";
    editor.showModal();
    one("#g-name").focus();
  }
  function changeSite(entry) {
    const replace = (url) => (url === editingUrl ? entry?.url : url);
    if (!editingUrl) custom.push(entry);
    else
      custom = custom
        .map((x) => (x.url === editingUrl ? entry : x))
        .filter(Boolean);
    if (favorites.delete(editingUrl) && entry) favorites.add(entry.url);
    recent = recent.map(replace).filter(Boolean);
    pins = pins.map(replace).filter(Boolean);
    if (entry) {
      if (one("#g-pin").checked && !pins.includes(entry.url))
        pins.push(entry.url);
      if (!one("#g-pin").checked)
        pins = pins.filter((url) => url !== entry.url);
    }
    save("custom", custom);
    save("pins", pins);
    save("recent", recent);
    save("favorites", [...favorites]);
    editor.close();
    populate();
    paintPins();
    paintRecent();
    opened.add(mine.id);
    save("open", [...opened]);
    render();
    if (entry && !pins.includes(entry.url)) {
      if (only || box.value) reset.click();
      jump(customGroup);
    }
  }
  one("#g-backup").onclick = async () => {
    try {
      const { openBackup } = await import("../../../library/portable.js");
      if (root.isConnected) openBackup();
    } catch {
      note.textContent = "备份工具加载失败，请刷新后重试。";
    }
  };
  one("#g-add").onclick = () => edit();
  one("#g-delete").onclick = () => {
    if (confirm("删除这个自定义网址及对应的常用、收藏和访问记录？"))
      changeSite(null);
  };
  one("#g-cancel").onclick = () => editor.close();
  one("#g-form").onsubmit = (e) => {
    e.preventDefault();
    const name = one("#g-name").value.trim(),
      url = siteUrl(one("#g-url").value);
    const error = one("#g-error");
    if (!name || !url) {
      error.textContent =
        "请输入名称和有效的 HTTP 或 HTTPS 网址，不能包含账号密码。";
      return;
    }
    if (url !== editingUrl && byUrl.has(url)) {
      error.textContent = "该网址已收录，可直接在分类中固定。";
      return;
    }
    changeSite({ name, url, desc: one("#g-desc").value.trim() });
  };
  function layout(mode) {
    root.dataset.layout = ["icon", "compact"].includes(mode) ? mode : "card";
    for (const b of all("[data-mode]"))
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.mode === root.dataset.layout),
      );
  }
  layout(read("layout", "card"));
  for (const b of all("[data-mode]"))
    b.onclick = () => {
      layout(b.dataset.mode);
      save("layout", b.dataset.mode);
      track();
    };
  function fold(g) {
    g.grid.hidden = activeSearch ? !!g.searchFolded : !opened.has(g.section.id);
    g.toggle.setAttribute("aria-expanded", String(!g.grid.hidden));
    fillGroup(g);
  }
  function foldLabel() {
    one("#g-fold").textContent = visibleGroups().some((g) => g.grid.hidden)
      ? "展开全部"
      : "全部收起";
  }
  one("#g-fold").onclick = () => {
    const expand = visibleGroups().some((g) => g.grid.hidden);
    for (const g of visibleGroups()) {
      if (activeSearch) g.searchFolded = !expand;
      else if (expand) opened.add(g.section.id);
      else opened.delete(g.section.id);
      fold(g);
    }
    save("open", [...opened]);
    foldLabel();
    track();
  };
  if (!box.value) box.value = params.get("q") || "";
  const hitPanel = element("section", "g-quick");
  const summary = element("strong");
  const shortcuts = element("div");
  const more = element("button", "", "全部结果 ↓");
  const line = element("header");
  line.append(summary, element("small", "", "↑ ↓ 选择　回车打开"), more);
  summary.setAttribute("role", "status");
  hitPanel.setAttribute("aria-label", "匹配的站点");
  hitPanel.id = "garden-hits";
  box.setAttribute("aria-controls", hitPanel.id);
  hitPanel.append(line, shortcuts);
  one(".garden-cover").after(hitPanel);
  more.onclick = () => {
    box.blur();
    top();
    one(".garden-group:not([hidden]) .g-toggle")?.focus({ preventScroll: true });
  };
  function showMatches(terms, count) {
    hitPanel.hidden = !terms.length;
    if (hitPanel.hidden) return;
    const hits = quickMatches(
      groups.flatMap((g) => g.matches),
      terms,
      pins,
      favorites,
    );
    more.hidden = !count;
    line.querySelector("small").hidden = !count;
    summary.textContent = count
      ? "快速打开　·　共 " + count + " 站"
      : only
        ? "收藏中没有匹配，试试全部站点"
        : "没有匹配，试试「听歌」或「画师」";
    shortcuts.replaceChildren(
      ...hits.map((s) => {
        const link = anchor(s);
        const host = new URL(s.url, location.href).hostname.replace(/^www\./, "");
        const note =
          s.alert?.label ||
          (pins.includes(s.url) ? "常用" : favorites.has(s.url) ? "收藏" : "");
        const text = element("span");
        text.append(element("strong", "", s.name), element("small", "", host));
        link.append(text, element("small", "", note + " ↗"));
        link.setAttribute(
          "aria-label",
          [s.name, host, note].filter(Boolean).join("，"),
        );
        return link;
      }),
    );
  }
  function steer(e) {
    if (
      e.isComposing ||
      e.keyCode === 229 ||
      hitPanel.hidden ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.shiftKey
    )
      return;
    const links = [...shortcuts.children];
    if (e.key === "Escape") {
      e.preventDefault();
      box.value = "";
      box.focus();
      render();
    } else if (links.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const index = links.indexOf(e.target);
      const next =
        e.key === "ArrowDown"
          ? index + 1
          : index === -1
            ? links.length - 1
            : index - 1;
      (links[next] || box).focus();
    }
  }
  box.onkeydown = shortcuts.onkeydown = steer;
  let previous;
  function render() {
    const q = engine.value ? "" : box.value.trim();
    const terms = words(q),
      changed = previous !== q + "|" + only;
    previous = q + "|" + only;
    activeSearch = !!q || only;
    one(".garden-personal").hidden = activeSearch;
    for (const b of all(".garden-prompts button"))
      b.setAttribute("aria-pressed", String(q === b.textContent));
    let total = 0,
      count = 0;
    for (const g of groups) {
      const { section, link, choice, toggle, cards } = g;
      const matches = cards.filter((site) => {
        const liked = favorites.has(site.url);
        if (liked) total++;
        return (
          (!only || liked) && terms.every((word) => site.text.includes(word))
        );
      });
      const n = matches.length;
      if (g.matches.length !== n || matches.some((s, i) => g.matches[i] !== s))
        g.matches = matches;
      section.hidden = link.hidden = choice.hidden = !n;
      for (const el of [choice, link, toggle])
        el.querySelector("small").textContent = n;
      if (changed) g.searchFolded = false;
      fold(g);
      count += n;
    }
    showMatches(terms, count);
    foldLabel();
    saved.querySelector("small").textContent = total;
    saved.setAttribute("aria-pressed", String(only));
    saved.setAttribute("aria-label", only ? "退出收藏筛选" : "我的收藏");
    saved.title = only ? "返回全部站点" : "只看收藏";
    reset.hidden = unfilter.hidden = !activeSearch;
    one("#garden-sheet-title").textContent = only
      ? "收藏分类"
      : q
        ? "结果分类"
        : "全部分类";
    one("#garden-count").textContent =
      (only ? "我的收藏" : q ? "搜索结果" : "全部站点") + "　·　" + count;
    none.hidden = !!count;
    none.textContent =
      only && !total
        ? "还没有收藏。点站点旁的爱心即可收藏。"
        : "没有匹配的站点，换个关键词试试。";
    activeGroup = null;
    track();
    const url = new URL(location.href);
    if (
      q &&
      !custom.some((s) =>
        terms.every((w) => byUrl.get(s.url)?.text.includes(w)),
      )
    )
      url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    if (only) url.searchParams.set("saved", "1");
    else url.searchParams.delete("saved");
    if (url.href !== location.href) {
      url.hash = "";
      history.replaceState(history.state, "", url);
    }
  }
  for (const b of all(".garden-prompts button"))
    b.onclick = () => {
      only = false;
      engine.value = "";
      box.placeholder = "搜索站点、简称或用途";
      box.blur();
      box.value = b.textContent;
      render();
    };
  for (const b of all("[data-group]"))
    b.onclick = () => {
      if (activeSearch) reset.click();
      jump(groups.find((g) => g.section.id === b.dataset.group));
    };
  const health = one("#g-health");
  async function loadHealth() {
    try {
      const path =
        location.hostname === "mirror.lyrain.cn"
          ? "https://lyrain.cn/garden-status.json"
          : "/garden-status.json";
      const res = await fetch(path, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw Error();
      const { at, sites } = await res.json();
      if (!Number.isFinite(at) || !sites || Date.now() - at > 4 * 86400000)
        throw Error();
      if (!root.isConnected) return;
      let bad = 0;
      for (const s of byUrl.values()) {
        if (s.personal) continue;
        const code = sites[s.url],
          label = statusLabel(code);
        if (!label) continue;
        bad++;
        s.alert = {
          label,
          title:
            label + (code > 0 ? " · HTTP " + code : "") + "，检测结果仅供参考",
        };
        showAlert(s);
      }
      health.textContent =
        new Date(at).toLocaleDateString("zh-CN") + " · " + bad + " 个异常提示";
      health.title =
        "公开站点定期抽测，网络波动可能导致误判。未标记不代表一定可用。";
    } catch {
      health.textContent = "暂无近期检测结果";
    }
  }
  function top() {
    one(".garden-body").scrollIntoView({ block: "start" });
  }
  saved.onclick = () => {
    only = !only;
    render();
    top();
  };
  reset.onclick = () => {
    only = false;
    box.value = "";
    render();
    top();
  };
  one("#garden-jump").onchange = (e) => {
    const group = groups.find((g) => g.section.id === e.target.value);
    if (group) {
      if (group.section.hidden) {
        only = false;
        box.value = "";
        render();
      }
      jump(group);
    }
    e.target.value = "";
  };
  engine.onchange = () => {
    const group = engine.selectedOptions[0].parentElement.label;
    box.placeholder =
      group === "搜图"
        ? "粘贴图片网址"
        : engine.value.includes("/artworks/")
          ? "输入作品 ID"
          : engine.value.includes("/users/")
            ? "输入画师 ID"
            : engine.value
              ? "输入关键词，回车搜索"
              : "搜索站点、简称或用途";
    render();
    box.focus();
  };
  box.oninput = (e) => {
    if (!e.isComposing) render();
  };
  box.oncompositionend = render;
  form.onsubmit = (e) => {
    e.preventDefault();
    const term = box.value.trim();
    if (!term) {
      box.focus();
      return;
    }
    if (engine.value)
      window.open(
        engine.value.replace("%s%", () => encodeURIComponent(term)),
        "_blank",
        "noopener,noreferrer",
      );
    else {
      render();
      box.blur();
      if (hitPanel.hidden) top();
      else hitPanel.scrollIntoView({block:"nearest"});
    }
  };
  const menu = one(".garden-menu"),
    sheet = one("#garden-sheet"),
    unfilter = one("#garden-unfilter"),
    currentButton = one("#garden-current"),
    prev = one("#garden-prev"),
    next = one("#garden-next"),
    compact = matchMedia("(max-width:900px),(max-aspect-ratio:4/5)");
  let pending = 0,
    activeGroup = null,
    landing = null;
  const visibleGroups = () => groups.filter((g) => !g.section.hidden);
  function paint(group) {
    const items = visibleGroups(),
      index = items.indexOf(group);
    activeGroup = group;
    for (const g of groups) {
      for (const node of [g.link, g.choice]) {
        if (g === group) node.setAttribute("aria-current", "location");
        else node.removeAttribute("aria-current");
      }
    }
    currentButton.querySelector("span").textContent =
      group?.section.dataset.name || "选择分类";
    currentButton.querySelector("small").textContent =
      group?.link.querySelector("small").textContent || "";
    prev.disabled = index <= 0;
    next.disabled = index < 0 || index >= items.length - 1;
    if (!group || compact.matches) return;
    const a = group.link.getBoundingClientRect(),
      m = menu.getBoundingClientRect();
    if (a.bottom > m.bottom || a.top < m.top)
      menu.scrollTop += a.top - m.top - 40;
  }
  function update() {
    pending = 0;
    if (
      landing &&
      activeGroup &&
      Math.abs(scrollY - landing.y) < 2 &&
      innerWidth === landing.width
    )
      return;
    landing = null;
    const visible = visibleGroups();
    const threshold = compact.matches
      ? menu.getBoundingClientRect().bottom + 20
      : 115;
    // The final category can be shorter than the remaining viewport.
    const atEnd =
      scrollY > 0 &&
      scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd
      ? visible.at(-1)
      : visible
          .filter((g) => g.section.getBoundingClientRect().top <= threshold)
          .pop() || visible[0];
    if (current !== activeGroup) paint(current);
  }
  function jump(group) {
    if (!group) return;
    if (activeSearch) group.searchFolded = false;
    else {
      opened.add(group.section.id);
      save("open", [...opened]);
    }
    fold(group);
    foldLabel();
    if (sheet.open) sheet.close();
    group.section.scrollIntoView({ block: "start", behavior: "instant" });
    history.replaceState(history.state, "", "#" + group.section.id);
    // Short search results may share the same maximum scroll position.
    landing = { y: scrollY, width: innerWidth };
    paint(group);
  }
  function step(delta) {
    const items = visibleGroups();
    jump(items[items.indexOf(activeGroup) + delta]);
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  const stepper = one(".garden-stepper");
  stepper.onkeydown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  };
  let touch = null,
    swiped = false;
  stepper.addEventListener(
    "touchstart",
    (e) => {
      swiped = false;
      touch = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true },
  );
  stepper.addEventListener("touchcancel", () => {
    touch = null;
  });
  stepper.addEventListener(
    "touchend",
    (e) => {
      if (!touch) return;
      const dx = e.changedTouches[0].clientX - touch.clientX,
        dy = e.changedTouches[0].clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      swiped = true;
      step(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  stepper.addEventListener(
    "click",
    (e) => {
      if (swiped && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
      swiped = false;
    },
    true,
  );
  one("#garden-all").onclick = currentButton.onclick = () => {
    sheet.showModal();
    sheet.scrollTop = 0;
    const target = activeGroup?.choice;
    if (
      target &&
      target.getBoundingClientRect().bottom >
        sheet.getBoundingClientRect().bottom
    )
      sheet.scrollTop +=
        target.getBoundingClientRect().bottom -
        sheet.getBoundingClientRect().bottom +
        20;
  };
  for (const group of groups) {
    group.choice.onclick = () => jump(group);
    group.link.onclick = (e) => {
      e.preventDefault();
      jump(group);
    };
  }
  one("#garden-close").onclick = () => sheet.close();
  sheet.onclick = (e) => {
    if (e.target !== sheet) return;
    const rect = sheet.getBoundingClientRect();
    if (e.clientY < rect.top || e.clientX < rect.left || e.clientX > rect.right)
      sheet.close();
  };
  unfilter.onclick = () => {
    sheet.close();
    reset.click();
  };
  root.setAttribute("data-compact-ready", "");
  delete root.dataset.start;
  delete root.dataset.filtered;
  const track = () => {
    if (sheet.open && !compact.matches) sheet.close();
    if (!pending) pending = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", track, { passive: true });
  window.addEventListener("resize", track);
  document.addEventListener(
    "astro:before-swap",
    () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
      if (sheet.open) sheet.close();
      cancelAnimationFrame(pending);
      for (const g of groups) cancelAnimationFrame(g.batch);
    },
    { once: true },
  );
  paintPins();
  paintRecent();
  render();
  if (location.hash)
    jump(
      groups.find(
        (g) => "#" + g.section.id === location.hash && !g.section.hidden,
      ),
    );
  // Do not compete with the visible banner and the search controls.
  const checkHealth = () => { if (root.isConnected) void loadHealth(); };
  if (document.readyState==="complete") checkHealth();
  else window.addEventListener("load", checkHealth, {once:true});
  function refreshWall() {
    wallpaper(window.lyrainAppearance?.().id || "A");
  }
  window.addEventListener("storage", refreshWall);
  document.addEventListener(
    "astro:before-swap",
    () => window.removeEventListener("storage", refreshWall),
    { once: true },
  );
}
