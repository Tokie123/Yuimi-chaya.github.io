import { coverLight } from "./moments.js";
import { parseLrc } from "./timed-lines.js";
const $ = (s) => document.querySelector(s);
import { records } from "./phonograph.js";
import { collectFiles, filterMusic } from "./cn-catalog.js";
import { openCloud } from "./netease.js";
const sources = {
  records: "老唱片",
  files: "本机曲库",
  nature: "白噪音",
  cloud: "网易云",
};
let mode = "records",
  limit = 40;
const songs = [];
const nature = ["窗边的雨", "潮汐", "林间风声"].map((title, i) => ({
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
  const record = mode === "records" ? selected || queue()[0] : null;
  const duration =
    Number.isFinite(sound.duration) && selected?.src
      ? sound.duration
      : record?.duration;
  $("#length").textContent =
    mode === "nature" ? "∞" : duration ? mm(duration) : "--:--";
  $("#position").disabled = !selected?.src || !isFinite(sound.duration);
  $("#position").value = duration ? (sound.currentTime / duration) * 1000 : 0;
  if (mode === "records") {
    const [above, detail, below] = $("#verses").children;
    above.textContent = "";
    detail.textContent = record?.artist || "暂无收藏";
    below.textContent = "历史录音 · 保留原始底噪";
    return;
  }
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
          : mode === "nature"
            ? "听一会儿雨声。"
            : "下方添加音乐或文件夹，同名 LRC 自动配对。");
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
  const group =
    mode === "files"
      ? filterMusic(songs, $("#local-search")?.value || "")
      : mode === "nature"
        ? nature
        : mode === "records"
          ? records
          : [];
  return liked ? group.filter((s) => likes.has(s.id)) : group;
}
function render() {
  const bridge = $("#room-mini");
  if (bridge) {
    bridge.hidden = !!$("#lounge") || !running();
    bridge.textContent = "♫ " + (selected?.title || "音乐厅") + " · 返回";
  }
  if (!$("#lounge")) return;
  for (const tab of document.querySelectorAll("[data-room]"))
    tab.setAttribute("aria-pressed", String(mode === tab.dataset.room));
  $("#lounge header a").href = "/music/?window=1#" + mode;
  $("#local-room").hidden = mode === "cloud";
  $("#cloud-room").hidden = mode !== "cloud";
  if (mode === "cloud") {
    openCloud();
    return;
  }
  $(".deck-files").hidden = mode !== "files";
  $("#local-search").hidden = mode !== "files" || !songs.length;
  $("#shelf-name").textContent = sources[mode];
  const rows = queue(),
    current = selected || rows[0];
  const credit = $("#record-credit");
  credit.hidden = !current?.source;
  if (current?.source) credit.href = current.source;
  $("#listen").disabled = !rows.length && !running();
  $("#listen").textContent = running() ? "暂停" : "播放";
  $("#only-liked").setAttribute("aria-pressed", String(liked));
  const like = likes.has(selected?.id);
  $("#adore").textContent = like ? "♥" : "♡";
  $("#adore").disabled = !selected;
  $("#adore").setAttribute("aria-pressed", String(like));
  $("#medium").textContent = (current?.file && current.artist) || sources[mode];
  $("#playing-title").textContent = current?.title || "今晚，听些什么？";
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
    current?.image ||
    "/elysia/" +
      "BADCE"[
        Math.max(
          0,
          (mode === "records"
            ? records
            : mode === "files"
              ? songs
              : nature
          ).indexOf(current),
        ) % 5
      ] +
      "-card.webp";
  if (art.getAttribute("src") !== url) art.src = url;
  else if (art.complete) art.onload();
  $("#more-local").hidden = rows.length <= limit;
  $("#my-tracks").replaceChildren(
    ...rows.slice(0, limit).map((s, i) => {
      const btn = document.createElement("button");
      btn.textContent =
        (s === selected ? "♫　" : String(i + 1).padStart(2, "0") + "　") +
        s.title +
        (s.artist ? "　·　" + s.artist : "") +
        (likes.has(s.id) ? "　♥" : "");
      btn.setAttribute("aria-pressed", String(s === selected));
      btn.onclick = () => start(s);
      return btn;
    }),
  );
  if (!rows.length)
    $("#my-tracks").textContent = liked
      ? "点播放键旁的 ♡ 收藏喜欢的曲目。"
      : songs.length
        ? "没找到匹配的音乐。"
        : "文件只在当前窗口播放，不会上传。";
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
      if (song.file && !song.src) song.src = URL.createObjectURL(song.file);
      if (song.src) sound.src = song.src;
      if (song.lyric && !song.lines)
        song.lyric
          .text()
          .then((text) => {
            song.lines ??= parseLrc(text);
            if (selected === song) progress();
          })
          .catch(() => {
            if (selected === song) show("未能读取同名歌词。");
          });
    }
    if (song.src)
      sound.play().catch((e) => {
        if (selected === song && e.name !== "AbortError") {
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
sound.onloadedmetadata = sound.ondurationchange = progress;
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
function switchRoom(next) {
  if (mode === next || !Object.hasOwn(sources, next)) return;
  silence();
  selected = null;
  liked = false;
  limit = 40;
  if (sound.hasAttribute("src")) {
    sound.removeAttribute("src");
    sound.load();
  }
  mode = next;
  $(".sleeve canvas").getContext("2d").clearRect(0, 0, 500, 115);
  show("");
  render();
}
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
  if ($("#lounge") && location.hash) switchRoom(location.hash.slice(1));
  render();
  if (!$("#lounge")) return;
  for (const tab of document.querySelectorAll("[data-room]"))
    tab.onclick = () => {
      switchRoom(tab.dataset.room);
      history.replaceState(history.state, "", "#" + mode);
    };
  $("#local-search").oninput = () => {
    limit = 40;
    render();
  };
  $("#more-local").onclick = () => {
    limit += 40;
    render();
  };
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
    if (Number.isFinite(sound.duration))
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
  $("#pick-folder").onchange = $("#pick-audio").onchange = (e) => {
    const added = collectFiles([...e.target.files], songs);
    e.target.value = "";
    if (!added.length)
      return show("没有可新增的音频。请选择未添加的 MP3、FLAC、WAV 等文件。");
    for (const item of added) songs.push(item);
    liked = false;
    limit = 40;
    $("#local-search").value = "";
    show(
      "已添加 " +
        added.length +
        " 首，匹配 " +
        added.filter((s) => s.lyric).length +
        " 份歌词。仅当前窗口有效。",
    );
    start(added[0]);
  };
  $("#remove-track").onclick = () => {
    if (!selected?.file) return show("请选择要移除的本地音乐。");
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
    if (!song?.file || !f || f.size > 1e6)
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
      !selected?.file ||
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
window.addEventListener("hashchange", () => {
  if ($("#lounge")) switchRoom(location.hash.slice(1) || "records");
});
document.addEventListener("astro:page-load", mount);
mount();
