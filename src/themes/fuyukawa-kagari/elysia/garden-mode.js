export function mountGarden(root) {
  const one = (s) => root.querySelector(s),
    all = (s) => Array.from(root.querySelectorAll(s));
  const form = one("form"),
    box = one("input"),
    engine = one("select"),
    saved = one("#garden-saved"),
    reset = one("#garden-reset"),
    none = one("#garden-none");
  const key = "lyrain-garden-favorites",
    params = new URLSearchParams(location.search);
  let favorites = new Set(),
    only = params.get("saved") === "1";
  try {
    favorites = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
  } catch {}
  box.value = params.get("q") || "";
  const groups = all(".garden-group").map((section, i) => {
    const heading = section.dataset.name;
    const cards = Array.from(
      section.querySelectorAll(".garden-link"),
      (card) => {
        const url = card.querySelector("a").getAttribute("href"),
          button = card.querySelector("button");
        const text = (
          heading +
          " " +
          card.dataset.sub +
          " " +
          card.textContent +
          " " +
          url
        ).toLowerCase();
        button.onclick = () => {
          if (favorites.has(url)) favorites.delete(url);
          else favorites.add(url);
          render();
          try {
            localStorage.setItem(key, JSON.stringify([...favorites]));
          } catch {
            one("#garden-count").textContent = "本次收藏仅当前页面有效";
          }
        };
        return { url, card, button, text };
      },
    );
    return {
      section,
      cards,
      choice: one('[data-target="' + section.id + '"]'),
      subtitles: Array.from(section.querySelectorAll(".garden-sub")),
      link: one('.garden-menu a[href="#group-' + i + '"]'),
    };
  });
  function render() {
    const q = engine.value ? "" : box.value.trim().toLowerCase();
    let count = 0,
      total = 0;
    for (const { section, cards, link, choice, subtitles } of groups) {
      let n = 0;
      for (const { url, card, button, text } of cards) {
        const liked = favorites.has(url);
        if (liked) total++;
        button.setAttribute("aria-pressed", liked);
        button.title = liked ? "取消收藏" : "收藏";
        button.setAttribute(
          "aria-label",
          button.title + " " + card.querySelector("strong").textContent,
        );
        card.hidden =
          (only && !liked) ||
          !q.split(/\s+/).every((word) => text.includes(word));
        if (!card.hidden) n++;
      }
      for (const h of subtitles)
        h.hidden = !cards.some(
          ({ card }) => !card.hidden && card.dataset.sub === h.textContent,
        );
      section.hidden = link.hidden = choice.hidden = !n;
      choice.querySelector("small").textContent = n;
      link.querySelector("small").textContent = n;
      count += n;
    }
    saved.querySelector("small").textContent = total;
    saved.setAttribute("aria-pressed", only);
    saved.setAttribute("aria-label", only ? "退出收藏筛选" : "我的收藏");
    saved.title = only ? "返回全部站点" : "只看收藏";
    reset.hidden = unfilter.hidden = !q && !only;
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
        ? "还没有收藏。点击站点旁的爱心，把常用网站放在这里。"
        : "没有匹配的站点，换个关键词试试。";
    activeGroup = null;
    track();
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", box.value.trim());
    else url.searchParams.delete("q");
    if (only) url.searchParams.set("saved", "1");
    else url.searchParams.delete("saved");
    if (url.href !== location.href) {
      url.hash = "";
      history.replaceState(history.state, "", url);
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
              : "搜索站点、分类或用途";
    render();
    box.focus();
  };
  box.oninput = render;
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
  for (const group of groups) group.choice.onclick = () => jump(group);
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
  track();
  render();
}
