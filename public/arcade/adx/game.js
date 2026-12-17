import {
  SONGS,
  DIFFS,
  LANE_COLORS,
  WEIGHT,
  laneAngle,
  getAudioFor,
  getChartFor,
} from "./songs.js";
import { createAudio } from "./audio.js";

const $ = (s) => document.querySelector(s);
const canvas = $("#stage");
const c2d = canvas.getContext("2d");
const homeEl = $("#home");
const resultEl = $("#result");
const pauseEl = $("#pause");
const chartsEl = $("#chartsModal");
const songsEl = $("#songs");
const diffsEl = $("#diffs");
const bestEl = $("#best");
const offsetEl = $("#offset");
const offsetOutEl = $("#offsetOut");
const pauseBtn = $("#pauseBtn");
const pauseSongEl = $("#pauseSong");
const stageDl = $("#dlList");
const stageCustom = $("#customList");
const chartFileEl = $("#chartFile");
const importMsgEl = $("#importMsg");

const BEST_KEY = "arcadeAdx.best.v1";
const CUSTOM_KEY = "arcadeAdx.custom.v1";
const OFFSET_KEY = "arcadeAdx.offset.v1";

const WIN = { cp: 0.032, perfect: 0.066, great: 0.108, good: 0.145 };
const RATIO = { cp: 1, perfect: 1, great: 0.8, good: 0.5, miss: 0 };
const BBONUS = { cp: 1, perfect: 0.75, great: 0.5, good: 0.25, miss: 0 };
const LABEL = { cp: "PERFECT", perfect: "PERFECT", great: "GREAT", good: "GOOD", miss: "MISS" };
const POP_COLOR = {
  cp: "#ffe27a",
  perfect: "#ffd166",
  great: "#ff8fb1",
  good: "#7fe3a1",
  miss: "#b9b3cf",
};
const APPROACH = 1.12;
const SLIDE_STEP_BEATS = 0.62;
const KEY_LANE = {
  KeyQ: 7,
  KeyW: 0,
  KeyE: 1,
  KeyA: 6,
  KeyD: 2,
  KeyZ: 5,
  KeyX: 4,
  KeyC: 3,
};

const ART = {
  neon: {
    bg: "linear-gradient(135deg,#ff6fb5,#7b3fe4 56%,#5fe3ff)",
    svg: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="3" stroke-dasharray="6 5"/><path d="M36 10L20 35h11l-4 19 18-27H33z" fill="#fff"/></svg>',
  },
  stardust: {
    bg: "linear-gradient(135deg,#3d2a8c,#6a4be0 52%,#ffd76a)",
    svg: '<svg viewBox="0 0 64 64"><path d="M32 8l6.5 17.5L56 32l-17.5 6.5L32 56l-6.5-17.5L8 32l17.5-6.5z" fill="#fff"/><circle cx="47" cy="15" r="3" fill="#fff" opacity=".85"/><circle cx="15" cy="48" r="2.2" fill="#fff" opacity=".7"/></svg>',
  },
  firework: {
    bg: "linear-gradient(135deg,#ff9f43,#c0392b 52%,#5ff0c8)",
    svg: '<svg viewBox="0 0 64 64"><g stroke="#fff" stroke-width="3.6" stroke-linecap="round"><path d="M32 9v12M32 43v12M9 32h12M43 32h12M16 16l8.5 8.5M39.5 39.5L48 48M48 16l-8.5 8.5M24.5 39.5L16 48"/></g><circle cx="32" cy="32" r="5" fill="#fff"/></svg>',
  },
};

// ---------------------------------------------------------------------------
// small utilities
// ---------------------------------------------------------------------------
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const round3 = (v) => Math.round(v * 1000) / 1000;
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
function rankOf(a) {
  if (a >= 100.5) return "S+";
  if (a >= 100) return "S";
  if (a >= 98) return "AAA";
  if (a >= 95) return "AA";
  if (a >= 90) return "A";
  if (a >= 80) return "BBB";
  if (a >= 70) return "BB";
  if (a >= 60) return "B";
  return "C";
}
function rankBg(rank) {
  if (rank === "S+" || rank === "S") return "linear-gradient(140deg,#fff4b8,#ffb703)";
  if (rank === "AAA" || rank === "AA" || rank === "A") return "linear-gradient(140deg,#ffffff,#bba7ff)";
  return "linear-gradient(140deg,#eae5f6,#aaa3c0)";
}
function applyTheme(el, th) {
  el.style.setProperty("--bg1", th.bg1);
  el.style.setProperty("--bg2", th.bg2);
  el.style.setProperty("--accent", th.accent);
  el.style.setProperty("--accent2", th.accent2);
  el.style.setProperty("--accent-soft", hexToRgba(th.accent, 0.24));
  el.style.setProperty("--accent2-soft", hexToRgba(th.accent2, 0.18));
}

// ---------------------------------------------------------------------------
// persistent state
// ---------------------------------------------------------------------------
const audio = createAudio();
const app = {
  screen: "home",
  songIdx: 0,
  selId: "normal",
  offsetMs: 0,
  best: {},
  custom: [],
};
let G = null;
let dpr = 1;
const pointers = new Map();
const keysDown = new Set();
const customChartCache = new Map();

function loadState() {
  try {
    const b = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
    if (b && typeof b === "object" && !Array.isArray(b)) app.best = b;
  } catch {}
  try {
    const c = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]");
    if (Array.isArray(c))
      app.custom = c
        .filter((x) => x && typeof x.id === "string" && typeof x.song === "string" && Array.isArray(x.notes))
        .slice(0, 20);
  } catch {}
  try {
    const o = Number(localStorage.getItem(OFFSET_KEY) || "0");
    if (Number.isFinite(o)) app.offsetMs = clamp(Math.round(o / 5) * 5, -150, 150);
  } catch {}
  offsetEl.value = String(app.offsetMs);
  offsetOutEl.textContent = fmtOffset(app.offsetMs);
}
function saveBest() {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(app.best));
  } catch {}
}
function saveCustom() {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(app.custom));
  } catch {}
}
function fmtOffset(v) {
  return (v > 0 ? "+" : "") + v + " ms";
}
const keyOf = (song, selId) => song.id + ":" + selId;

// ---------------------------------------------------------------------------
// built-in selection resolution
// ---------------------------------------------------------------------------
function selOptions(song) {
  const opts = DIFFS.map((d, i) => ({ id: d.id, name: d.name, level: song.levels[i] }));
  for (const c of app.custom) if (c.song === song.id) opts.push({ id: c.id, name: c.diff, level: c.level, custom: true });
  return opts;
}
function ensureSel(song) {
  const opts = selOptions(song);
  if (!opts.some((o) => o.id === app.selId)) app.selId = "normal";
}
function resolveSel(song, selId) {
  const di = DIFFS.findIndex((d) => d.id === selId);
  if (di >= 0) {
    return {
      id: selId,
      name: DIFFS[di].name,
      level: song.levels[di],
      chart: getChartFor(song, di),
      builtin: di,
    };
  }
  const c = app.custom.find((x) => x.id === selId && x.song === song.id);
  if (c) {
    let chart = customChartCache.get(song.id + ":" + c.id);
    if (!chart) {
      chart = buildCustomChart(song, c);
      customChartCache.set(song.id + ":" + c.id, chart);
    }
    return { id: c.id, name: c.diff, level: c.level, chart, custom: c };
  }
  const di2 = DIFFS.findIndex((d) => d.id === "normal");
  return {
    id: "normal",
    name: DIFFS[di2].name,
    level: song.levels[di2],
    chart: getChartFor(song, di2),
    builtin: di2,
  };
}

