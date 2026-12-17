// ADX · original web maimai-style rhythm game.
// Music is synthesized in the browser (see audio.js) and every chart is
// generated here from deterministic patterns, so the whole game ships without
// any audio files, third-party charts or copyrighted assets.

export const LANE_COLORS = [
  "#ff7eb6",
  "#ffb45e",
  "#ffe066",
  "#8ce99a",
  "#5fe3d0",
  "#74c0fc",
  "#a58bff",
  "#ff9ad5",
];

export const DIFFS = [
  { id: "easy", name: "初级", short: "EASY" },
  { id: "normal", name: "中级", short: "NORMAL" },
  { id: "hard", name: "高级", short: "HARD" },
];

export const laneAngle = (k) => -Math.PI / 2 + (k * Math.PI) / 4;

const PENT_MIN = [0, 3, 5, 7, 10];
const STEP_BEATS = 0.62; // one 45° slide step, measured in beats
const WEIGHT = { tap: 500, hold: 1000, slide: 1500, touch: 500, break: 2500 };

// ---------------------------------------------------------------------------
// Song definitions
// ---------------------------------------------------------------------------

const DEFS = [
  {
    id: "neon",
    title: "霓虹脉冲",
    en: "NEON PULSE",
    bpm: 150,
    seed: 11,
    style: "dance",
    leadWave: "sawtooth",
    levels: [3, 6, 9],
    genre: "电子舞曲",
    root: 57, // A
    chords: [
      { r: 57, q: "m" },
      { r: 53, q: "M" },
      { r: 60, q: "M" },
      { r: 55, q: "M" },
    ],
    sections: [
      { kind: "intro", bars: 4 },
      { kind: "verse", bars: 8 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "bridge", bars: 6 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "outro", bars: 2 },
    ],
    theme: {
      bg1: "#1d0f45",
      bg2: "#5a1c7c",
      accent: "#ff6fb5",
      accent2: "#5fe3ff",
      ink: "#fff8fc",
    },
  },
  {
    id: "stardust",
    title: "星屑回廊",
    en: "STARDUST CORRIDOR",
    bpm: 132,
    seed: 23,
    style: "dream",
    leadWave: "triangle",
    levels: [3, 6, 8],
    genre: "梦幻合成器",
    root: 59, // B
    chords: [
      { r: 59, q: "m" },
      { r: 55, q: "M" },
      { r: 62, q: "M" },
      { r: 57, q: "M" },
    ],
    sections: [
      { kind: "intro", bars: 4 },
      { kind: "verse", bars: 8 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "bridge", bars: 4 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "outro", bars: 2 },
    ],
    theme: {
      bg1: "#141342",
      bg2: "#3d2a8c",
      accent: "#ffd76a",
      accent2: "#a58bff",
      ink: "#fffaf0",
    },
  },
  {
    id: "firework",
    title: "花火快线",
    en: "FIREWORK LINE",
    bpm: 172,
    seed: 37,
    style: "chip",
    leadWave: "square",
    levels: [4, 7, 10],
    genre: "芯片电子",
    root: 52, // E
    chords: [
      { r: 52, q: "m" },
      { r: 48, q: "M" },
      { r: 50, q: "M" },
      { r: 47, q: "m" },
    ],
    sections: [
      { kind: "intro", bars: 4 },
      { kind: "verse", bars: 8 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "bridge", bars: 4 },
      { kind: "build", bars: 2 },
      { kind: "chorus", bars: 8 },
      { kind: "outro", bars: 2 },
    ],
    theme: {
      bg1: "#1a1238",
      bg2: "#5c1d4f",
      accent: "#ff9f43",
      accent2: "#5ff0c8",
      ink: "#fff8ef",
    },
  },
];

