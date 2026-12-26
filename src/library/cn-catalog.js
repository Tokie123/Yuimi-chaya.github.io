const host = "https://music.163.com/";
export function cloudUrl(kind, id) {
  if (kind === "search")
    return host + "#/search/m/?type=1&s=" + encodeURIComponent(id.trim());
  if (
    !["playlist", "song", "discover/toplist"].includes(kind) ||
    typeof id !== "string" ||
    !/^[1-9]\d{0,15}$/.test(id)
  )
    return null;
  return host + kind + "?id=" + id;
}
export function playlistId(text) {
  const raw = text.trim();
  if (cloudUrl("playlist", raw)) return raw;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !["music.163.com", "y.music.163.com"].includes(url.host) ||
      url.username ||
      url.password
    )
      return null;
    const path = url.hash.startsWith("#/")
      ? new URL(url.hash.slice(1), host)
      : url;
    if (path.origin !== url.origin && path.origin !== host.slice(0, -1))
      return null;
    if (!/^\/(?:m\/|share\/)?playlist\/?$/.test(path.pathname)) return null;
    const id = path.searchParams.get("id");
    return cloudUrl("playlist", id) ? id : null;
  } catch {
    return null;
  }
}
export function catalog(lists) {
  const rows = new Map();
  const sorted = Object.entries(lists).sort(
    ([a], [b]) => Number(b === "3778678") - Number(a === "3778678"),
  );
  for (const [chart, { entries }] of sorted) {
    for (const [pos, [id, title, artist]] of entries.entries()) {
      if (!cloudUrl("song", id) || !title || !artist) continue;
      if (!rows.has(id)) rows.set(id, { id, title, artist, places: new Map() });
      rows.get(id).places.set(chart, pos + 1);
    }
  }
  return [...rows.values()];
}
export function normalize(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·《》“”‘’'".,、。，\-_:：()（）]/g, "");
}
export function filterMusic(rows, text, chart = "") {
  const terms = text.trim().split(/\s+/).map(normalize).filter(Boolean);
  const results = rows.filter((r) => {
    if (chart && !r.places?.has(chart)) return false;
    const hay = normalize(r.title + " " + (r.artist || ""));
    return terms.every((t) => hay.includes(t));
  });
  if (chart) results.sort((a, b) => a.places.get(chart) - b.places.get(chart));
  if (terms.length) {
    const q = terms.join("");
    const score = (r) =>
      normalize(r.title) === q
        ? 3
        : normalize(r.artist || "") === q
          ? 2
          : normalize(r.title).startsWith(q)
            ? 1
            : 0;
    results.sort((a, b) => score(b) - score(a));
  }
  return results;
}
export function collectFiles(files, existing) {
  const stems = (f) =>
    (f.webkitRelativePath || f.name)
      .replace(/\.[^.]+$/, "")
      .normalize("NFC")
      .toLowerCase();
  const lyrics = new Map(
    files
      .filter((f) => /\.lrc$/i.test(f.name) && f.size <= 1e6)
      .map((f) => [stems(f), f]),
  );
  const ids = new Set(existing.map((x) => x.id));
  const added = [];
  for (const f of files) {
    if (!f.size || !/\.(mp3|aac|m4a|ogg|opus|flac|wav|oga|webm)$/i.test(f.name))
      continue;
    const id = f.name + "-" + f.size + "-" + f.lastModified;
    if (ids.has(id)) continue;
    ids.add(id);
    const base = f.name.replace(/\.[^.]+$/, "");
    const split = base.indexOf(" - ");
    added.push({
      file: f,
      id,
      title: split > 0 ? base.slice(split + 3) : base,
      artist: split > 0 ? base.slice(0, split) : "",
      lyric: lyrics.get(stems(f)),
    });
  }
  return added;
}
