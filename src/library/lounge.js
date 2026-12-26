import { coverLight } from "./moments.js";
import { parseLrc } from "./timed-lines.js";
const $ = (s) => document.querySelector(s);
const songs = ["窗边的雨", "潮汐", "林间风声"].map((title, i) => ({
  id: "nature" + i,
  title,
  noise: i,
}));
const sound = new Audio();
let audio,
  level,
  scope,
  source,
  noise,
  wave,
  anim,
  selected,
  liked = false,
  end = 0;
let likes;
try {
  likes = new Set(
    JSON.parse(localStorage.getItem("lyrain-room-likes") || "[]"),
  );
} catch {
  likes = new Set();
}
function setup() {
  if (!audio) {
    audio = new AudioContext();
    scope = audio.createAnalyser();
    scope.fftSize = 256;
    level = audio.createGain();
    level.gain.value = 0.43;
    scope.connect(level).connect(audio.destination);
    source = audio.createMediaElementSource(sound);
    source.connect(scope);
  }
  void audio.resume();
}
function silence() {
  if (noise) {
    noise.stop();
    noise.disconnect();
    noise = null;
  }
  if (wave) {
    wave.stop();
    wave.disconnect();
    wave = null;
  }
  sound.pause();
  cancelAnimationFrame(anim);
}
function ambience(type) {
  const n = audio.createBufferSource(),
    buf = audio.createBuffer(2, audio.sampleRate * 7, audio.sampleRate);
  for (let j = 0; j < 2; j++) {
    const row = buf.getChannelData(j);
    for (let i = 0; i < row.length; i++) row[i] = (Math.random() - 0.5) * 0.6;
  }
  n.buffer = buf;
  n.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type === 0 ? "bandpass" : "lowpass";
  filter.frequency.value = [2700, 850, 430][type];
  filter.Q.value = 0.45;
  const amp = audio.createGain();
  amp.gain.value = type === 0 ? 0.4 : 1;
  wave = audio.createOscillator();
  wave.frequency.value = [0.26, 0.105, 0.19][type];
  const depth = audio.createGain();
  depth.gain.value = [0.05, 0.8, 0.54][type];
  wave.connect(depth).connect(amp.gain);
  wave.start();
  n.connect(filter).connect(amp).connect(scope);
  noise = n;
  n.start();
}
function show(text) {
  if ($("#tune-note")) $("#tune-note").textContent = text;
}
const running = () => !!noise || !sound.paused;
const mm = (t) =>
  Number.isFinite(t)
    ? String(Math.floor(t / 60)).padStart(2, "0") +
      ":" +
      String(Math.floor(t % 60)).padStart(2, "0")
    : "00:00";