// ---------------------------------------------------------------------------
// custom chart format ("adx-web-chart"): validate, build, export
// ---------------------------------------------------------------------------
function normalizeNoteSpec(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = raw.type;
  const beat = Number(raw.beat);
  if (!Number.isFinite(beat)) return null;
  if (type === "tap" || type === "break") {
    const lane = Number(raw.lane);
    if (!Number.isInteger(lane) || lane < 0 || lane > 7) return null;
    return { type: "tap", beat, lane, brk: type === "break" || !!raw.brk };
  }
  if (type === "hold") {
    const lane = Number(raw.lane);
    const dur = Number(raw.dur ?? raw.duration);
    if (!Number.isInteger(lane) || lane < 0 || lane > 7) return null;
    if (!Number.isFinite(dur) || dur <= 0 || dur > 64) return null;
    return { type: "hold", beat, lane, dur };
  }
  if (type === "slide") {
    const lane = Number(raw.lane);
    const steps = Number(raw.steps ?? 2);
    const dir = Number(raw.dir ?? 1) < 0 ? -1 : 1;
    if (!Number.isInteger(lane) || lane < 0 || lane > 7) return null;
    if (!Number.isInteger(steps) || steps < 1 || steps > 6) return null;
    return { type: "slide", beat, lane, dir, steps };
  }
  if (type === "touch") {
    let angle = Number(raw.angle);
    if (!Number.isFinite(angle)) {
      if (Number.isInteger(raw.lane)) angle = laneAngle(((raw.lane % 8) + 8) % 8) + (Number(raw.offset) || 0);
      else angle = -Math.PI / 2;
    }
    const r = clamp(Number.isFinite(Number(raw.r)) ? Number(raw.r) : 0.68, 0.4, 0.86);
    return { type: "touch", beat, angle, r };
  }
  return null;
}

function buildCustomChart(song, custom) {
  const beatSec = 60 / song.bpm;
  const leadIn = 4 * beatSec + 0.25;
  const audioMeta = getAudioFor(song);
  const songBeats = audioMeta.totalBeats;
  const notes = [];
  let totalBase = 0;
  let breaks = 0;
  let maxEnd = 0;
  let bad = 0;
  for (const raw of custom.notes) {
    const s = normalizeNoteSpec(raw);
    if (!s) {
      bad++;
      continue;
    }
    const lane = s.lane;
    if (s.type === "tap") {
      if (s.beat < 0 || s.beat > songBeats) {
        bad++;
        continue;
      }
      notes.push({ type: "tap", lane, beat: s.beat, t: leadIn + s.beat * beatSec, brk: !!s.brk });
      totalBase += s.brk ? WEIGHT.break : WEIGHT.tap;
      if (s.brk) breaks++;
      maxEnd = Math.max(maxEnd, s.beat);
    } else if (s.type === "hold") {
      const endBeat = s.beat + s.dur;
      if (s.beat < 0 || endBeat > songBeats) {
        bad++;
        continue;
      }
      notes.push({ type: "hold", lane, beat: s.beat, t: leadIn + s.beat * beatSec, endBeat, endT: leadIn + endBeat * beatSec });
      totalBase += WEIGHT.hold;
      maxEnd = Math.max(maxEnd, endBeat);
    } else if (s.type === "slide") {
      const endBeat = s.beat + s.steps * SLIDE_STEP_BEATS;
      if (s.beat < 0 || endBeat > songBeats) {
        bad++;
        continue;
      }
      notes.push({
        type: "slide",
        lane,
        beat: s.beat,
        t: leadIn + s.beat * beatSec,
        dir: s.dir,
        steps: s.steps,
        traceBeats: s.steps * SLIDE_STEP_BEATS,
        traceSec: s.steps * SLIDE_STEP_BEATS * beatSec,
      });
      totalBase += WEIGHT.slide;
      maxEnd = Math.max(maxEnd, endBeat);
    } else if (s.type === "touch") {
      if (s.beat < 0 || s.beat > songBeats) {
        bad++;
        continue;
      }
      notes.push({ type: "touch", beat: s.beat, t: leadIn + s.beat * beatSec, angle: s.angle, r: s.r });
      totalBase += WEIGHT.touch;
      maxEnd = Math.max(maxEnd, s.beat);
    }
  }
  if (!notes.length) throw new Error("谱面里没有可用的音符");
  if (bad > 0) throw new Error(`有 ${bad} 个音符格式不正确或超出曲目时长`);
  notes.sort((a, b) => a.t - b.t);
  // sanity: same-lane conflicts & overlapping slides
  for (let i = 0; i < notes.length; i++) {
    const a = notes[i];
    if (a.type === "slide") {
      const to = a.t + a.traceSec + 0.15;
      for (let j = i + 1; j < notes.length; j++) {
        if (notes[j].t > to) break;
        throw new Error("滑动音符持续期间不能有其他音符");
      }
    }
    if (a.type === "hold") {
      for (let j = i + 1; j < notes.length; j++) {
        if (notes[j].t > a.endT + 0.09) break;
        if (notes[j].lane === a.lane) throw new Error("长条音符期间同一键位不能有其他音符");
      }
    }
  }
  const totalBeats = Math.max(16, Math.ceil((maxEnd + 0.01) / 4) * 4);
  return {
    notes,
    totalBase,
    breaks,
    count: notes.length,
    totalBeats,
    leadIn,
    beatSec,
    bpm: song.bpm,
    endTime: leadIn + totalBeats * beatSec,
    finishAt: leadIn + totalBeats * beatSec + 0.85,
    songEnd: leadIn + totalBeats * beatSec + 1.7,
    audioDuration: audioMeta.duration,
    custom: true,
  };
}

function exportSpec(song, notes, meta) {
  return {
    format: "adx-web-chart",
    version: 1,
    song: song.id,
    title: meta.title,
    difficulty: meta.diff,
    level: meta.level,
    bpm: song.bpm,
    totalBeats: meta.totalBeats,
    notes: notes.map((n) => {
      if (n.type === "tap") {
        const o = { type: "tap", beat: round3(n.beat), lane: n.lane };
        if (n.brk) o.brk = true;
        return o;
      }
      if (n.type === "hold") return { type: "hold", beat: round3(n.beat), lane: n.lane, dur: round3(n.endBeat - n.beat) };
      if (n.type === "slide") return { type: "slide", beat: round3(n.beat), lane: n.lane, dir: n.dir, steps: n.steps };
      return { type: "touch", beat: round3(n.beat), angle: round3(n.angle), r: round3(n.r) };
    }),
  };
}

function downloadText(filename, text) {
  try {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1600);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// home screen
// ---------------------------------------------------------------------------
function renderHome() {
  const song = SONGS[app.songIdx];
  ensureSel(song);
  applyTheme(homeEl, song.theme);
  applyTheme(resultEl, song.theme);
  applyTheme(pauseEl, song.theme);

  songsEl.innerHTML = SONGS.map((s, i) => {
    const art = ART[s.id];
    const rec = app.best[keyOf(s, app.selId)];
    return `<button class="song-card" type="button" role="option" data-song="${i}" aria-selected="${i === app.songIdx}">
      <span class="disc" style="background:${art.bg}">${art.svg}</span>
      <span class="meta"><strong>${esc(s.title)}</strong><em>${esc(s.en)}</em><small>${s.bpm} BPM · ${esc(s.genre)}</small></span>
      <span class="rec">${rec ? `最佳<b>${rec.acc.toFixed(2)}%</b>` : `<b style="opacity:.4">—</b>`}</span>
    </button>`;
  }).join("");

  const opts = selOptions(song);
  diffsEl.innerHTML = opts
    .map(
      (o) =>
        `<button type="button" data-diff="${esc(o.id)}" aria-pressed="${o.id === app.selId}"${o.custom ? ' class="custom"' : ""}>${esc(o.name)}<b>Lv.${o.level}</b></button>`,
    )
    .join("");

  const sel = resolveSel(song, app.selId);
  const rec = app.best[keyOf(song, app.selId)];
  bestEl.innerHTML = `${sel.chart.count} 音符` + (rec ? ` · 最佳 <b>${rec.acc.toFixed(4)}%</b> ${esc(rec.rank)}` : " · 暂无记录");
  offsetOutEl.textContent = fmtOffset(app.offsetMs);
}

songsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-song]");
  if (!btn) return;
  app.songIdx = Number(btn.dataset.song) || 0;
  renderHome();
});
diffsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-diff]");
  if (!btn) return;
  app.selId = btn.dataset.diff;
  renderHome();
});
offsetEl.addEventListener("input", () => {
  app.offsetMs = clamp(Math.round(Number(offsetEl.value) / 5) * 5, -150, 150);
  offsetOutEl.textContent = fmtOffset(app.offsetMs);
  try {
    localStorage.setItem(OFFSET_KEY, String(app.offsetMs));
  } catch {}
});
$("#start").addEventListener("click", () => {
  audio.unlock();
  startPlay();
});
$("#chartsBtn").addEventListener("click", openCharts);
$("#chartsClose").addEventListener("click", closeCharts);
chartsEl.addEventListener("click", (e) => {
  if (e.target === chartsEl) closeCharts();
});

