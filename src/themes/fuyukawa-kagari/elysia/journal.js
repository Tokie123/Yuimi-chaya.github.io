export function phase(hour = new Date().getHours()) {
  if (hour < 6 || hour >= 19) return { index: 1, name: "night" };
  if (hour < 11) return { index: 0, name: "dawn" };
  if (hour < 17) return { index: 3, name: "noon" };
  return { index: 4, name: "dusk" };
}

export function readList(name) {
  try {
    const value = JSON.parse(localStorage.getItem("lyrain-ely3-" + name));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

export function record(rows, id, progress, at) {
  return [{ id, progress, at }, ...rows.filter(r => r?.id && r.id !== id)].slice(0, 30);
}

export function rememberVisit(name, id, progress) {
  const next = record(readList(name), id, progress, Date.now());
  try { localStorage.setItem("lyrain-ely3-" + name, JSON.stringify(next)); } catch {}
}

export function visitDay(date = new Date()) {
  const day = [date.getFullYear(), date.getMonth()+1, date.getDate()].join("-");
  const days = readList("days").filter(d => typeof d === "string");
  if (!days.includes(day)) {
    try { localStorage.setItem("lyrain-ely3-days", JSON.stringify([...days, day])); } catch {}
  }
}
