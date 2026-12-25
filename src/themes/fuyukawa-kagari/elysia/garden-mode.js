import {
  searchKey,
  words,
  siteUrl,
  movePin,
  statusLabel,
} from "./garden-data.js";
import { phase } from "./journal.js";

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
        "url(/elysia/" + id + "-card.webp?v=2)",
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
      subtitles: [...grid.querySelectorAll(".garden-sub")],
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
  function attach(g, card, personal = false) {
    const a = card.querySelector("a"),
      url = a.getAttribute("href"),
      name = a.querySelector("strong").textContent;
    const like = card.querySelector("button");
    const pin = action("pin", "固定 " + name, () => togglePin(url));
    const site = {
      url,
      name,
      a,
      card,
      pin,
      like,
      personal,
      text: searchKey(
        name,
        [
          g.section.dataset.name,
          card.dataset.sub,
          a.querySelector("small").textContent,
        ].join(" "),
        url,
      ),
    };
    byUrl.set(url, site);
    g.cards.push(site);
    card.append(pin);
    if (personal)
      card.append(action("pencil", "编辑 " + name, () => edit(url)));
    like.onclick = () => {
      if (favorites.has(url)) favorites.delete(url);
      else favorites.add(url);
      save("favorites", [...favorites]);
      render();
    };
    a.title = name + " · " + url;
    a.setAttribute("aria-label", name);
  }
  for (const g of groups)
    for (const card of g.grid.querySelectorAll(".garden-link")) attach(g, card);
  function populate() {
    for (const s of customGroup.cards) byUrl.delete(s.url);
    customGroup.cards = [];
    customGroup.grid.replaceChildren();
    for (const { name, url, desc } of custom) {
      const card = element("article", "garden-link personal-site"),
        a = element("a"),
        mark = element("span", "garden-mark", Array.from(name)[0]);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      mark.style.setProperty("--tint", "var(--rose)");
      mark.setAttribute("aria-hidden", "true");
      const span = element("span");
      span.append(
        element("strong", "", name),
        element("small", "", desc || new URL(url).hostname),
      );
      a.append(mark, span);
      card.append(a, action("heart", "收藏 " + name));
      customGroup.grid.append(card);
      attach(customGroup, card, true);
    }
    one('#garden-jump option[value="group-mine"]').hidden = !custom.length;
    one('[data-group="group-mine"]').hidden = !custom.length;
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
  const defaults = ["pixiv", "哔哩哔哩番剧", "GitHub", "网易云音乐"].map(
    (n) => [...byUrl.values()].find((s) => s.name === n)?.url,
  );
  pins = keep(read("pins", null) === null ? defaults : list("pins"));
  recent = keep(list("recent")).slice(0, 12);
  const quick = one(".g-frequent"),
    historyBox = one(".g-history");
  function paintPin(s) {
    const on = pins.includes(s.url);
    s.pin.setAttribute("aria-pressed", on);
    s.pin.title = (on ? "取消固定 " : "固定到常用 ") + s.name;
    s.pin.setAttribute("aria-label", s.pin.title);
  }
  function shortcut(url) {
    const s = byUrl.get(url),
      a = s.a.cloneNode(false);
    a.className = "g-shortcut";
    a.append(
      s.a.querySelector(".garden-mark").cloneNode(true),
      element("span", "", s.name),
    );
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
  box.value = params.get("q") || "";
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
      const { section, link, choice, toggle, cards, subtitles } = g;
      let n = 0;
      for (const site of cards) {
        const { url, card, like, text, name } = site,
          liked = favorites.has(url);
        if (liked) total++;
        if (like.dataset.ready !== String(liked)) {
          like.dataset.ready = String(liked);
          like.setAttribute("aria-pressed", String(liked));
          like.title = liked ? "取消收藏" : "收藏";
          like.setAttribute("aria-label", like.title + " " + name);
        }
        const hide =
          (only && !liked) || !terms.every((word) => text.includes(word));
        if (card.hidden !== hide) card.hidden = hide;
        if (!hide) n++;
      }
      for (const h of subtitles)
        h.hidden = !cards.some(
          ({ card }) => !card.hidden && card.dataset.sub === h.textContent,
        );
      section.hidden = link.hidden = choice.hidden = !n;
      for (const el of [choice, link, toggle])
        el.querySelector("small").textContent = n;
      if (changed) g.searchFolded = false;
      fold(g);
      count += n;
    }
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
        const badge = element("span", "g-status", label);
        badge.title =
          label + (code > 0 ? " · HTTP " + code : "") + "，检测结果仅供参考";
        s.a.title += " · " + badge.title;
        s.a.setAttribute("aria-label", s.name + "，" + label);
        s.a.querySelector("strong").after(badge);
        s.card.dataset.alert = "1";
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
      top();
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
  void loadHealth();
  function refreshWall() {
    try {
      const n =
        localStorage.getItem("lyrain-ely3-cycle") === "1"
          ? phase().index
          : Number(localStorage.getItem("lyrain-ely3-wall"));
      wallpaper("ABCDE"[n] || "A");
    } catch {}
  }
  window.addEventListener("storage", refreshWall);
  document.addEventListener(
    "astro:before-swap",
    () => window.removeEventListener("storage", refreshWall),
    { once: true },
  );
}