// ---------------------------------------------------------------------------
// charts modal: downloads + custom import
// ---------------------------------------------------------------------------
function openCharts() {
  setImportMsg("", "");
  renderChartsModal();
  chartsEl.hidden = false;
}
function closeCharts() {
  chartsEl.hidden = true;
}
function setImportMsg(text, kind) {
  importMsgEl.textContent = text;
  importMsgEl.className = "import-msg" + (kind ? " " + kind : "");
}
function renderChartsModal() {
  const song = SONGS[app.songIdx];
  applyTheme(chartsEl, song.theme);
  stageDl.innerHTML = DIFFS.map((d, i) => {
    const ch = getChartFor(song, i);
    return `<div class="dl-row">
      <span><b>${esc(song.title)} · ${d.name}</b><small>Lv.${song.levels[i]} · ${ch.count} 音符 · ${ch.breaks} 个 BREAK · ${ch.totalBeats} 拍</small></span>
      <button type="button" class="mini-btn accent" data-dl="${d.id}">下载 JSON</button>
    </div>`;
  }).join("");
  stageCustom.innerHTML = app.custom.length
    ? app.custom
        .map((c) => {
          const sName = SONGS.find((s) => s.id === c.song)?.title || c.song;
          return `<div class="dl-row">
            <span><b>${esc(c.title || c.diff)}</b><small>${esc(sName)} · ${esc(c.diff)} · Lv.${c.level} · ${c.notes.length} 音符</small></span>
            <span class="row-actions">
              <button type="button" class="mini-btn" data-export="${esc(c.id)}">下载</button>
              <button type="button" class="mini-btn danger" data-del="${esc(c.id)}">删除</button>
            </span>
          </div>`;
        })
        .join("")
    : `<p class="sheet-hint" style="margin:0">还没有导入的谱面。</p>`;
}
stageDl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-dl]");
  if (!btn) return;
  const song = SONGS[app.songIdx];
  const di = DIFFS.findIndex((d) => d.id === btn.dataset.dl);
  if (di < 0) return;
  const chart = getChartFor(song, di);
  const spec = exportSpec(song, chart.notes, {
    title: `${song.title} · ${DIFFS[di].name}`,
    diff: DIFFS[di].name,
    level: song.levels[di],
    totalBeats: chart.totalBeats,
  });
  downloadText(`adx-${song.id}-${DIFFS[di].id}.json`, JSON.stringify(spec, null, 1));
});
stageCustom.addEventListener("click", (e) => {
  const dl = e.target.closest("[data-export]");
  if (dl) {
    const c = app.custom.find((x) => x.id === dl.dataset.export);
    if (!c) return;
    const song = SONGS.find((s) => s.id === c.song) || SONGS[app.songIdx];
    const spec = {
      format: "adx-web-chart",
      version: 1,
      song: c.song,
      title: c.title,
      difficulty: c.diff,
      level: c.level,
      bpm: song.bpm,
      notes: c.notes.map((n) => ({ ...n, beat: round3(n.beat), ...(n.type === "touch" ? { angle: round3(n.angle), r: round3(n.r) } : {}) })),
    };
    downloadText(`adx-custom-${c.song}-${c.id}.json`, JSON.stringify(spec, null, 1));
    return;
  }
  const del = e.target.closest("[data-del]");
  if (del) {
    const id = del.dataset.del;
    app.custom = app.custom.filter((x) => x.id !== id);
    customChartCache.forEach((_, k) => {
      if (k.endsWith(":" + id)) customChartCache.delete(k);
    });
    saveCustom();
    if (app.selId === id) app.selId = "normal";
    renderChartsModal();
    renderHome();
    setImportMsg("已删除该自制谱面", "ok");
  }
});
chartFileEl.addEventListener("change", async () => {
  const f = chartFileEl.files && chartFileEl.files[0];
  chartFileEl.value = "";
  if (!f) return;
  if (f.size > 2 * 1024 * 1024) {
    setImportMsg("文件过大（上限 2MB）", "err");
    return;
  }
  try {
    const text = await f.text();
    const custom = importChartText(text, SONGS[app.songIdx]);
    setImportMsg(`导入成功：「${custom.title}」已加入「${SONGS.find((s) => s.id === custom.song)?.title}」`, "ok");
  } catch (err) {
    setImportMsg(err && err.message ? err.message : "导入失败", "err");
  }
});

function importChartText(text, fallbackSong) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("文件不是有效的 JSON 谱面文件");
  }
  if (!data || data.format !== "adx-web-chart" || data.version !== 1 || !Array.isArray(data.notes))
    throw new Error('不是 ADX 网页版谱面（需要 "format":"adx-web-chart", "version":1 和 notes 数组）');
  let song = fallbackSong;
  if (data.song != null) {
    const found = SONGS.find((s) => s.id === data.song);
    if (!found) throw new Error(`谱面指定的曲目不存在：${String(data.song).slice(0, 20)}（可选：${SONGS.map((s) => s.id).join(" / ")}）`);
    song = found;
  }
  if (data.notes.length === 0) throw new Error("谱面里没有音符");
  if (data.notes.length > 4000) throw new Error("音符数量过多（上限 4000）");
  const specs = data.notes.map(normalizeNoteSpec);
  const bad = specs.filter((s) => !s).length;
  if (bad) throw new Error(`有 ${bad} 个音符格式不正确`);
  const title = String(data.title || song.title + " · 自制").trim().slice(0, 40) || "自制谱面";
  const diff = String(data.difficulty || "自制").trim().slice(0, 10) || "自制";
  const level = clamp(Math.round(Number(data.level) || 9), 1, 15);
  const custom = {
    id: "c" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
    song: song.id,
    title,
    diff,
    level,
    notes: specs,
    ts: Date.now(),
  };
  buildCustomChart(song, custom); // throws if invalid (range / overlap)
  app.custom.push(custom);
  if (app.custom.length > 20) app.custom.splice(0, app.custom.length - 20);
  saveCustom();
  app.songIdx = SONGS.findIndex((s) => s.id === song.id);
  app.selId = custom.id;
  renderChartsModal();
  renderHome();
  return custom;
}

// ---------------------------------------------------------------------------
// gameplay state
// ---------------------------------------------------------------------------
function gameNow() {
  if (!G) return 0;
  if (G.paused) return (G.frozenNow ?? 0) - G.offsetSec;
  return audio.songTime() - G.offsetSec;
}
function gradeOf(dt) {
  const a = Math.abs(dt);
  if (a <= WIN.cp) return "cp";
  if (a <= WIN.perfect) return "perfect";
  if (a <= WIN.great) return "great";
  if (a <= WIN.good) return "good";
  return null;
}
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function laneFromAngle(ang) {
  const idx = Math.round((ang + Math.PI / 2) / (Math.PI / 4));
  return ((idx % 8) + 8) % 8;
}

