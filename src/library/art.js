const hosts = ["lain.bgm.tv", "web.feifeiacc.vip", "img.dytt-tupian.com"];
const base = "/library/api/read/art/";
export function upstreamImage(path) {
  if (!path.startsWith(base)) return;
  const [index, ...rest] = path.slice(base.length).split("/");
  const file = rest.join("/");
  if (!/^[012]$/.test(index) || file.length > 180) return;
  const accepted =
    index === "0"
      ? /^(?:r\/(?:100|200|400)\/)?pic\/(?:cover|crt|prsn)\/[a-z]\/[\da-f]{2}\/[\da-f]{2}\/[\w-]+\.(?:jpg|jpeg|webp|png)$/i
      : /^upload\/vod\/[\w-]+\/[\w-]+\.(?:jpg|jpeg|webp|png)$/i;
  if (accepted.test(file)) return "https://" + hosts[index] + "/" + file;
}
// Start secondary images only when the user is about to see them.
let observer;
export function loadArt(img, src, fallback, deferred = false, book = false) {
  const path = book ? src : siteImage(src);
  if (!path) {
    fallback();
    return;
  }
  let retried = false;
  img.onerror = () => {
    if (!retried && path.startsWith(base)) {
      retried = true;
      img.removeAttribute("src");
      setTimeout(() => {
        if (img.isConnected) img.src = path;
      }, 450);
    } else {
      img.onerror = null;
      fallback();
    }
  };
  if (!deferred || !globalThis.IntersectionObserver) {
    img.src = path;
    return;
  }
  img.fetchPriority = "low";
  img.dataset.art = path;
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          observer.unobserve(e.target);
          e.target.src = e.target.dataset.art;
        }
    },
    { rootMargin: "100px" },
  );
  observer.observe(img);
}
export function loadCover(img, source, fallback, book = false) {
  img.loading = "lazy";
  img.decoding = "async";
  // Route only bundled numeric posters to the thumbnail endpoint.
  const local = source?.startsWith(location.origin + "/")
    ? source.slice(location.origin.length)
    : source;
  const compact = globalThis.matchMedia?.("(max-width: 600px)")?.matches;
  const tiny = globalThis.navigator?.connection?.saveData ||
    (compact && globalThis.matchMedia?.("(max-resolution: 1.2dppx)")?.matches);
  const path = local?.replace(
    /^\/library\/posters\/(\d+\.webp)$/,
    tiny ? "/library/thumbs/xs/$1" : compact ? "/library/thumbs/s/$1" : "/library/thumbs/$1",
  );
  loadArt(
    img,
    path,
    () => {
      if (path !== local) loadArt(img, source, fallback);
      else fallback();
    },
    true,
    book,
  );
}

export function releaseArt(root) {
  if (observer)
    for (const el of root.querySelectorAll("[data-art]"))
      observer.unobserve(el);
}
export function siteImage(src) {
  if (!src || !/^https?:\/\//.test(src)) return src;
  const u = new URL(src);
  const index = hosts.indexOf(u.hostname);
  if (index < 0) return src;
  const path = base + index + u.pathname;
  return upstreamImage(path) ? path : "/library/unannounced.svg";
}