export const SONGS = DEFS.map((d) => ({
  id: d.id,
  title: d.title,
  en: d.en,
  bpm: d.bpm,
  genre: d.genre,
  levels: d.levels,
  theme: d.theme,
  def: d,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function chordTones(ch) {
  const third = ch.q === "m" ? 3 : 4;
  return [ch.r, ch.r + third, ch.r + 7, ch.r + 12];
}
function bassRoot(ch) {
  let n = ch.r - 12;
  if (n < 34) n += 12;
  return n;
}

// ---------------------------------------------------------------------------
// Composition (audio events, times in seconds on the song clock)
// ---------------------------------------------------------------------------

const audioCache = new Map();

export function getAudioFor(song) {
  if (audioCache.has(song.id)) return audioCache.get(song.id);
  const data = compose(song.def);
  audioCache.set(song.id, data);
  return data;
}

const MOTIF_RHYTHMS = [
  [0, 0.5, 1, 2, 2.5, 3],
  [0, 0.5, 1, 1.5, 2, 3, 3.5],
  [0, 1, 1.5, 2, 3, 3.5],
  [0, 0.5, 1, 2, 3, 3.5],
  [0, 0.5, 1.5, 2, 2.5, 3],
  [0, 1, 2, 2.5, 3],
  [0, 0.5, 1, 1.5, 2, 2.5, 3],
];

function makeMotif(rng) {
  const notes = [];
  let deg = 5;
  for (let bar = 0; bar < 2; bar++) {
    const rhythm = pick(rng, MOTIF_RHYTHMS);
    for (const off of rhythm) {
      const r = rng();
      const move = r < 0.16 ? 0 : r < 0.42 ? -1 : r < 0.68 ? 1 : r < 0.84 ? -2 : 2;
      deg = clamp(deg + move, 2, 8);
      notes.push({ bar, off, deg });
    }
  }
  return notes;
}

function compose(def) {
  const beatSec = 60 / def.bpm;
  const leadIn = 4 * beatSec + 0.25;
  const at = (b) => leadIn + b * beatSec;
  const ev = [];
  const add = (b, k, extra) => ev.push({ t: at(b), k, ...extra });
  const rng = rngFrom(def.seed * 7919 + 13);
  const motifA = makeMotif(rng);
  const motifB = makeMotif(rng);
  const leadRoot = def.root + 12;
  const style = def.style;
  const totalBars = def.sections.reduce((n, s) => n + s.bars, 0);

  // count-in
  for (let i = -4; i < 0; i++) add(i, "tick", { g: i === -1 ? 1 : 0.65 });

  const addMotif = (phraseStart, motif, gain, transpose = 0) => {
    for (const nt of motif) {
      const b = phraseStart + nt.bar * 4 + nt.off;
      const deg = clamp(nt.deg + transpose, 0, 9);
      const midi = leadRoot + PENT_MIN[deg % 5] + 12 * Math.floor(deg / 5);
      add(b, "lead", {
        n: midi,
        dur: beatSec * 0.46,
        g: gain,
        w: def.leadWave,
        echo: true,
      });
    }
  };

  let gBar = 0;
  for (const sec of def.sections) {
    const kind = sec.kind;
    const secStartBeat = gBar * 4;
    if (kind === "build") {
      ev.push({
        t: at(secStartBeat),
        k: "riser",
        dur: sec.bars * 4 * beatSec * 0.97,
        g: 0.8,
      });
    }
    for (let i = 0; i < sec.bars; i++, gBar++) {
      const b0 = gBar * 4;
      const ch = def.chords[gBar % def.chords.length];
      const tones = chordTones(ch);
      const bn = bassRoot(ch);
      const phraseIdx = Math.floor(i / 2);
      const phraseStart = i % 2 === 0;

      // ---------------- drums / bass / chords per style ----------------
      if (style === "dance") {
        let kicks;
        if (kind === "intro") kicks = i >= 2 ? [0, 2] : [];
        else if (kind === "outro") kicks = i === 0 ? [0, 2] : [];
        else if (kind === "build") kicks = i === 0 ? [0, 1, 2, 3] : [0, 1, 2, 3, 3.5];
        else if (kind === "chorus")
          kicks = i % 4 === 3 ? [0, 1, 2, 3, 3.5] : [0, 1, 2, 3];
        else kicks = [0, 1, 2, 3];
        for (const x of kicks) add(b0 + x, "kick", { g: kind === "intro" ? 0.72 : 1 });

        if (kind === "build" && i === 1) {
          for (let j = 0; j < 8; j++)
            add(b0 + 2 + j * 0.25, "snare", { g: 0.4 + j * 0.055 });
          add(b0 + 1, "clap", { g: 0.7 });
        } else if (kind === "intro") {
          if (i === 3) for (const x of [1, 3]) add(b0 + x, "clap", { g: 0.5 });
        } else if (kind === "outro") {
          if (i === 0) add(b0 + 1, "clap", { g: 0.6 });
        } else {
          for (const x of [1, 3]) add(b0 + x, "clap", { g: 0.85 });
        }

        if (kind === "intro") {
          if (i >= 1)
            for (let j = 0; j < 8; j++) add(b0 + j * 0.5, "hat", { g: 0.5 });
        } else if (kind === "chorus" || (kind === "build" && i === 1)) {
          const opens = [0.5, 1.5, 2.5, 3.5];
          for (let j = 0; j < 16; j++) {
            const x = j * 0.25;
            if (opens.includes(x)) continue;
            add(b0 + x, "hat", { g: 0.42 + (j % 4 === 0 ? 0.2 : 0) });
          }
          for (const x of opens) add(b0 + x, "haopen", { g: 0.82 });
        } else if (kind === "outro") {
          for (let j = 0; j < 8; j++) add(b0 + j * 0.5, "hat", { g: 0.5 });
        } else {
          for (let j = 0; j < 8; j++) {
            const x = j * 0.5;
            if (x % 1 === 0.5) add(b0 + x, "haopen", { g: 0.66 });
            else add(b0 + x, "hat", { g: 0.68 });
          }
        }

        if (kind === "intro") {
          if (i >= 2) add(b0, "bass", { n: bn, dur: beatSec * 1.85, g: 0.8, w: "sawtooth" });
        } else if (kind === "outro") {
          if (i === 1) {
            add(b0, "pad", { notes: tones, dur: beatSec * 3.9, g: 1, w: "sawtooth", cut: 1000 });
            add(b0, "bass", { n: bn, dur: beatSec * 3.6, g: 0.85, w: "sawtooth" });
          } else add(b0, "bass", { n: bn, dur: beatSec * 1.8, g: 0.85, w: "sawtooth" });
        } else {
          let pat = [0, 0, 12, 0, 0, 12, 7, 12];
          if (kind === "bridge") pat = [0, 0, 0, 0, 7, 7, 12, 12];
          for (let j = 0; j < 8; j++)
            add(b0 + j * 0.5, "bass", {
              n: bn + pat[j],
              dur: beatSec * 0.42,
              g: 0.9,
              w: "sawtooth",
            });
        }
        if (kind === "verse" || kind === "bridge" || kind === "chorus")
          add(b0, "pad", {
            notes: tones,
            dur: beatSec * 3.85,
            g: kind === "chorus" ? 1 : 0.8,
            w: "sawtooth",
            cut: 1150,
          });
        if (kind === "chorus" || kind === "verse")
          for (let j = 0; j < 16; j++) {
            const seq = [0, 2, 1, 3, 2, 1, 3, 2];
            const m = tones[seq[j % 8] % 4];
            const note = j % 3 === 2 ? m + 12 : m + 12;
            add(b0 + j * 0.25, "arp", { n: note, g: kind === "chorus" ? 0.55 : 0.34, w: "triangle", echo: true });
          }
      } else if (style === "dream") {
        // pad on every bar
        add(b0, "pad", {
          notes: tones,
          dur: beatSec * 3.95,
          g: kind === "intro" ? 0.8 : 1,
          w: "sawtooth",
          cut: 980,
        });
        // kick
        let kicks;
        if (kind === "intro") kicks = i >= 2 ? [0, 2] : [];
        else if (kind === "outro") kicks = i === 0 ? [0] : [];
        else if (kind === "build") kicks = [0, 1, 2, 3];
        else if (kind === "chorus") kicks = [0, 1.5, 2, 3.5];
        else kicks = [0, 2];
        for (const x of kicks) add(b0 + x, "kick", { g: kind === "intro" ? 0.66 : 0.92 });

        if (kind === "build" && i === 1) {
          for (let j = 0; j < 8; j++)
            add(b0 + 2 + j * 0.25, "snare", { g: 0.32 + j * 0.05 });
          add(b0 + 1, "clap", { g: 0.55 });
        } else if (kind === "verse" || kind === "bridge") {
          for (const x of [1, 3]) add(b0 + x, "clap", { g: 0.5 });
        } else if (kind === "chorus") {
          for (const x of [1, 3]) add(b0 + x, "clap", { g: 0.68 });
        }
        // hats
        if (kind === "intro") {
          if (i >= 1)
            for (let j = 0; j < 8; j++) add(b0 + j * 0.5, "hat", { g: 0.4 });
        } else if (kind === "outro") {
          if (i === 0) for (let j = 0; j < 4; j++) add(b0 + j, "hat", { g: 0.38 });
        } else if (kind === "chorus") {
          const opens = [0.5, 1.5, 2.5, 3.5];
          for (let j = 0; j < 16; j++) {
            const x = j * 0.25;
            if (opens.includes(x)) continue;
            add(b0 + x, "hat", { g: 0.34 + (j % 4 === 0 ? 0.14 : 0) });
          }
          for (const x of opens) add(b0 + x, "haopen", { g: 0.6 });
        } else {
          for (let j = 0; j < 8; j++) {
            const x = j * 0.5;
            if (x % 1 === 0.5) add(b0 + x, "haopen", { g: 0.5 });
            else add(b0 + x, "hat", { g: 0.52 });
          }
        }
        // arp (16ths)
        if (kind !== "outro" && (kind !== "intro" || i >= 1)) {
          const arpSeq = [0, 1, 2, 3, 2, 1, 2, 3];
          const gArp =
            kind === "chorus" ? 0.62 : kind === "build" ? 0.5 : kind === "intro" ? 0.36 : 0.44;
          for (let j = 0; j < 16; j++) {
            const m = tones[arpSeq[j % arpSeq.length]] + 12;
            add(b0 + j * 0.25, "arp", {
              n: j % 8 === 0 ? m + 12 : m,
              g: gArp,
              w: j % 4 === 0 ? "triangle" : "sine",
              echo: true,
            });
          }
        }
        // bass
        if (kind === "intro") {
          if (i >= 2) add(b0, "bass", { n: bn, dur: beatSec * 3.6, g: 0.75, w: "triangle" });
        } else if (kind === "outro") {
          add(b0, "bass", { n: bn, dur: beatSec * 3.7, g: 0.8, w: "triangle" });
        } else if (kind === "chorus") {
          for (const x of [0, 1.5, 2, 3.5])
            add(b0 + x, "bass", { n: bn, dur: beatSec * 0.95, g: 0.82, w: "triangle" });
        } else if (kind === "build") {
          for (const x of [0, 1, 2, 3])
            add(b0 + x, "bass", { n: bn, dur: beatSec * 0.8, g: 0.78, w: "triangle" });
        } else {
          for (const x of [0, 2])
            add(b0 + x, "bass", { n: bn, dur: beatSec * 1.85, g: 0.8, w: "triangle" });
        }
      } else {
        // chip
        let kicks;
        if (kind === "intro") kicks = i >= 2 ? [0, 2] : [];
        else if (kind === "outro") kicks = i === 0 ? [0] : [];
        else if (kind === "build") kicks = [0, 1, 2, 3];
        else if (kind === "chorus") kicks = [0, 1, 2, 2.5, 3, 3.5];
        else kicks = [0, 1.5, 2.5];
        for (const x of kicks) add(b0 + x, "kick", { g: kind === "intro" ? 0.7 : 0.95 });

        if (kind === "build" && i === 1) {
          for (let j = 0; j < 8; j++)
            add(b0 + 2 + j * 0.25, "snare", { g: 0.36 + j * 0.055 });
          add(b0 + 1, "clap", { g: 0.62 });
        } else if (kind === "verse" || kind === "bridge" || kind === "chorus") {
          for (const x of [1, 3]) add(b0 + x, "snare", { g: kind === "chorus" ? 0.9 : 0.78 });
        } else if (kind === "outro" && i === 0) add(b0 + 1, "snare", { g: 0.7 });

        if (kind === "intro") {
          if (i >= 1)
            for (let j = 0; j < 8; j++) add(b0 + j * 0.5, "hat", { g: 0.45 });
        } else if (kind === "chorus" || (kind === "build" && i === 1)) {
          const opens = [0.5, 1.5, 2.5, 3.5];
          for (let j = 0; j < 16; j++) {
            const x = j * 0.25;
            if (opens.includes(x)) continue;
            add(b0 + x, "hat", { g: 0.4 + (j % 4 === 0 ? 0.18 : 0) });
          }
          for (const x of opens) add(b0 + x, "haopen", { g: 0.78 });
        } else if (kind === "outro") {
          if (i === 0) for (let j = 0; j < 8; j++) add(b0 + j * 0.5, "hat", { g: 0.45 });
        } else {
          for (let j = 0; j < 8; j++) {
            const x = j * 0.5;
            if (x % 1 === 0.5) add(b0 + x, "haopen", { g: 0.6 });
            else add(b0 + x, "hat", { g: 0.6 });
          }
        }
        // bass
        if (kind === "intro") {
          if (i >= 2)
            for (const x of [0, 2]) add(b0 + x, "bass", { n: bn, dur: beatSec * 1.5, g: 0.8, w: "square" });
        } else if (kind === "outro") {
          add(b0, "bass", { n: bn, dur: beatSec * (i === 1 ? 3.6 : 3.4), g: 0.78, w: "square" });
        } else {
          const pat = [0, 0, 12, 0, 0, 12, 0, 7];
          for (let j = 0; j < 8; j++)
            add(b0 + j * 0.5, "bass", {
              n: bn + pat[j],
              dur: beatSec * 0.4,
              g: 0.82,
              w: "square",
            });
        }
        // chords / arps
        if (kind === "chorus") {
          for (const x of [0.5, 1.5, 2.5, 3.5])
            add(b0 + x, "stab", { notes: tones, g: 0.7 });
        } else if (kind === "verse" || kind === "bridge") {
          add(b0, "pad", { notes: tones, dur: beatSec * 3.85, g: 0.62, w: "sawtooth", cut: 900 });
        }
        if (kind === "chorus") {
          const seq = [0, 1, 2, 3, 2, 3, 1, 2];
          for (let j = 0; j < 16; j++)
            add(b0 + j * 0.25, "arp", {
              n: tones[seq[j % 8]] + 24,
              g: 0.42,
              w: "square",
              echo: true,
            });
        } else if (kind === "verse" || kind === "bridge") {
          const seq = [0, 1, 2, 3, 2, 1, 2, 3];
          for (let j = 0; j < 8; j++)
            add(b0 + j * 0.5, "arp", {
              n: tones[seq[j % 8]] + 12,
              g: 0.34,
              w: "triangle",
              echo: true,
            });
        }
      }

      // ---------------- lead melody (shared, gain depends on style) ----------------
      if (phraseStart) {
        if (kind === "chorus") {
          const motif = phraseIdx % 2 === 0 ? motifA : motifB;
          addMotif(b0, motif, style === "dream" ? 0.82 : 0.86, phraseIdx === 3 ? 1 : 0);
        } else if (kind === "bridge") {
          addMotif(b0, phraseIdx % 2 === 0 ? motifB : motifA, style === "dream" ? 0.55 : 0.5, 0);
        } else if (kind === "verse" && style === "dream") {
          addMotif(b0, phraseIdx % 2 === 0 ? motifA : motifB, 0.46, 0);
        }
      }

      // crashes at section starts
      if (i === 0 && (kind === "verse" || kind === "chorus" || kind === "bridge"))
        add(b0, "crash", { g: 0.85 });
      if (kind === "chorus" && i === 4) add(b0, "crash", { g: 0.6 });
    }
    gBar += 0;
  }

  ev.sort((a, b) => a.t - b.t);
  const totalBeats = totalBars * 4;
  const duration = leadIn + totalBeats * beatSec + 1.7;
  return { events: ev, duration, leadIn, beatSec, bpm: def.bpm, totalBeats };
}

// ---------------------------------------------------------------------------
// Chart generation
// ---------------------------------------------------------------------------

const PATTERNS = {
  easy: {
    intro: [
      [0, 2],
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
      [0, 1, 2, 3],
      [0, 1.5, 2, 3],
    ],
    verse: [
      [0, 1, 2, 3],
      [0, 1, 2],
      [0, 1.5, 2, 3],
      [0, 1, 2, 2.5, 3],
      [0, 1, 2.5, 3],
      [0, 0.5, 1, 2, 3],
      [0, 0.5, 1.5, 2, 3],
    ],
    chorus: [
      [0, 0.5, 1.5, 2, 3],
      [0, 0.5, 1, 2, 3],
      [0, 1, 1.5, 2, 3],
      [0, 0.5, 1, 2, 2.5, 3],
      [0, 0.5, 1, 1.5, 2, 3],
    ],
    build: [
      [0, 1, 2, 3],
      [0, 1, 2, 3.5],
    ],
    outro: [[0, 2]],
  },
  normal: {
    intro: [
      [0, 0.5, 1, 2, 2.5, 3],
      [0, 1, 1.5, 2, 2.5, 3],
      [0, 0.5, 1, 1.5, 2, 3],
    ],
    verse: [
      [0, 0.5, 1, 2, 2.5, 3],
      [0, 0.5, 1, 1.5, 2, 3],
      [0, 0.5, 1, 1.5, 2, 2.5, 3],
      [0, 1, 1.5, 2, 2.5, 3],
      [0, 0.5, 1, 2, 2.5, 3.5],
      [0, 0.5, 1, 1.5, 2.5, 3],
    ],
    chorus: [
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3],
      [0, 0.5, 1, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 3, 3.5],
      [0, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2.5, 3.5],
    ],
    build: [[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]],
    outro: [[0, 1, 2]],
  },
  hard: {
    intro: [
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 3, 3.5],
    ],
    verse: [
      [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.25, 2.5, 3, 3.5],
      [0, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.25, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.25, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 3.75],
      [0, 0.5, 1, 1.5, 2, 2.5, 2.75, 3, 3.5],
    ],
    chorus: [
      [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.25, 2.5, 3, 3.25, 3.5],
      [0, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 3.75],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.25, 0.5, 1, 1.5, 2, 2.25, 2.5, 3, 3.5, 3.75],
      [0, 0.5, 1, 1.5, 2, 2.5, 2.75, 3, 3.5],
    ],
    build: [[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]],
    outro: [[0, 0.5, 1, 2]],
  },
  hardSlow: {
    intro: [
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 3, 3.5],
    ],
    verse: [
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3],
      [0, 0.5, 1, 1.5, 2.5, 3, 3.5],
      [0, 0.5, 1.5, 2, 2.5, 3, 3.5],
    ],
    chorus: [
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5],
      [0, 0.5, 1, 2, 2.5, 3, 3.5],
    ],
    build: [[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]],
    outro: [[0, 0.5, 1, 2]],
  },
};