function startPlay() {
  const song = SONGS[app.songIdx];
  ensureSel(song);
  const sel = resolveSel(song, app.selId);
  const audioMeta = getAudioFor(song);
  const notes = sel.chart.notes.map((n) => ({
    ...n,
    state: "pending",
    result: null,
    progress: 0,
    lastAng: 0,
    target: 0,
    ptr: null,
    grade: null,
    pendingGrade: null,
    dt: 0,
    startAt: 0,
    auto: false,
  }));
  G = {
    song,
    sel,
    selId: sel.id,
    chart: sel.chart,
    notes,
    head: 0,
    offsetSec: app.offsetMs / 1000,
    SC: {
      earned: 0,
      bonus: 0,
      combo: 0,
      maxCombo: 0,
      counts: { cp: 0, perfect: 0, great: 0, good: 0, miss: 0 },
      judged: 0,
      lastComboAt: 0,
    },
    popup: null,
    effects: [],
    flash: new Float64Array(8),
    paused: false,
    frozenNow: 0,
    done: false,
    geo: null,
    backdrop: null,
    audioMeta,
  };
  pointers.clear();
  keysDown.clear();
  app.screen = "play";
  homeEl.hidden = true;
  resultEl.hidden = true;
  pauseEl.hidden = true;
  chartsEl.hidden = true;
  pauseBtn.hidden = false;
  resize();
  audio.start(audioMeta.events, song.bpm, 0);
}

function goHome() {
  audio.stop();
  pointers.clear();
  keysDown.clear();
  G = null;
  app.screen = "home";
  resultEl.hidden = true;
  pauseEl.hidden = true;
  pauseBtn.hidden = true;
  homeEl.hidden = false;
  renderHome();
}

function pauseGame() {
  if (app.screen !== "play" || !G || G.done || G.paused) return;
  G.paused = true;
  G.frozenNow = audio.songTime();
  audio.pause();
  pointers.clear();
  keysDown.clear();
  const ss = G.song;
  pauseSongEl.textContent = `${ss.title} · ${G.sel.name} Lv.${G.sel.level}`;
  pauseEl.hidden = false;
  pauseBtn.hidden = true;
}
function resumeGame() {
  if (!G || !G.paused) return;
  G.paused = false;
  pauseEl.hidden = true;
  pauseBtn.hidden = false;
  audio.resume();
}
pauseBtn.addEventListener("click", pauseGame);
$("#resumeBtn").addEventListener("click", resumeGame);
$("#restartBtn").addEventListener("click", () => {
  audio.stop();
  pauseEl.hidden = true;
  startPlay();
});
$("#quitBtn").addEventListener("click", () => {
  pauseEl.hidden = true;
  goHome();
});
$("#resAgain").addEventListener("click", () => {
  audio.stop();
  startPlay();
});
$("#resBack").addEventListener("click", goHome);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && app.screen === "play" && G && !G.paused && !G.done) pauseGame();
});

// ---------------------------------------------------------------------------
// judging
// ---------------------------------------------------------------------------
function liveAch() {
  if (!G) return 0;
  const s = G.SC;
  const ch = G.chart;
  const base = (s.earned / ch.totalBase) * 100;
  const bonus = ch.breaks ? (s.bonus / ch.breaks) * 1.0 : 0;
  return Math.min(101, base + bonus);
}

function releaseJobsFor(n) {
  for (const p of pointers.values()) {
    if (p.job && p.job.note === n) p.job = null;
  }
}

function finishNote(n, result, dt, allowSide) {
  if (n.state === "done") return;
  n.state = "done";
  n.result = result;
  const S = G.SC;
  const weight = n.type === "tap" && n.brk ? WEIGHT.break : WEIGHT[n.type];
  S.earned += weight * RATIO[result];
  if (n.brk) S.bonus += BBONUS[result];
  S.counts[result]++;
  S.judged++;
  if (result === "miss") {
    S.combo = 0;
  } else {
    S.combo++;
    if (S.combo > S.maxCombo) S.maxCombo = S.combo;
  }
  S.lastComboAt = performance.now();
  const side =
    allowSide && result !== "miss" && Math.abs(dt || 0) > 0.008 ? ((dt || 0) < 0 ? "FAST" : "LATE") : "";
  G.popup = { result, t0: performance.now(), brk: !!n.brk, side };
  const t0 = performance.now();
  if (n.type === "touch") {
    G.effects.push({ kind: "touch", angle: n.angle, r: n.r, result, t0 });
  } else {
    G.flash[n.lane] = t0;
    G.effects.push({ kind: n.brk && result !== "miss" ? "break" : n.type === "slide" ? "slide" : "pad", lane: n.lane, result, t0 });
  }
  if (result === "miss") audio.sfx("miss");
  else if (n.type === "touch") audio.sfx("touch");
  else if (n.type === "slide") audio.sfx("slide");
  else if (n.brk) audio.sfx("break");
  else if (n.type === "hold") audio.sfx("hold");
  else audio.sfx("tap");
  releaseJobsFor(n);
}

function completeSlide(n) {
  if (n.state !== "sliding") return;
  n.progress = n.target;
  finishNote(n, n.grade || "perfect", n.dt, false);
}

function startSlide(n, pid, ang, grade, dt, auto) {
  n.state = "sliding";
  n.ptr = pid;
  n.startAt = gameNow();
  n.progress = 0;
  n.target = (n.steps * Math.PI) / 4;
  n.lastAng = ang;
  n.grade = grade;
  n.dt = dt;
  n.auto = !!auto;
  audio.sfx("slide");
  G.flash[n.lane] = performance.now();
}

function handlePress(pid, x, y, forced) {
  if (!G) return;
  const g = G.geo;
  const now = gameNow();
  const dx = x - g.cx;
  const dy = y - g.cy;
  const rad = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  let pad = -1;
  let inside = false;
  if (forced) {
    if (forced.pad != null) pad = forced.pad;
    if (forced.inside) inside = true;
  } else {
    if (rad >= g.R * 0.84 && rad <= g.R * 1.5) pad = laneFromAngle(ang);
    if (rad < g.R * 0.99) inside = true;
  }
  let best = null;
  for (let i = G.head; i < G.notes.length; i++) {
    const n = G.notes[i];
    if (n.t > now + WIN.good + 0.005) break;
    if (n.state !== "pending") continue;
    const dt = now - n.t;
    const adt = Math.abs(dt);
    if (adt > WIN.good) continue;
    let pri;
    if (n.type === "touch") {
      if (!inside) continue;
      pri = 2;
    } else if (n.type === "slide") {
      if (pad === n.lane) pri = 1;
      else if (!forced && rad >= g.R * 0.42 && rad <= g.R * 1.55) {
        if (Math.abs(angleDiff(ang, laneAngle(n.lane))) > 0.55) continue;
        pri = 1;
      } else continue;
    } else {
      if (pad !== n.lane) continue;
      pri = n.type === "hold" ? 0.5 : 0;
    }
    if (!best || adt < best.adt - 1e-9 || (Math.abs(adt - best.adt) <= 1e-9 && pri < best.pri))
      best = { n, dt, adt, pri };
  }
  if (!best) return;
  const n = best.n;
  const grade = gradeOf(best.dt);
  if (!grade) return;
  let p = pointers.get(pid);
  if (!p) {
    p = { x, y, job: null };
    pointers.set(pid, p);
  }
  if (n.type === "tap" || n.type === "touch") {
    finishNote(n, grade, best.dt, true);
  } else if (n.type === "hold") {
    n.state = "holding";
    n.pendingGrade = grade;
    n.dt = best.dt;
    n.ptr = pid;
    p.job = { type: "hold", note: n };
    audio.sfx("hold");
    G.flash[n.lane] = performance.now();
  } else if (n.type === "slide") {
    const auto = !!(forced && forced.pad != null);
    startSlide(n, pid, auto ? laneAngle(n.lane) : ang, grade, best.dt, auto);
    p.job = { type: "slide", note: n };
  }
}

