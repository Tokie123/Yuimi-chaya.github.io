import { sameEpisode, episodeKey } from "./connections.js";
export { episodeKey };

// Route adapters have a common episode model. External sites never enter the
// playback queue, including when every direct stream has failed.
export function roadsFor(item, disabled, data = item.episodeRoutes || []) {
  const roads = [];
  for (const name of new Set(item.sources)) {
    if (disabled.has(name)) continue;
    const parts =
      item.custom?.get(name) ||
      data
        .find(([source]) => source === name)?.[1]
        .map(([title, url]) => ({ title, url }));
    if (parts?.length) roads.push({ name, kind: "direct", parts });
  }
  const dm = item.sites?.DM84?.[0];
  if (!disabled.has("DM84") && /^\d+$/.test(dm)) {
    const length = Math.min(5000, item.siteEpisodes?.DM84 || item.size || 1);
    roads.push({
      name: "DM84",
      kind: "embed",
      parts: Array.from({ length }, (_, i) => ({
        title: "第" + (i + 1) + "集",
        frame: "https://dm84.top/p/" + dm + "-1-" + (i + 1) + ".html",
      })),
    });
  }
  const official = item.official?.filter(([, id]) => /^[\w-]{11}$/.test(id));
  if (official?.length)
    roads.push({
      name: "YouTube",
      kind: "official",
      parts: official.map(([title, id]) => ({
        title,
        frame: "https://www.youtube-nocookie.com/embed/" + id,
      })),
    });
  return roads;
}

export function externalLinks(item, disabled) {
  const links = [];
  for (const [name, [id]] of Object.entries(item.sites || {})) {
    if (disabled.has(name) || !/^\d+$/.test(id)) continue;
    if (name === "aafun")
      links.push([
        "aafun · 月之祠",
        "https://www.moonci.com/anime/" + id + ".html",
      ]);
    if (name === "DM84")
      links.push(["DM84", "https://dm84.top/v/" + id + ".html"]);
  }
  for (const [title, id] of item.official || [])
    if (/^[\w-]{11}$/.test(id))
      links.push([
        title + " · YouTube",
        "https://www.youtube.com/watch?v=" + id,
      ]);
  return links;
}

export function initialSelection(
  roads,
  history = {},
  preference = "",
  quality = () => 0,
) {
  const choices = roads.map((road) => ({
    road,
    index: history.label ? sameEpisode(road.parts, history.label) : -1,
  }));
  const rank = ({ road, index }) => [
    history.label && index < 0 ? 1 : 0,
    road.name === preference ? 0 : 1,
    road.kind === "direct" ? 0 : 1,
    road.name === history.source ? 0 : 1,
    quality(road.name),
    -road.parts.length,
  ];
  const score = new Map(choices.map((c) => [c, rank(c)]));
  const choice = choices.sort((a, b) => {
    const x = score.get(a),
      y = score.get(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  })[0];
  if (!choice) return null;
  const resume = choice.index >= 0;
  return {
    road: choice.road,
    index: resume ? choice.index : 0,
    pos:
      resume && choice.road.kind === "direct"
        ? history.pos ||
          Math.max(0, history.episodeLog?.[episodeKey(history.label)] || 0)
        : 0,
    missing: !!history.label && !resume,
  };
}

export function episodeRanges(length) {
  const step = length > 300 ? 100 : 50;
  return Array.from({ length: Math.ceil(length / step) }, (_, i) => ({
    start: i * step,
    end: Math.min(length, (i + 1) * step),
  }));
}

export function updateEpisodeLog(previous, title, pos, watched = false) {
  const k = episodeKey(title);
  const entries = Object.entries(previous || {})
    .filter(([key]) => key !== k)
    .slice(-149);
  entries.push([k, watched ? -1 : Math.max(0, Math.floor(pos))]);
  return Object.fromEntries(entries);
}

export function timeLabel(sec) {
  if (!(sec > 0)) return "";
  const seconds = Math.floor(sec);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
