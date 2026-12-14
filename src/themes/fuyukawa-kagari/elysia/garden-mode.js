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
    const heading = section.querySelector("h2").textContent;
    const cards = Array.from(
      section.querySelectorAll(".garden-link"),
      (card) => {
        const url = card.querySelector("a").getAttribute("href"),
          button = card.querySelector("button");
        const text = (
          heading +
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
      link: one('.garden-menu a[href="#group-' + i + '"]'),
    };
  });
  function render() {
    const q = engine.value ? "" : box.value.trim().toLowerCase();
    let count = 0,
      total = 0;
    for (const { section, cards, link } of groups) {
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
  engine.onchange = () => {
    box.placeholder = engine.value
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
        engine.value +
          encodeURIComponent(term) +
          (engine.value.endsWith("/tags/") ? "/artworks" : ""),
        "_blank",
        "noopener,noreferrer",
      );
    else {
      render();
      top();
    }
  };
  const observer = new IntersectionObserver(
    () => {
      const visible = groups.filter((g) => !g.section.hidden);
      const current =
        visible
          .filter((g) => g.section.getBoundingClientRect().top <= 172)
          .pop() || visible[0];
      groups.forEach((g) => {
        if (g === current) g.link.setAttribute("aria-current", "location");
        else g.link.removeAttribute("aria-current");
      });
    },
    { rootMargin: "-125px 0px -45% 0px" },
  );
  groups.forEach((g) => observer.observe(g.section));
  document.addEventListener("astro:before-swap", () => observer.disconnect(), {
    once: true,
  });
  render();
}