function releaseJob(p) {
  if (!G || app.screen !== "play" || G.paused || G.done) return;
  const job = p.job;
  p.job = null;
  if (!job) return;
  const n = job.note;
  if (job.type === "hold" && n.state === "holding") {
    const now = gameNow();
    if (now >= n.endT - 0.1) finishNote(n, n.pendingGrade, n.dt, false);
    else finishNote(n, "miss", 0, false);
  } else if (job.type === "slide" && n.state === "sliding") {
    if (n.progress >= n.target * 0.62) completeSlide(n);
    else finishNote(n, "miss", 0, false);
  }
}

function updateGame() {
  if (!G || G.done) return;
  const now = gameNow();
  for (let i = G.head; i < G.notes.length; i++) {
    const n = G.notes[i];
    if (n.t > now + WIN.good + 0.03) break;
    if (n.state === "pending") {
      if (now > n.t + WIN.good + 0.015) finishNote(n, "miss", 0, false);
    } else if (n.state === "holding") {
      if (now >= n.endT) finishNote(n, n.pendingGrade, n.dt, false);
    } else if (n.state === "sliding") {
      if (n.auto) {
        if (now >= n.startAt + n.traceSec * 0.82) completeSlide(n);
      } else if (now > n.t + n.traceSec + 0.55) {
        if (n.progress >= n.target * 0.82) completeSlide(n);
        else finishNote(n, "miss", 0, false);
      }
    }
  }
  while (G.head < G.notes.length && G.notes[G.head].state === "done") G.head++;
  if (now > G.chart.finishAt || (G.head >= G.notes.length && now > G.chart.endTime + 0.45)) finishGame();
}

function finishGame() {
  if (!G || G.done) return;
  G.done = true;
  const acc = liveAch();
  const rank = rankOf(acc);
  const song = G.song;
  const sel = G.sel;
  const S = G.SC;
  const key = keyOf(song, sel.id);
  const prev = app.best[key];
  const first = !prev;
  const isNew = !prev || acc > prev.acc + 1e-9;
  if (isNew) {
    app.best[key] = {
      acc,
      rank,
      combo: S.maxCombo,
      counts: { ...S.counts },
      ts: Date.now(),
    };
    saveBest();
  }
  audio.stop();
  pointers.clear();
  keysDown.clear();
  app.screen = "result";
  pauseBtn.hidden = true;
  pauseEl.hidden = true;

  $("#resSong").textContent = `${song.title} · ${sel.name} Lv.${sel.level}`;
  const rankEl = $("#resRank");
  rankEl.textContent = rank;
  rankEl.style.background = rankBg(rank);
  $("#resAcc").textContent = acc.toFixed(4) + "%";
  const tag = first ? "首次通关" : isNew ? "新纪录！" : `最佳 ${prev.acc.toFixed(4)}%`;
  $("#resNote").textContent = `${tag} · 最大连击 ${S.maxCombo} · ${G.chart.count} 音符`;
  const cells = [
    ["cp", "CRITICAL", POP_COLOR.cp],
    ["perfect", "PERFECT", POP_COLOR.perfect],
    ["great", "GREAT", POP_COLOR.great],
    ["good", "GOOD", POP_COLOR.good],
    ["miss", "MISS", POP_COLOR.miss],
  ];
  $("#resGrid").innerHTML = cells
    .map(([k, label, col]) => `<div class="res-cell"><small style="color:${col}">${label}</small><b>${S.counts[k]}</b></div>`)
    .join("");
  resultEl.hidden = false;
}

// ---------------------------------------------------------------------------
// input
// ---------------------------------------------------------------------------
canvas.addEventListener("pointerdown", (e) => {
  if (app.screen !== "play" || !G || G.paused || G.done) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  e.preventDefault();
  audio.unlock();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, job: null });
  handlePress(e.pointerId, e.clientX, e.clientY, null);
});
window.addEventListener(
  "pointermove",
  (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (app.screen !== "play" || !G || G.paused || G.done) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!p.job || p.job.type !== "slide") return;
    const n = p.job.note;
    if (n.state !== "sliding" || n.auto) return;
    const g = G.geo;
    const dx = e.clientX - g.cx;
    const dy = e.clientY - g.cy;
    if (Math.hypot(dx, dy) < g.R * 0.1) return;
    const ang = Math.atan2(dy, dx);
    const d = angleDiff(ang, n.lastAng);
    n.lastAng = ang;
    const fwd = d * n.dir;
    if (fwd > 0) n.progress = Math.min(n.target, n.progress + fwd);
    if (n.progress >= n.target * 0.93) completeSlide(n);
  },
  { passive: true },
);
function onPointerEnd(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (app.screen === "play" && G && !G.paused && !G.done) releaseJob(p);
}
window.addEventListener("pointerup", onPointerEnd);
window.addEventListener("pointercancel", onPointerEnd);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("keydown", (e) => {
  if (!chartsEl.hidden && e.code === "Escape") {
    closeCharts();
    return;
  }
  if (app.screen !== "play" || !G) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    if (!e.repeat) {
      if (G.paused) resumeGame();
      else if (!G.done) pauseGame();
    }
    return;
  }
  if (G.paused || G.done) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat || keysDown.has("Space")) return;
    keysDown.add("Space");
    const g = G.geo;
    const pid = "space";
    pointers.set(pid, { x: g.cx, y: g.cy, job: null });
    handlePress(pid, g.cx, g.cy, { inside: true });
    return;
  }
  const lane = KEY_LANE[e.code];
  if (lane != null) {
    e.preventDefault();
    const pid = "k" + lane;
    if (e.repeat || keysDown.has(pid)) return;
    keysDown.add(pid);
    const g = G.geo;
    const a = laneAngle(lane);
    const x = g.cx + Math.cos(a) * g.R * 1.12;
    const y = g.cy + Math.sin(a) * g.R * 1.12;
    pointers.set(pid, { x, y, job: null });
    handlePress(pid, x, y, { pad: lane });
  }
});
window.addEventListener("keyup", (e) => {
  let pid = null;
  if (e.code === "Space") pid = "space";
  else if (KEY_LANE[e.code] != null) pid = "k" + KEY_LANE[e.code];
  if (pid == null) return;
  keysDown.delete(pid === "space" ? "Space" : pid);
  const p = pointers.get(pid);
  if (!p) return;
  pointers.delete(pid);
  if (app.screen === "play" && G && !G.paused && !G.done) releaseJob(p);
});

// ---------------------------------------------------------------------------
// canvas sizing & prerendered backdrop
// ---------------------------------------------------------------------------
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  if (app.screen === "play" && G) setupGeometry();
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => setTimeout(resize, 120));

function setupGeometry() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const topPad = Math.max(48, Math.min(72, H * 0.1));
  const botPad = Math.max(24, Math.min(40, H * 0.055));
  const Hc = H - topPad - botPad;
  const R = Math.max(56, Math.min(W * 0.375, Hc * 0.405));
  const cx = W / 2;
  const cy = topPad + Hc / 2;
  G.geo = { W, H, topPad, botPad, R, cx, cy };
  G.backdrop = buildBackdrop(G.geo, G.song.theme);
}

