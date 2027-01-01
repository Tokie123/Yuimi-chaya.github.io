if ("serviceWorker" in navigator && window.isSecureContext) {
  const start = () => {
    const install = async () => {
      try {
        const first = !navigator.serviceWorker.controller;
        await navigator.serviceWorker.register("/garden-sw.js", {
          scope: "/",
        });
        if (first && !navigator.connection?.saveData) {
          const ready = await navigator.serviceWorker.ready;
          const files = performance.getEntriesByType("resource")
            .filter(entry => entry.decodedBodySize > 0)
            .map(entry => new URL(entry.name))
            .filter(u => u.origin === location.origin &&
              /^\/(?:_astro|elysia|features|brand|themes\/fuyukawa-kagari\/assets)\//.test(u.pathname))
            .map(u => u.pathname + u.search);
          ready.active?.postMessage({ type: "warm", files });
        }
      } catch {}
    };
    if (window.requestIdleCallback)
      requestIdleCallback(install, { timeout: 6500 });
    else setTimeout(install, 1500);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
let lcp = 0;
try {
  new PerformanceObserver((entries) => {
    lcp = entries.getEntries().at(-1).startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
} catch {}
async function diagnose(button) {
  button.disabled = true;
  const dialog = document.createElement("dialog");
  dialog.style.cssText =
    "background:#fff9fb;color:#54243e;border:none;border-radius:22px;padding:24px;max-width:min(390px,90vw);margin:auto;line-height:1.75;box-shadow:0 12px 60px #20111a55";
  dialog.innerHTML =
    '<form method="dialog"><button style="float:right;color:inherit">关闭</button><b>访问诊断</b></form><p></p><div></div><strong>正在检查两条线路…</strong><br><a style="color:#a43166" hidden></a><p style="font-size:13px">按当前网络加载小图标的耗时推荐。两个站点的本机数据独立，切换前可先同步。</p>';
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  const nav = performance.getEntriesByType("navigation")[0];
  const entries = performance
    .getEntriesByType("resource")
    .filter((e) => e.name.startsWith(location.origin));
  dialog.querySelector("p").textContent =
    "首字节 " +
    Math.round(nav.responseStart) +
    " ms · 最大内容绘制 " +
    (lcp ? Math.round(lcp) + " ms" : "待测") +
    " · 本站已加载 " +
    Math.round(
      (nav.transferSize + entries.reduce((t, e) => t + e.transferSize, 0)) /
        1024,
    ) +
    " KB · 缓存命中 " +
    entries.filter((e) => !e.transferSize && e.decodedBodySize).length +
    " 项";
  const rows = await Promise.all(
    ["lyrain.cn", "mirror.lyrain.cn"].map(async (host, i) => {
      const name = i ? "镜像" : "主站";
      const start = performance.now(),
        img = new Image();
      img.referrerPolicy = "no-referrer";
      img.src = "https://" + host + "/brand/ego-32.png?probe=" + Date.now();
      const ms = await Promise.race([
        img
          .decode()
          .then(() => Math.round(performance.now() - start))
          .catch(() => Infinity),
        new Promise((resolve) => setTimeout(() => resolve(Infinity), 4500)),
      ]);
      return { name, ms, host };
    }),
  );
  button.disabled = false;
  dialog.querySelector("div").textContent = rows
    .map((r) => r.name + " " + (isFinite(r.ms) ? r.ms + " ms" : "暂不可用"))
    .join("　");
  const best = rows.sort((a, b) => a.ms - b.ms)[0];
  dialog.querySelector("strong").textContent = isFinite(best.ms)
    ? "推荐" + best.name
    : "暂时无法判断，请检查网络";
  if (isFinite(best.ms) && best.host !== location.hostname) {
    const link = dialog.querySelector("a");
    link.href = "https://" + best.host + location.pathname;
    link.textContent = "打开" + best.name + " ↗";
    link.hidden = false;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-diagnose]");
  if (b) void diagnose(b);
});
if (["/", "/library/", "/nav/"].includes(location.pathname)) {
  setTimeout(async () => {
    try {
      if (
        !localStorage.getItem("lyrain-library-history") &&
        !localStorage.getItem("lyrain-garden-pins") &&
        !localStorage.getItem("lyrain-garden-custom") &&
        !localStorage.getItem("lyrain-garden-favorites")
      )
        return;
      if (
        JSON.parse(localStorage.getItem("lyrain-revisions-v2") || "[]")[0]
          ?.time >
        Date.now() - 86400000
      )
        return;
      (await import("../library/cloud.js")).checkpoint();
    } catch {}
  }, 8000);
}