const DCONF = [
  { key: "easy", laneGap: 0.85, jump: 0.08, slideMax: 2, touchStep: 1 },
  { key: "normal", laneGap: 0.5, jump: 0.14, slideMax: 3, touchStep: 0.5 },
  { key: "hard", laneGap: 0.45, jump: 0.2, slideMax: 4, touchStep: 0.5 },
];

const chartCache = new Map();

export function getChartFor(song, diffIdx) {
  const key = song.id + ":" + diffIdx;
  if (chartCache.has(key)) return chartCache.get(key);
  const chart = buildChart(song.def, diffIdx);
  chartCache.set(key, chart);
  return chart;
}

function buildChart(def, diffIdx) {
  const D = DCONF[diffIdx];
  const beatSec = 60 / def.bpm;
  const leadIn = 4 * beatSec + 0.25;
  const rng = rngFrom(def.seed * 131 + diffIdx * 977 + 5);
  const P = diffIdx === 2 ? (beatSec < 0.37 ? PATTERNS.hardSlow : PATTERNS.hard) : PATTERNS[D.key];
  const laneFreeAt = new Float64Array(8);
  const notes = [];
  const tOf = (b) => leadIn + b * beatSec;
  let soloUntil = 0;
  let cur = Math.floor(rng() * 8);
  let dir = rng() < 0.5 ? 1 : -1;
  let lastSpot = null;

  function chooseLane(b) {
    const jump = rng() < D.jump ? 2 : 1;
    for (let k = 0; k < 8; k++) {
      const s = k === 0 ? jump : k;
      const cand = (((cur + dir * s) % 8) + 8) % 8;
      if (laneFreeAt[cand] <= b + 1e-6) {
        cur = cand;
        return cand;
      }
    }
    return cur;
  }

  function addTap(b, brk) {
    if (b < soloUntil - 1e-6) return null;
    const lane = chooseLane(b);
    if (laneFreeAt[lane] > b + 1e-6) return null;
    const n = { type: "tap", lane, beat: b, t: tOf(b), brk: !!brk };
    notes.push(n);
    laneFreeAt[lane] = b + D.laneGap;
    return n;
  }

  function addHold(b, durBeats) {
    if (b < soloUntil - 1e-6) return null;
    let lane = -1;
    for (let s = 1; s <= 8; s++) {
      const c = (((cur + dir * s) % 8) + 8) % 8;
      if (laneFreeAt[c] <= b + 1e-6) {
        lane = c;
        cur = c;
        break;
      }
    }
    if (lane < 0) return null;
    const n = {
      type: "hold",
      lane,
      beat: b,
      t: tOf(b),
      endBeat: b + durBeats,
      endT: tOf(b + durBeats),
    };
    notes.push(n);
    laneFreeAt[lane] = b + durBeats + 0.5;
    return n;
  }

  function addSlide(b, steps) {
    if (b < soloUntil - 1e-6) return null;
    const lane = chooseLane(b);
    const d = rng() < 0.5 ? 1 : -1;
    const arcBeats = steps * STEP_BEATS;
    const n = {
      type: "slide",
      lane,
      dir: d,
      steps,
      beat: b,
      t: tOf(b),
      traceBeats: arcBeats,
      traceSec: arcBeats * beatSec,
    };
    notes.push(n);
    soloUntil = b + arcBeats + 0.85;
    laneFreeAt[lane] = Math.max(laneFreeAt[lane], b + D.laneGap);
    return n;
  }

  function spot() {
    for (let tries = 0; tries < 24; tries++) {
      const idx = Math.floor(rng() * 16);
      const angle = -Math.PI / 2 + (idx * Math.PI) / 8;
      const r = 0.52 + rng() * 0.27;
      if (!lastSpot) {
        lastSpot = { angle, r };
        return lastSpot;
      }
      let d = Math.abs(angle - lastSpot.angle) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d > 0.7 || Math.abs(r - lastSpot.r) > 0.16) {
        lastSpot = { angle, r };
        return lastSpot;
      }
    }
    const angle = lastSpot.angle + Math.PI;
    lastSpot = { angle, r: 1 - (lastSpot.r - 0.5) };
    return lastSpot;
  }

  function addTouch(b, sp) {
    if (b < soloUntil - 1e-6) return null;
    const n = { type: "touch", beat: b, t: tOf(b), angle: sp.angle, r: sp.r };
    notes.push(n);
    return n;
  }

  function emitBar(barStart, pat, o = {}) {
    const made = [];
    for (const off of pat) {
      if (o.before != null && off >= o.before - 1e-6) continue;
      const n = addTap(barStart + off, false);
      if (n) made.push(n);
    }
    if (o.brkFirst && made.length) made[0].brk = true;
    if (o.brkLast && made.length) made[made.length - 1].brk = true;
    return made;
  }

  function emitPhrase(startBeat, pats, ending, o = {}) {
    if (rng() < 0.4) dir = -dir;
    emitBar(startBeat, pick(rng, pats), { brkFirst: !!o.brkFirst });
    const bs = startBeat + 4;
    if (ending === "hold") {
      const at = o.holdAt ?? (rng() < 0.5 ? 2 : 2.5);
      emitBar(bs, pick(rng, pats), { before: at - 0.2 });
      addHold(bs + at, 4 - at);
    } else if (ending === "slide") {
      const at = o.slideAt ?? (rng() < 0.5 ? 2 : 2.5);
      emitBar(bs, pick(rng, pats), { before: at - 0.2 });
      let maxSteps = Math.floor((4 - at + 0.8) / STEP_BEATS);
      maxSteps = Math.max(2, Math.min(maxSteps, D.slideMax, 4));
      const steps = 2 + Math.floor(rng() * (maxSteps - 1));
      addSlide(bs + at, Math.min(steps, maxSteps));
    } else {
      const made = emitBar(bs, pick(rng, pats), { brkLast: !!o.brkLast });
      if (o.brkLast) {
        const last = made[made.length - 1];
        if (!last || last.beat < bs + 2.5) addTap(bs + 3, true);
      }
    }
  }

  let gBar = 0;
  for (const sec of def.sections) {
    const kind = sec.kind;
    const sb = gBar * 4;
    if (kind === "intro") {
      // bar 0 is left empty; notes start on bar 1
      emitBar(sb + 4, pick(rng, P.intro));
      emitBar(sb + 8, pick(rng, P.intro));
      if (rng() < 0.65) {
        const at = rng() < 0.5 ? 2 : 2.5;
        emitBar(sb + 12, pick(rng, P.intro), { before: at - 0.2 });
        addHold(sb + 12 + at, 4 - at);
      } else {
        const made = emitBar(sb + 12, pick(rng, P.intro));
        if (made.length) made[made.length - 1].brk = true;
      }
    } else if (kind === "verse" || kind === "bridge") {
      const phrases = sec.bars / 2;
      const endings = ["hold", "slide", "taps", "taps"];
      for (let ph = 0; ph < phrases; ph++) {
        const ending = endings[ph % 4];
        const isLast = ph === phrases - 1;
        emitPhrase(sb + ph * 8, ending === "taps" ? P.verse : P.verse, ending, {
          brkFirst: ph === 0 || (ph === 2 && rng() < 0.5),
          brkLast: isLast && ending === "taps",
        });
      }
    } else if (kind === "build") {
      emitBar(sb, pick(rng, P.build));
      const step = D.touchStep;
      const bs = sb + 4;
      for (let o = 0; o < 3 - 1e-6; o += step) {
        const b = bs + o;
        if (b < soloUntil - 1e-6) continue;
        addTouch(b, spot());
      }
      addTap(bs + 3, true);
      if (D.key === "hard") addTap(bs + 3.5, false);
    } else if (kind === "chorus") {
      const phrases = sec.bars / 2;
      // phrase 0 hold, phrase 1 slide, phrase 2 all-touch bars, phrase 3 hold
      for (let ph = 0; ph < phrases; ph++) {
        if (ph === 2) {
          const step = D.touchStep;
          for (let bar = 0; bar < 2; bar++) {
            for (let o = 0; o < 4 - 1e-6; o += step) {
              const b = sb + 16 + bar * 4 + o;
              if (b < soloUntil - 1e-6) continue;
              addTouch(b, spot());
            }
          }
          dir = -dir;
        } else if (ph === 1) {
          emitPhrase(sb + ph * 8, P.chorus, "slide", { slideAt: rng() < 0.6 ? 2 : 2.5 });
        } else {
          emitPhrase(sb + ph * 8, P.chorus, "hold", {
            brkFirst: ph === 0 || ph === 3,
          });
        }
      }
    } else if (kind === "outro") {
      emitBar(sb, pick(rng, P.outro));
      addTap(sb + 4, true);
      addHold(sb + 5, 3);
    }
    gBar += sec.bars;
  }

  notes.sort((a, b) => a.t - b.t);
  let totalBase = 0;
  let breaks = 0;
  for (const n of notes) {
    if (n.type === "tap" && n.brk) {
      totalBase += WEIGHT.break;
      breaks++;
    } else totalBase += WEIGHT[n.type];
  }
  const totalBeats = gBar * 4;
  const data = {
    notes,
    totalBase,
    breaks,
    count: notes.length,
    totalBeats,
    leadIn,
    beatSec,
    bpm: def.bpm,
    endTime: leadIn + totalBeats * beatSec,
    finishAt: leadIn + totalBeats * beatSec + 0.85,
    songEnd: leadIn + totalBeats * beatSec + 1.7,
    audioDuration: leadIn + totalBeats * beatSec + 1.7,
  };
  return data;
}

export { WEIGHT };
