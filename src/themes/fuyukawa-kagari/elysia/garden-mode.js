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
    const heading = section.querySelector("h2").textContent.replace(/\d+$/, "");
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
      subtitles: Array.from(section.querySelectorAll(".garden-sub")),
      link: one('.garden-menu a[href="#group-' + i + '"]'),
    };
  });
  function render() {
    const q = engine.value ? "" : box.value.trim().toLowerCase();
    let count = 0,
      total = 0;
    for (const { section, cards, link, subtitles } of groups) {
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
      section.hidden = link.hidden = !n;
      link.querySelector("small").textContent = n;
      count += n;
    }
    saved.querySelector("small").textContent = total;
    saved.setAttribute("aria-pressed", only);
    saved.title = only ? "返回全部站点" : "只看收藏";
    reset.hidden = !q && !only;
    one("#garden-count").textContent =
      (only ? "我的收藏" : q ? "搜索结果" : "全部站点") + "　·　" + count;
    none.hidden = !!count;
    none.textContent =
      only && !total
        ? "还没有收藏。点击站点旁的爱心，把常用网站放在这里。"
        : "没有匹配的站点，换个关键词试试。";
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
    const id = e.target.value;
    if (!id) return;
    const target = one("#" + id);
    if (target.hidden) {
      only = false;
      box.value = "";
      render();
    }
    target.scrollIntoView({ block: "start" });
    history.replaceState(history.state, "", "#" + id);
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
  const menu = one(".garden-menu");
  let pending = 0;
  const update = () => {
    pending = 0;
    const visible = groups.filter((g) => !g.section.hidden);
    const current =
      visible
        .filter((g) => g.section.getBoundingClientRect().top <= 163)
        .pop() || visible[0];
    if (!current || current.link.hasAttribute("aria-current")) return;
    for (const g of groups) g.link.removeAttribute("aria-current");
    current.link.setAttribute("aria-current", "location");
    const a = current.link.getBoundingClientRect(),
      m = menu.getBoundingClientRect();
    if (a.bottom > m.bottom || a.top < m.top)
      menu.scrollTop += a.top - m.top - 40;
    if (a.right > m.right || a.left < m.left)
      menu.scrollLeft += a.left - m.left - 18;
  };
  const track = () => {
    if (!pending) pending = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", track, { passive: true });
  window.addEventListener("resize", track);
  document.addEventListener(
    "astro:before-swap",
    () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
      cancelAnimationFrame(pending);
    },
    { once: true },
  );
  track();
  render();
}