function progress() {
  if (!$("#lounge")) return;
  $("#stamp").textContent = mm(sound.currentTime);
  $("#length").textContent = selected?.src ? mm(sound.duration) : "∞";
  $("#position").disabled = !selected?.src || !isFinite(sound.duration);
  $("#position").value = sound.duration
    ? (sound.currentTime / sound.duration) * 1000
    : 0;
  const rows = selected?.lines || [],
    i = rows.findLastIndex((l) => l.at <= sound.currentTime);
  const box = $("#verses").children;
  box[0].textContent = rows[i - 1]?.text || "";
  box[1].textContent =
    rows[i]?.text ||
    (rows.length
      ? "♪"
      : selected?.src
        ? "可以为这首歌导入本地 LRC 歌词。"
        : selected
          ? "让思绪慢慢安静下来。"
          : "选择本地音乐，或听一会儿雨声。");
  box[2].textContent = rows[i + 1]?.text || "";
}
function draw() {
  cancelAnimationFrame(anim);
  if (!running() || !$("#lounge") || document.hidden) return;
  const ctx = $(".sleeve canvas").getContext("2d"),
    data = new Uint8Array(scope.frequencyBinCount);
  scope.getByteFrequencyData(data);
  ctx.clearRect(0, 0, 500, 115);
  ctx.fillStyle = "#ffffffc9";
  for (let i = 0; i < 60; i++)
    ctx.fillRect(12 + 8 * i, 108, 4, -(3 + data[i] * 0.36));
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
    anim = requestAnimationFrame(draw);
}
function queue() {
  return songs.filter((s) => !liked || likes.has(s.id));
}
function render() {
  const bridge = $("#room-mini");
  if (bridge) {
    bridge.hidden = !!$("#lounge") || !running();
    bridge.textContent = "♫ " + (selected?.title || "音乐厅") + " · 返回";
  }
  if (!$("#lounge")) return;
  $("#listen").textContent = running() ? "暂停" : "播放";
  $("#only-liked").setAttribute("aria-pressed", String(liked));
  const like = likes.has(selected?.id);
  $("#adore").textContent = like ? "♥" : "♡";
  $("#adore").disabled = !selected;
  $("#adore").setAttribute("aria-pressed", String(like));
  $("#medium").textContent = selected?.src ? "本机音乐" : "自然白噪音";
  $("#playing-title").textContent = selected?.title || "今晚，听些什么？";
  const art = $(".sleeve img");
  art.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 30;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(art, 0, 0, 30, 30);
      const palette = coverLight(ctx.getImageData(0, 0, 30, 30).data);
      $(".roomstage").style.setProperty(
        "--halo",
        palette?.[0] || "225 137 170",
      );
    } catch {}
  };
  const url =
    selected?.image ||
    "/elysia/" +
      "BADCE"[Math.max(0, songs.indexOf(selected)) % 5] +
      "-card.webp";
  if (art.getAttribute("src") !== url) art.src = url;
  else if (art.complete) art.onload();
  const rows = queue();
  $("#my-tracks").replaceChildren(
    ...rows.map((s, i) => {
      const btn = document.createElement("button");
      btn.textContent =
        (s === selected ? "♫　" : String(i + 1).padStart(2, "0") + "　") +
        s.title +
        (likes.has(s.id) ? "　♥" : "");
      btn.setAttribute("aria-pressed", String(s === selected));
      btn.onclick = () => start(s);
      return btn;
    }),
  );
  if (!rows.length)
    $("#my-tracks").textContent = "点播放键旁的 ♡ 收藏喜欢的曲目。";
  $("#sleep-at").textContent = end
    ? new Date(end).toTimeString().slice(0, 5) + " 自动暂停"
    : "";
  progress();
  draw();
}
function start(song) {
  if (!song) return;
  try {
    setup();
    silence();
    $("#player")?.pause();
    if (song !== selected) {
      sound.removeAttribute("src");
      sound.load();
      selected = song;
      if (song.src) sound.src = song.src;
    }
    if (song.src)
      sound.play().catch((e) => {
        if (e.name !== "AbortError") {
          show("此文件暂时无法播放，试试其他音频格式。");
          render();
        }
      });
    else ambience(song.noise);
    render();
  } catch {
    show("当前浏览器未能启动音频，请检查播放权限。");
  }
}
function step(d) {
  const q = queue();
  if (q.length)
    start(
      q[
        q.includes(selected)
          ? (q.indexOf(selected) + d + q.length) % q.length
          : d < 0
            ? q.length - 1
            : 0
      ],
    );
  else render();
}
sound.ontimeupdate = progress;
sound.onloadedmetadata = progress;
sound.onended = () => step(1);
function check() {
  if (end && Date.now() >= end) {
    end = 0;
    silence();
    if ($("#sleep")) $("#sleep").value = 0;
    render();
  }
}
setInterval(check, 1000);
document.addEventListener("visibilitychange", () => {
  check();
  draw();
});
function mount() {
  if (!$("#room-mini") && $("#scene")) {
    const link = document.createElement("a");
    link.id = "room-mini";
    link.href = "/music/";
    link.style.cssText =
      "position:fixed;z-index:49;bottom:85px;left:20px;background:#552244ed;color:white;padding:9px 16px;border-radius:24px;max-width:58vw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis";
    $("#scene").append(link);
    $("#player")?.addEventListener("play", () => {
      silence();
      render();
    });
  }
  render();
  if (!$("#lounge")) return;
  if (end)
    $("#sleep").value =
      [...$("#sleep").options].find(
        (o) => Number(o.value) * 60000 >= end - Date.now(),
      )?.value || 0;
  $("#listen").onclick = () => {
    if (running()) {
      silence();
      render();
    } else start(queue().includes(selected) ? selected : queue()[0]);
  };
  $("#backtrack").onclick = () => step(-1);
  $("#forwardtrack").onclick = () => step(1);
  $("#loud").value = (level?.gain.value ?? 0.43) * 100;
  $("#loud").oninput = (e) => {
    setup();
    level.gain.value = e.target.value / 100;
  };
  $("#position").oninput = (e) => {
    if (sound.duration)
      sound.currentTime = (sound.duration * e.target.value) / 1000;
  };
  $("#sleep").onchange = (e) => {
    end = Number(e.target.value) ? Date.now() + e.target.value * 60000 : 0;
    render();
  };
  $("#enlarge").onclick = async () => {
    const stage = $(".roomstage");
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (stage.classList.contains("expanded")) {
      stage.classList.remove("expanded");
      $("#enlarge").textContent = "沉浸全屏";
      return;
    }
    try {
      await stage.requestFullscreen();
    } catch {
      stage.classList.add("expanded");
      $("#enlarge").textContent = "退出全屏";
    }
  };
  $("#adore").onclick = () => {
    if (!selected) return;
    if (likes.has(selected.id)) likes.delete(selected.id);
    else likes.add(selected.id);
    try {
      localStorage.setItem("lyrain-room-likes", JSON.stringify([...likes]));
    } catch {
      show("本机未能保存收藏");
    }
    render();
  };
  $("#only-liked").onclick = () => {
    liked = !liked;
    render();
  };
  $("#pick-audio").onchange = (e) => {
    const added = [];
    for (const f of e.target.files) {
      const id = f.name + "-" + f.size + "-" + f.lastModified;
      if (songs.some((s) => s.id === id)) continue;
      added.push({
        title: f.name.replace(/\.[^.]+$/, ""),
        id,
        src: URL.createObjectURL(f),
      });
    }
    songs.push(...added);
    liked = false;
    e.target.value = "";
    if (added.length) start(added[0]);
    else show("这些文件已在歌单中。");
  };
  $("#remove-track").onclick = () => {
    if (!selected?.src) return show("请选择要移除的本地音乐。");
    silence();
    const i = songs.indexOf(selected);
    songs.splice(i, 1);
    URL.revokeObjectURL(selected.src);
    if (selected.image) URL.revokeObjectURL(selected.image);
    sound.removeAttribute("src");
    sound.load();
    selected = null;
    show("已从本窗口移除，原文件未改动。");
    render();
  };
  $("#pick-lrc").onchange = async (e) => {
    const f = e.target.files[0],
      song = selected;
    e.target.value = "";
    if (!song?.src || !f || f.size > 1e6)
      return show("请先选择本机曲目，再添加 1 MB 以内的 LRC。");
    const lines = parseLrc(await f.text());
    if (!lines.length) return show("没有找到带时间戳的歌词。");
    song.lines = lines;
    show("已同步 " + lines.length + " 行");
    progress();
  };
  $("#pick-sleeve").onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (
      !selected ||
      !f ||
      f.size > 12e6 ||
      !/^image\/(png|jpeg|webp)$/.test(f.type)
    )
      return show("先选一首曲目，再选择 12 MB 内的 JPG、PNG 或 WebP。");
    if (selected.image) URL.revokeObjectURL(selected.image);
    selected.image = URL.createObjectURL(f);
    render();
  };
}
document.addEventListener("fullscreenchange", () => {
  if ($("#enlarge"))
    $("#enlarge").textContent = document.fullscreenElement
      ? "退出全屏"
      : "沉浸全屏";
});
document.addEventListener("astro:page-load", mount);
mount();
