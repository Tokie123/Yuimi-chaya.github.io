import css from "./shelf.css?inline";
import {
  shelfProgress,
  shelfDay,
  shelfSettings,
  sortShelf,
} from "./shelf-data.js";

export function createShelf(api) {
  const {
    $,
    read,
    make,
    button,
    go,
    openWork,
    record,
    sheet,
    search,
    drawCard,
    episodeKey,
    identity,
  } = api;
  const cards = $("#cards"),
    tools = $("#moods"),
    panel = $("#panel");
  const style = make("style", css);
  document.head.append(style);
  const key = "shelves-v1";
  let settings = shelfSettings(read(key, null));
  let filter = "",
    group = "",
    order = "",
    recent = false;
  let rows = [],
    lastDay,
    unsaved = false;
  function reset() {
    group = filter = "";
  }
  function save() {
    try {
      const { pinned, folders, list } = settings;
      localStorage.setItem(
        "lyrain-library-" + key,
        JSON.stringify({ pinned: [...pinned], folders: [...folders], list }),
      );
      unsaved = false;
    } catch {
      unsaved = true;
    }
    search();
  }
  function refresh() {
    if (unsaved) return;
    settings = shelfSettings(read(key, null));
    if (["shelf", "recent"].includes(document.body.dataset.section)) search();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === "lyrain-library-" + key) refresh();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
  const control = (name, options, value, onChange) => {
    const select = make("select");
    select.setAttribute("aria-label", name);
    for (const [id, label] of options) select.add(new Option(label, id));
    select.value = value;
    select.onchange = () => {
      onChange(select.value);
      search();
      tools
        .querySelector('[aria-label="' + name + '"]')
        ?.focus({ preventScroll: true });
    };
    return select;
  };
  function organize({ item, id }) {
    const body = sheet("整理收藏");
    body.append(
      make("strong", item.title),
      make(
        "p",
        "一部作品可加入多个分组。分组和置顶保存在本机，可随备份文件导出。",
      ),
    );
    const { pinned, folders } = settings;
    const exit = () => {
      panel.close();
      save();
    };
    const pin = button(pinned.has(id) ? "取消置顶" : "置顶收藏", () => {
      if (pinned.has(id)) pinned.delete(id);
      else pinned.add(id);
      exit();
    });
    pin.setAttribute("aria-pressed", String(pinned.has(id)));
    body.append(pin);
    const groups = make("div");
    groups.className = "shelf-groups";
    for (const [name, ids] of folders) {
      const toggle = button("", () => {
        const current = settings.folders.get(name);
        if (!current) return panel.close();
        const included = current.includes(id);
        settings.folders.set(
          name,
          included ? current.filter((i) => i !== id) : [...current, id],
        );
        refreshButton(!included);
        save();
      });
      function refreshButton(included) {
        toggle.textContent = (included ? "✓ " : "＋ ") + name;
        toggle.setAttribute("aria-pressed", String(included));
      }
      refreshButton(ids.includes(id));
      groups.append(toggle);
    }
    body.append(groups);
    folderEditor(body, "", (name) => {
      folders.set(name, [id]);
      exit();
    });
  }
  function folderEditor(body, old, accept) {
    const form = make("form"),
      input = make("input"),
      hint = make("small");
    const submit = make("button", old ? "保存名称" : "新建并加入");
    form.className = "shelf-form";
    input.placeholder = old ? "修改分组名称" : "新分组名称";
    input.setAttribute("aria-label", input.placeholder);
    input.value = old;
    input.maxLength = 24;
    input.required = true;
    hint.setAttribute("role", "status");
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name || (old !== name && settings.folders.has(name))) {
        hint.textContent = name ? "已有同名分组" : "请填写名称";
        input.focus();
        return;
      }
      accept(name);
    };
    form.append(input, submit, hint);
    body.append(form);
  }
  function manage() {
    const old = group,
      body = sheet("管理分组");
    body.append(make("p", "修改或移除分组不会影响收藏和阅读、观看进度。"));
    const finish = (name) => {
      group = name;
      panel.close();
      save();
    };
    folderEditor(body, old, (name) => {
      const folders = settings.folders;
      if (!folders.has(old)) return panel.close();
      folders.set(name, folders.get(old));
      if (old !== name) folders.delete(old);
      finish(name);
    });
    const drop = button("移除分组", () => {
      drop.replaceWith(
        button("确认移除「" + old + "」", () => {
          settings.folders.delete(old);
          finish("");
        }),
      );
    });
    body.append(drop);
  }
  function stateBar(items) {
    const bar = make("div");
    bar.className = "shelf-states";
    for (const name of ["", "进行中", "待开始", "完成", "暂放"]) {
      const n = items.filter((i) => !name || i.state === name).length;
      if (!n && name && filter !== name) continue;
      const chip = button((name || "全部") + " " + n, () => {
        filter = name;
        search();
        tools
          .querySelector(".shelf-states [aria-pressed=true]")
          ?.focus({ preventScroll: true });
      });
      chip.setAttribute("aria-pressed", String(name === filter));
      bar.append(chip);
    }
    tools.append(bar);
  }
  function prepare(items, isRecent, hasRecords, loading, unavailable) {
    recent = isRecent;
    lastDay = "";
    const { folders, pinned, list } = settings;
    if (recent || !folders.has(group)) group = "";
    let pool = items.map((item) => {
      const row = record(item),
        id = identity(item);
      const watched =
        row.label && row.episodeLog?.[episodeKey(row.label)] === -1;
      return { item, row, id, ...shelfProgress(item, row, watched) };
    });
    const canFilter =
      hasRecords ||
      api.filtered() ||
      filter ||
      group ||
      (!recent && folders.size > 0);
    const controls = make("div");
    controls.className = "shelf-controls";
    if (!recent && folders.size) {
      controls.append(
        control(
          "收藏分组",
          [
            ["", "全部分组"],
            ...[...folders.keys()].map((name) => [name, name]),
          ],
          group,
          (s) => (group = s),
        ),
      );
      if (group) {
        const members = new Set(folders.get(group));
        pool = pool.filter((r) => members.has(r.id));
        controls.append(button("管理", manage));
      }
    }
    if (canFilter) {
      if (!recent)
        controls.append(
          control(
            "收藏排序",
            [
              ["", "最近更新"],
              ["progress", "进度优先"],
              ["title", "按名称"],
            ],
            order,
            (s) => (order = s),
          ),
        );
      const toggle = button(list ? "封面视图" : "列表视图", () => {
        settings.list = !list;
        save();
        tools.querySelector(".shelf-layout")?.focus({ preventScroll: true });
      });
      toggle.className = "shelf-layout";
      controls.append(toggle);
      stateBar(pool);
      tools.append(controls);
    }
    if (unsaved)
      tools.append(
        make("small", "浏览器无法保存分组设置，本次更改仅在本页有效。"),
      );
    rows = sortShelf(
      pool.filter((r) => !filter || r.state === filter),
      pinned,
      order,
      recent,
    );
    cards.dataset.shelf = list ? "list" : "grid";
    const delayed =
      unavailable && hasRecords && !api.filtered() && !filter && !group;
    if (!rows.length) empty(canFilter, loading, delayed);
    const label = rows.length
      ? rows.length + " 部作品"
      : loading
        ? "正在查找记录…"
        : delayed
          ? "部分目录暂不可用"
          : canFilter
            ? "没有匹配的作品"
            : "仅保存在此浏览器";
    $("#stats").textContent = label;
    $(".options").hidden = !canFilter;
    $("#genre-choice").hidden = !canFilter;
    return rows.map((r) => r.item);
  }
  function empty(filtered, loading, delayed) {
    const el = make("div");
    el.className = "shelf-empty";
    const heading = loading
      ? "正在整理书架…"
      : delayed
        ? "记录仍在本机"
        : filtered
          ? "这里暂时没有匹配的作品"
          : recent
            ? "从一章或一集开始"
            : "留一格给喜欢的故事";
    const text = loading
      ? "正在查找已保存的作品。"
      : delayed
        ? "作品目录暂时没能载入。可点上方重试，或等网络恢复后再来。"
        : filtered
          ? "可重置筛选，或在管理源中检查作品来源。"
          : recent
            ? "在站内阅读或播放后，下次从上次停下的地方继续。"
            : "在番剧详情或小说阅读器中点「收藏」，就能在这里分组、置顶和查看进度。";
    el.append(make("h2", heading), make("p", text));
    if (!loading) {
      const actions = make("div");
      const pick = make("a", "挑选番单 ↗");
      pick.href = "/library/picks/";
      if (filtered && !delayed)
        actions.append(
          button("重置筛选", () => {
            reset();
            api.reset();
          }),
        );
      actions.append(
        pick,
        button("读站内全文", () => go("book", false, true)),
      );
      el.append(actions);
    }
    cards.append(el);
  }
  function paint(start, end) {
    for (const entry of rows.slice(start, end)) {
      const { item, id, row, label, state, value } = entry;
      const day = recent
        ? shelfDay(row.at)
        : settings.pinned.has(id)
          ? "置顶"
          : lastDay
            ? "其他收藏"
            : "";
      if (day && day !== lastDay) {
        const h = make("h2", day);
        h.className = "shelf-date";
        cards.append(h);
        lastDay = day;
      }
      const tile = make("div");
      tile.className = "shelf-entry";
      const card = drawCard(item, tile);
      const title = card.querySelector("strong"),
        cover = card.querySelector(".cover");
      title.textContent = title.textContent.replace(/^♥ /, "");
      const content = make("div"),
        meter = make("progress");
      content.className = "shelf-copy";
      const when = recent
        ? new Date(row.at).toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";
      content.append(
        make(
          "small",
          [item.kind === "book" ? "小说" : "番剧", row.status || state, when]
            .filter(Boolean)
            .join(" · "),
        ),
        title,
        make("span", label),
      );
      meter.max = 1;
      meter.value = value;
      meter.setAttribute("aria-label", "作品进度");
      content.append(meter);
      card.replaceChildren(cover, content);
      const actions = make("div");
      actions.className = "shelf-actions";
      if (row.at && item.kind === "anime" && api.playable(item))
        actions.append(button("续看", () => openWork(item)));
      if (item.kind === "book")
        actions.append(button(row.at ? "续读" : "阅读", () => openWork(item)));
      if (!recent) actions.append(button("整理", () => organize(entry)));
      else if (!actions.children.length)
        actions.append(button("详情", () => card.click()));
      for (const btn of actions.children)
        btn.setAttribute(
          "aria-label",
          btn.textContent + "《" + item.title + "》",
        );
      tile.append(actions);
      cards.append(tile);
    }
  }
  return { prepare, paint, reset };
}