function buildBackdrop(g, th) {
  const oc = document.createElement("canvas");
  oc.width = Math.max(1, Math.round(g.W * dpr));
  oc.height = Math.max(1, Math.round(g.H * dpr));
  const c = oc.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const lg = c.createLinearGradient(0, 0, g.W, g.H);
  lg.addColorStop(0, th.bg1);
  lg.addColorStop(0.58, th.bg2);
  lg.addColorStop(1, th.bg1);
  c.fillStyle = lg;
  c.fillRect(0, 0, g.W, g.H);
  let rg = c.createRadialGradient(g.cx, g.cy, g.R * 0.2, g.cx, g.cy, g.R * 2.4);
  rg.addColorStop(0, hexToRgba(th.accent, 0.26));
  rg.addColorStop(0.55, hexToRgba(th.accent2, 0.1));
  rg.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = rg;
  c.fillRect(0, 0, g.W, g.H);
  rg = c.createRadialGradient(g.W * 0.92, g.H * 0.08, 0, g.W * 0.92, g.H * 0.08, g.W * 0.55);
  rg.addColorStop(0, hexToRgba(th.accent2, 0.2));
  rg.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = rg;
  c.fillRect(0, 0, g.W, g.H);
  rg = c.createRadialGradient(g.W * 0.05, g.H * 0.95, 0, g.W * 0.05, g.H * 0.95, g.W * 0.5);
  rg.addColorStop(0, hexToRgba(th.accent, 0.16));
  rg.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = rg;
  c.fillRect(0, 0, g.W, g.H);
  c.lineWidth = 1.5;
  c.strokeStyle = "rgba(255,255,255,0.12)";
  c.beginPath();
  c.arc(g.cx, g.cy, g.R * 1.365, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.08)";
  c.setLineDash([3, 9]);
  c.beginPath();
  c.arc(g.cx, g.cy, g.R * 1.47, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = "rgba(255,255,255,0.24)";
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    c.beginPath();
    c.arc(g.cx + Math.cos(a) * g.R * 1.425, g.cy + Math.sin(a) * g.R * 1.425, 1.5, 0, Math.PI * 2);
    c.fill();
  }
  rg = c.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.R * 0.66);
  rg.addColorStop(0, "rgba(255,255,255,0.17)");
  rg.addColorStop(0.55, "rgba(255,255,255,0.05)");
  rg.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = rg;
  c.beginPath();
  c.arc(g.cx, g.cy, g.R * 0.66, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(255,255,255,0.1)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(g.cx, g.cy, g.R * 0.62, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = "rgba(255,255,255,0.08)";
  c.font = `900 ${Math.round(g.R * 0.2)}px "Arial Black", system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("ADX", g.cx, g.cy + g.R * 0.47);
  return oc;
}

// ---------------------------------------------------------------------------
// drawing helpers
// ---------------------------------------------------------------------------
function rr(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}
function starPath(c, x, y, outer, inner, points, rot) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = rot - Math.PI / 2 + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
}
function drawGem(c, x, y, a, color, brk, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.globalAlpha = alpha;
  if (brk) {
    rr(c, -a * 1.34, -a * 1.34, a * 2.68, a * 2.68, a * 0.78);
    c.fillStyle = "#fff4bd";
    c.fill();
    rr(c, -a * 1.16, -a * 1.16, a * 2.32, a * 2.32, a * 0.6);
    c.fillStyle = "#ffb52e";
    c.fill();
    rr(c, -a * 0.8, -a * 0.8, a * 1.6, a * 1.6, a * 0.38);
    c.fillStyle = "#ffe98a";
    c.fill();
  } else {
    rr(c, -a * 1.22, -a * 1.22, a * 2.44, a * 2.44, a * 0.64);
    c.fillStyle = "#ffffff";
    c.fill();
    rr(c, -a * 0.95, -a * 0.95, a * 1.9, a * 1.9, a * 0.46);
    c.fillStyle = color;
    c.fill();
    rr(c, -a * 0.42, -a * 0.42, a * 0.84, a * 0.84, a * 0.22);
    c.fillStyle = "rgba(255,255,255,0.86)";
    c.fill();
  }
  c.restore();
  if (brk) {
    c.save();
    c.globalAlpha = alpha;
    starPath(c, x, y, a * 0.84, a * 0.36, 5, 0);
    c.fillStyle = "#ffffff";
    c.fill();
    c.restore();
  }
}
function drawChevron(c, x, y, tangentAngle, size, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(tangentAngle);
  c.strokeStyle = `rgba(255,255,255,${0.88 * alpha})`;
  c.lineWidth = Math.max(2, size * 0.36);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-size, -size * 0.3);
  c.lineTo(0, size * 0.5);
  c.lineTo(size, -size * 0.3);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------------------
// main draw
// ---------------------------------------------------------------------------
function draw(nowMs) {
  if (!G || !G.geo) return;
  const c = c2d;
  const g = G.geo;
  const th = G.song.theme;
  const now = gameNow();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, g.W, g.H);
  c.drawImage(G.backdrop, 0, 0, g.W, g.H);
  const R = g.R;
  const cx = g.cx;
  const cy = g.cy;

  // drifting bokeh
  c.save();
  for (let i = 0; i < 12; i++) {
    const speed = (i % 3) + 1;
    const dirn = i % 2 ? 1 : -1;
    let bx = (i * 173 + dirn * now * 13 * speed) % (g.W + 160);
    if (bx < -80) bx += g.W + 160;
    if (bx > g.W + 80) bx -= g.W + 160;
    const by = ((i * 97) % (g.H + 40)) - 20 + Math.sin(now * 0.6 + i) * 10;
    c.beginPath();
    c.arc(bx, by, 7 + (i % 5) * 6, 0, Math.PI * 2);
    c.fillStyle = hexToRgba(i % 2 ? th.accent2 : th.accent, 0.06);
    c.fill();
  }
  c.restore();

  // pads
  const padMid = R * 1.125;
  const padThick = R * 0.258;
  const padSpan = Math.PI / 8 - 0.06;
  c.lineCap = "round";
  for (let k = 0; k < 8; k++) {
    const a = laneAngle(k);
    c.strokeStyle = hexToRgba(LANE_COLORS[k], 0.34);
    c.lineWidth = padThick;
    c.beginPath();
    c.arc(cx, cy, padMid, a - padSpan, a + padSpan);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.1)";
    c.lineWidth = padThick * 0.46;
    c.beginPath();
    c.arc(cx, cy, padMid, a - padSpan * 0.86, a + padSpan * 0.86);
    c.stroke();
    c.strokeStyle = hexToRgba(LANE_COLORS[k], 0.85);
    c.lineWidth = Math.max(1.5, R * 0.018);
    c.beginPath();
    c.arc(cx, cy, padMid + padThick * 0.5 - R * 0.012, a - padSpan * 0.92, a + padSpan * 0.92);
    c.stroke();
    const el = nowMs - G.flash[k];
    if (el >= 0 && el < 240) {
      const f = 1 - el / 240;
      c.strokeStyle = `rgba(255,255,255,${0.78 * f})`;
      c.lineWidth = padThick * (1 + 0.07 * f);
      c.beginPath();
      c.arc(cx, cy, padMid, a - padSpan, a + padSpan);
      c.stroke();
      c.strokeStyle = hexToRgba(LANE_COLORS[k], 0.9 * f);
      c.lineWidth = padThick * 0.55;
      c.beginPath();
      c.arc(cx, cy, padMid, a - padSpan * 0.95, a + padSpan * 0.95);
      c.stroke();
    }
  }
  c.lineCap = "butt";

  // judgment ring
  c.strokeStyle = "rgba(255,255,255,0.13)";
  c.lineWidth = R * 0.075;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.9)";
  c.lineWidth = Math.max(2, R * 0.03);
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.stroke();

  // notes
  for (let i = G.head; i < G.notes.length; i++) {
    const n = G.notes[i];
    if (n.t - now > APPROACH + 0.06) break;
    if (n.state === "done") continue;
    const f = 1 - (n.t - now) / APPROACH;
    const ang = laneAngle(n.lane);
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);

    if (n.type === "touch") {
      if (f < -0.14) continue;
      const appear = clamp((f + 0.14) / 0.22, 0, 1);
      const sc = 0.6 + 0.4 * easeOut(appear);
      const laneKey = laneFromAngle(n.angle);
      const col = LANE_COLORS[laneKey];
      const tx = cx + Math.cos(n.angle) * n.r * R;
      const ty = cy + Math.sin(n.angle) * n.r * R;
      const nr = R * 0.075 * sc;
      c.save();
      c.globalAlpha = appear;
      const pulse = 1 + 0.26 * (0.5 + 0.5 * Math.sin(nowMs / 150));
      c.beginPath();
      c.arc(tx, ty, nr * 1.55 * pulse, 0, Math.PI * 2);
      c.strokeStyle = hexToRgba(col, 0.55);
      c.lineWidth = Math.max(1.6, R * 0.016);
      c.stroke();
      c.beginPath();
      c.arc(tx, ty, nr, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.96)";
      c.fill();
      c.beginPath();
      c.arc(tx, ty, nr * 0.74, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
      c.beginPath();
      c.arc(tx, ty, nr * 0.3, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.96)";
      c.fill();
      c.restore();
    } else if (n.type === "slide") {
      if (f < -0.15) continue;
      const startA = ang;
      const sweep = (n.steps * Math.PI) / 4;
      let progress = 0;
      if (n.state === "sliding") progress = n.auto ? clamp((now - n.startAt) / (n.traceSec * 0.82), 0, 1) * sweep : n.progress;
      const sliding = n.state === "sliding";
      const traceAlpha = sliding ? 1 : clamp((f + 0.15) / 0.3, 0, 1) * (0.68 + 0.24 * Math.sin(nowMs / 140));
      if (traceAlpha > 0.02) {
        const anti = n.dir < 0;
        c.lineCap = "round";
        c.strokeStyle = `rgba(255,214,102,${0.2 * traceAlpha})`;
        c.lineWidth = R * 0.15;
        c.beginPath();
        c.arc(cx, cy, R, startA, startA + n.dir * sweep, anti);
        c.stroke();
        c.strokeStyle = `rgba(255,226,134,${0.66 * traceAlpha})`;
        c.lineWidth = R * 0.056;
        c.beginPath();
        c.arc(cx, cy, R, startA, startA + n.dir * sweep, anti);
        c.stroke();
        if (sliding && progress > 0.01) {
          c.strokeStyle = "rgba(255,255,255,0.94)";
          c.lineWidth = R * 0.07;
          c.beginPath();
          c.arc(cx, cy, R, startA, startA + n.dir * Math.min(sweep, progress), anti);
          c.stroke();
        }
        const count = Math.max(1, n.steps - 1);
        if (sliding) {
          const ca = startA + n.dir * clamp(progress, 0.05, sweep - 0.05);
          drawChevron(c, cx + Math.cos(ca) * R, cy + Math.sin(ca) * R, ca + (n.dir > 0 ? 0 : Math.PI), R * 0.05, traceAlpha);
        } else {
          for (let k = 0; k < count; k++) {
            const p = (nowMs / 900 + k / count) % 1;
            const ca = startA + n.dir * sweep * p;
            drawChevron(c, cx + Math.cos(ca) * R, cy + Math.sin(ca) * R, ca + (n.dir > 0 ? 0 : Math.PI), R * 0.05, traceAlpha * (0.4 + 0.6 * Math.sin(p * Math.PI)));
          }
        }
        c.lineCap = "butt";
      }
      // star
      let r = R * clamp(f, 0, 1);
      let sx = cx + cs * r;
      let sy = cy + sn * r;
      let sc = 1;
      if (sliding) {
        const a2 = startA + n.dir * Math.min(progress, sweep);
        sx = cx + Math.cos(a2) * R;
        sy = cy + Math.sin(a2) * R;
        sc = 0.82;
      }
      const rot = (nowMs / 1000) * 0.8;
      c.beginPath();
      c.arc(sx, sy, R * 0.15 * sc, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,222,120,0.22)";
      c.fill();
      starPath(c, sx, sy, R * 0.108 * sc, R * 0.05 * sc, 5, rot);
      c.fillStyle = "#fff2b0";
      c.fill();
      c.lineWidth = Math.max(1.5, R * 0.015);
      c.strokeStyle = "#ffb52e";
      c.stroke();
      starPath(c, sx, sy, R * 0.052 * sc, R * 0.022 * sc, 5, rot);
      c.fillStyle = "#ffffff";
      c.fill();
    } else if (n.type === "hold") {
      const ft = 1 - (n.endT - now) / APPROACH;
      if (ft < -0.06) continue;
      const fh = clamp(f, -0.1, 1.03);
      const rh = n.state === "holding" ? R : R * clamp(fh, 0, 1);
      const rt = R * clamp(ft, 0, 1);
      const hx1 = cx + cs * rh;
      const hy1 = cy + sn * rh;
      const hx2 = cx + cs * rt;
      const hy2 = cy + sn * rt;
      if (rt > rh + 0.5) {
        c.lineCap = "round";
        c.strokeStyle = "rgba(255,255,255,0.92)";
        c.lineWidth = R * 0.112;
        c.beginPath();
        c.moveTo(hx1, hy1);
        c.lineTo(hx2, hy2);
        c.stroke();
        c.strokeStyle = LANE_COLORS[n.lane];
        c.lineWidth = R * 0.076;
        c.beginPath();
        c.moveTo(hx1, hy1);
        c.lineTo(hx2, hy2);
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.55)";
        c.lineWidth = Math.max(1.4, R * 0.018);
        c.beginPath();
        c.moveTo(hx1, hy1);
        c.lineTo(hx2, hy2);
        c.stroke();
      }
      if (ft >= -0.02 && ft <= 1.05) {
        c.beginPath();
        c.arc(hx2, hy2, R * 0.056, 0, Math.PI * 2);
        c.fillStyle = "rgba(255,255,255,0.94)";
        c.fill();
        c.beginPath();
        c.arc(hx2, hy2, R * 0.035, 0, Math.PI * 2);
        c.fillStyle = LANE_COLORS[n.lane];
        c.fill();
      }
      if (n.state === "pending" && f > -0.05) {
        drawGem(c, cx + cs * rh, cy + sn * rh, R * 0.069, LANE_COLORS[n.lane], false, 1);
      } else if (n.state === "holding") {
        const pulse = 0.86 + 0.14 * Math.sin(nowMs / 70);
        c.beginPath();
        c.arc(cx + cs * R, cy + sn * R, R * 0.085 * pulse, 0, Math.PI * 2);
        c.fillStyle = "rgba(255,255,255,0.88)";
        c.fill();
        c.beginPath();
        c.arc(cx + cs * R, cy + sn * R, R * 0.058 * pulse, 0, Math.PI * 2);
        c.fillStyle = LANE_COLORS[n.lane];
        c.fill();
      }
      c.lineCap = "butt";
    } else {
      if (f < -0.05) continue;
      const r = R * clamp(f, 0, 1);
      drawGem(c, cx + cs * r, cy + sn * r, R * 0.069, LANE_COLORS[n.lane], n.brk, 1);
    }
  }

  // hit effects
  if (G.effects.length) {
    G.effects = G.effects.filter((ef) => nowMs - ef.t0 < 440);
    for (const ef of G.effects) {
      const el = clamp((nowMs - ef.t0) / 440, 0, 1);
      const alpha = 1 - el;
      let ex;
      let ey;
      if (ef.kind === "touch") {
        ex = cx + Math.cos(ef.angle) * ef.r * R;
        ey = cy + Math.sin(ef.angle) * ef.r * R;
      } else {
        const a = laneAngle(ef.lane);
        ex = cx + Math.cos(a) * R;
        ey = cy + Math.sin(a) * R;
      }
      if (ef.result !== "miss") {
        const col = ef.kind === "touch" ? "#ffe27a" : LANE_COLORS[ef.lane];
        c.beginPath();
        c.arc(ex, ey, R * (0.09 + 0.22 * easeOut(el)), 0, Math.PI * 2);
        c.strokeStyle = hexToRgba(ef.kind === "break" ? "#ffe066" : col, alpha * 0.9);
        c.lineWidth = Math.max(2, R * 0.026 * (1 - el * 0.5));
        c.stroke();
        const nS = ef.kind === "break" ? 10 : 6;
        c.lineCap = "round";
        for (let j = 0; j < nS; j++) {
          const a = (j * Math.PI * 2) / nS + (ef.lane || 0) * 0.4;
          const d1 = R * (0.1 + 0.2 * easeOut(el));
          const d0 = d1 * 0.72;
          c.beginPath();
          c.moveTo(ex + Math.cos(a) * d0, ey + Math.sin(a) * d0);
          c.lineTo(ex + Math.cos(a) * d1, ey + Math.sin(a) * d1);
          c.strokeStyle = hexToRgba(j % 2 ? "#ffffff" : ef.kind === "break" ? "#ffe066" : col, alpha);
          c.lineWidth = Math.max(2, R * 0.022);
          c.stroke();
        }
        c.lineCap = "butt";
        if (ef.kind === "break") {
          starPath(c, ex, ey, R * 0.2 * (1 + el * 0.6), R * 0.085 * (1 + el * 0.6), 5, el * 1.2);
          c.strokeStyle = `rgba(255,238,160,${alpha})`;
          c.lineWidth = 2.5;
          c.stroke();
        }
      } else {
        const s2 = R * 0.045 * (1 + el * 0.4);
        c.strokeStyle = `rgba(200,193,214,${alpha * 0.8})`;
        c.lineWidth = Math.max(2, R * 0.02);
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(ex - s2, ey - s2);
        c.lineTo(ex + s2, ey + s2);
        c.moveTo(ex + s2, ey - s2);
        c.lineTo(ex - s2, ey + s2);
        c.stroke();
        c.lineCap = "butt";
      }
    }
  }

  // combo (center)
  const S = G.SC;
  if (S.combo >= 2) {
    const pop = clamp(1 - (nowMs - S.lastComboAt) / 150, 0, 1);
    const sc = 1 + 0.14 * pop;
    c.save();
    c.translate(cx, cy + R * 0.15);
    c.scale(sc, sc);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `900 ${Math.round(R * 0.2)}px "Arial Black", "PingFang SC", system-ui, sans-serif`;
    c.lineWidth = R * 0.035;
    c.strokeStyle = "rgba(20,10,45,0.55)";
    c.strokeText(String(S.combo), 0, 0);
    c.fillStyle = "rgba(255,255,255,0.95)";
    c.fillText(String(S.combo), 0, 0);
    c.font = `800 ${Math.round(R * 0.055)}px system-ui, sans-serif`;
    c.lineWidth = R * 0.02;
    c.strokeText("COMBO", 0, R * 0.15);
    c.fillStyle = "rgba(255,255,255,0.72)";
    c.fillText("COMBO", 0, R * 0.15);
    c.restore();
  }

  // judgment popup
  const p = G.popup;
  if (p) {
    const el = nowMs - p.t0;
    if (el < 700) {
      const inA = clamp(el / 80, 0, 1);
      const outA = el > 460 ? 1 - (el - 460) / 240 : 1;
      const alpha = Math.max(0, Math.min(inA, outA));
      const sc = 0.86 + 0.14 * easeOut(clamp(el / 140, 0, 1));
      const col = POP_COLOR[p.result];
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx, cy - R * 0.05);
      c.scale(sc, sc);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      let mainY = R * 0.015;
      if (p.result === "cp") {
        c.font = `900 ${Math.round(R * 0.06)}px "Arial Black", system-ui, sans-serif`;
        c.lineWidth = R * 0.028;
        c.strokeStyle = "rgba(20,10,45,0.62)";
        c.strokeText("CRITICAL", 0, -R * 0.085);
        c.fillStyle = col;
        c.fillText("CRITICAL", 0, -R * 0.085);
      } else if (p.brk && p.result !== "miss") {
        c.font = `900 ${Math.round(R * 0.06)}px "Arial Black", system-ui, sans-serif`;
        c.lineWidth = R * 0.028;
        c.strokeStyle = "rgba(20,10,45,0.62)";
        c.strokeText("BREAK", 0, -R * 0.085);
        c.fillStyle = "#ffe27a";
        c.fillText("BREAK", 0, -R * 0.085);
      }
      const mainSize = p.result === "cp" ? 0.118 : 0.108;
      c.font = `900 ${Math.round(R * mainSize)}px "Arial Black", "PingFang SC", system-ui, sans-serif`;
      c.lineWidth = R * 0.036;
      c.strokeStyle = "rgba(20,10,45,0.62)";
      c.strokeText(LABEL[p.result], 0, mainY);
      c.fillStyle = col;
      c.fillText(LABEL[p.result], 0, mainY);
      if (p.side) {
        c.font = `800 ${Math.round(R * 0.048)}px system-ui, sans-serif`;
        c.lineWidth = R * 0.022;
        c.strokeText(p.side, 0, R * 0.16);
        c.fillStyle = p.side === "FAST" ? "#9be7ff" : "#ffc08a";
        c.fillText(p.side, 0, R * 0.16);
      }
      c.restore();
    }
  }

  // HUD: song title + difficulty chip
  c.save();
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.font = `800 ${Math.round(clamp(R * 0.094, 11, 15))}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  c.fillStyle = "rgba(255,255,255,0.94)";
  const titleY = g.topPad * 0.44;
  c.fillText(G.song.title, 12, titleY, Math.max(60, g.W * 0.34));
  const chip = `${G.sel.name} · Lv.${G.sel.level}`;
  c.font = `800 ${Math.round(clamp(R * 0.072, 9.5, 12))}px "PingFang SC", system-ui, sans-serif`;
  const cw = Math.min(g.W * 0.42, c.measureText(chip).width + 18);
  rr(c, 12, titleY + 7, cw, 21, 10.5);
  c.fillStyle = hexToRgba(th.accent, 0.34);
  c.fill();
  c.fillStyle = "rgba(255,255,255,0.95)";
  c.textBaseline = "middle";
  c.fillText(chip, 21, titleY + 18, cw - 16);
  c.restore();

  // HUD: achievement
  const acc = liveAch();
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  const accStr = acc.toFixed(4) + "%";
  const accY = g.topPad * 0.44;
  c.font = `900 ${Math.round(clamp(g.W * 0.06, 19, 27))}px "Arial Black", "PingFang SC", system-ui, sans-serif`;
  c.lineJoin = "round";
  c.lineWidth = 5;
  c.strokeStyle = "rgba(14,8,34,0.45)";
  c.strokeText(accStr, cx, accY);
  c.fillStyle = "#ffffff";
  c.fillText(accStr, cx, accY);
  c.font = `700 ${Math.round(clamp(g.W * 0.023, 9, 11))}px system-ui, sans-serif`;
  c.fillStyle = "rgba(255,255,255,0.58)";
  c.fillText("达成率 ACHIEVEMENT", cx, accY + 19);
  c.restore();

  // progress bar
  const bw = Math.min(g.W * 0.7, 520);
  const bx = cx - bw / 2;
  const by = g.H - g.botPad * 0.52;
  const prog = clamp((now - 0) / G.chart.endTime, 0, 1);
  c.fillStyle = "rgba(255,255,255,0.18)";
  rr(c, bx, by - 2, bw, 4, 2);
  c.fill();
  if (prog > 0.004) {
    const grd = c.createLinearGradient(bx, 0, bx + bw, 0);
    grd.addColorStop(0, th.accent);
    grd.addColorStop(1, th.accent2);
    c.fillStyle = grd;
    rr(c, bx, by - 2, Math.max(4, bw * prog), 4, 2);
    c.fill();
  }
  c.beginPath();
  c.arc(bx + bw * prog, by, 4.5, 0, Math.PI * 2);
  c.fillStyle = "#ffffff";
  c.fill();
}

// ---------------------------------------------------------------------------
// main loop
// ---------------------------------------------------------------------------
function frame(nowMs) {
  requestAnimationFrame(frame);
  if (!G || !G.geo) return;
  if (app.screen === "play") {
    if (!G.paused && !G.done) {
      updateGame();
      if (app.screen !== "play") return;
    }
    draw(nowMs);
  }
}

// ---------------------------------------------------------------------------
// boot
// ---------------------------------------------------------------------------
window.__adx = { app, get game() { return G; }, audio };
loadState();
renderHome();
resize();
requestAnimationFrame(frame);
