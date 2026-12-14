"use strict";

const find = (selector) => document.querySelector(selector);
const moments = [
  ["1996", "", "", 8],
  [
    "2000–2002",
    "三年，三座奖杯",
    "2000 年总决赛第四场，奥尼尔在加时赛犯满离场，科比接过了比赛。那个夏天，他赢下第一枚总冠军戒指。接下来的两年，湖人又两次捧杯。",
    8,
  ],
  [
    "2006-01-22",
    "那个写着 81 的夜晚",
    "面对多伦多猛龙，科比下半场拿到 55 分，全场 81 分。比分定格在 122 比 104。后来再提起这场比赛，球迷只用说一个数字。",
    8,
  ],
  [
    "2010-06-17",
    "第七场，第五冠",
    "对阵波士顿凯尔特人的总决赛抢七，投篮手感迟迟没有回来。他抢下 15 个篮板，得到 23 分。湖人以 83 比 79 险胜，科比抱着球站上了技术台。",
    24,
  ],
  [
    "2016-04-13",
    "最后一场，60 分",
    "最后一次穿着湖人球衣走上赛场，科比在犹他爵士面前拿下 60 分。终场后，他拿起话筒，向陪了他二十年的洛杉矶说了再见。",
    24,
  ],
  [
    "2017-12-18",
    "两个号码，并肩升起",
    "斯台普斯中心上空，8 号和 24 号球衣一同退役。一个号码陪他拿下三连冠，另一个陪他再赢两冠。从那天起，抬头就能看见他们。",
    24,
  ],
];
const segment = find(".moment");
moments[0][1] = segment.querySelector("h3").textContent;
moments[0][2] = segment.querySelector("p").textContent;
let selected = 0;
const years = moments.map(([date], index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = date.slice(0, 4);
  button.onclick = () => displayMoment(index);
  find(".years").append(button);
  return button;
});

function displayMoment(index) {
  selected = (index + moments.length) % moments.length;
  const [date, title, body, number] = moments[selected];
  years.forEach((button, i) => button.setAttribute("aria-pressed", String(i === selected)));
  segment.querySelector("time").dateTime = date.split("–")[0];
  segment.querySelector("time").textContent = date.replaceAll("-", ".");
  segment.querySelector("h3").textContent = title;
  segment.querySelector("p").textContent = body;
  const portrait = find("#era");
  if (Number(portrait.dataset.era) !== number) {
    portrait.dataset.era = String(number);
    portrait.src = number === 8 ? "./eight.jpg" : "./twenty-four.webp";
    portrait.alt = number === 8 ? "科比身穿湖人 8 号球衣的背影" : "科比身穿湖人 24 号球衣运球";
    find("#jersey").textContent = "NO. " + number;
  }
  find(".counter").textContent =
    String(selected + 1).padStart(2, "0") + " / " + String(moments.length).padStart(2, "0");
}
displayMoment(0);
find(".prev").onclick = () => displayMoment(selected - 1);
find(".next").onclick = () => displayMoment(selected + 1);
find(".years").onkeydown = (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  displayMoment(selected + (event.key === "ArrowRight" ? 1 : -1));
  years[selected].focus();
};

const light = find("#light");
const key = "lyrain.memorial.24.light";
function toggleLight(lit, save) {
  let message = lit ? "谢谢你来。下次回来，这盏灯还会亮着。" : "";
  if (save) {
    try {
      if (lit) localStorage.setItem(key, "on");
      else localStorage.removeItem(key);
    } catch {
      message = lit ? "这盏灯会陪你到离开本页。" : "";
    }
  }
  find("#memory").classList.toggle("lit", lit);
  light.setAttribute("aria-pressed", String(lit));
  light.querySelector("span").textContent = lit ? "灯已点亮 · 轻触熄灭" : "为科比点一盏灯";
  find("#tribute").textContent = message;
}
try {
  toggleLight(localStorage.getItem(key) === "on", false);
} catch {}
light.onclick = () => toggleLight(light.getAttribute("aria-pressed") !== "true", true);

const audio = find("#audio");
const preview = audio.src;
const playButtons = document.querySelectorAll(".play");
const music = find("#music");
const seek = find(".seek input");
const feedback = find("#feedback");
const mini = find(".mini");
let playerVisible = true;
let started = false;
let localURL;
const bars = [
  5, 11, 16, 9, 7, 17, 23, 13, 8, 19, 10, 25, 16, 9, 12, 19, 26, 20, 12, 7, 19, 12, 5, 11, 17, 22, 13,
  6, 9, 16, 10, 18, 7, 13, 5, 9,
].map((height) => {
  const bar = document.createElement("i");
  bar.style.height = height + "px";
  find(".bars").append(bar);
  return bar;
});
function refresh() {
  const playing = !audio.paused;
  mini.hidden = playerVisible || !started;
  for (const btn of playButtons) {
    btn.querySelector("use").setAttribute("href", playing ? "#pause" : "#start");
    btn.setAttribute(
      "aria-label",
      (playing ? "暂停" : "播放") + (localURL ? "本地音乐" : " See You Again 试听"),
    );
  }
}
function updateTime() {
  if (!Number.isFinite(audio.duration) || !audio.duration) return;
  seek.disabled = false;
  seek.max = audio.duration;
  seek.value = audio.currentTime;
  seek.setAttribute(
    "aria-valuetext",
    Math.floor(audio.currentTime) + " 秒，共 " + Math.round(audio.duration) + " 秒",
  );
  bars.forEach((bar, i) =>
    bar.classList.toggle("elapsed", i < (audio.currentTime / audio.duration) * bars.length),
  );
}
function openMusic() {
  audio.pause();
  if (!music.open) music.showModal();
  if (find("#embed iframe")) return;
  const player = document.createElement("iframe");
  player.title = "Apple Music · See You Again";
  player.allow = "autoplay; encrypted-media";
  player.src =
    "https://embed.music.apple.com/us/album/see-you-again-feat-charlie-puth/966411595?i=966411602&theme=dark";
  find("#embed").append(player);
}
music.onclose = () => find("#embed").replaceChildren();
find(".listen").onclick = openMusic;
async function toggleSong() {
  if (!audio.paused) {
    audio.pause();
    return;
  }
  feedback.textContent = "正在载入…";
  try {
    await audio.play();
    started = true;
    feedback.textContent = "";
    refresh();
  } catch (error) {
    feedback.textContent = "";
    if (error.name !== "AbortError") {
      feedback.textContent = localURL
        ? "此音频无法播放，请选择其他文件。"
        : "无法载入试听，请使用官方播放器。";
      openMusic();
    }
  }
}
playButtons.forEach((b) => (b.onclick = toggleSong));
audio.addEventListener("timeupdate", updateTime);
audio.addEventListener("loadedmetadata", updateTime);
audio.addEventListener("pause", refresh);
audio.addEventListener("play", refresh);
audio.addEventListener("ended", () => {
  audio.currentTime = 0;
  refresh();
});
audio.addEventListener("error", () => {
  feedback.textContent = "播放中断，请打开音乐选项。";
  refresh();
});
seek.oninput = () => {
  audio.currentTime = Number(seek.value);
};
find("#local").onchange = (event) => {
  const file = event.target.files[0];
  if (!file) return;
  music.close();
  if (localURL) URL.revokeObjectURL(localURL);
  localURL = URL.createObjectURL(file);
  find("#restore").hidden = false;
  event.target.value = "";
  audio.src = localURL;
  audio.loop = true;
  find(".track strong").textContent = file.name.replace(/\.[^.]+$/, "");
  find(".track span").textContent = "本地播放 · 循环";
  find(".listen").firstChild.textContent = "音乐选项 ";
  toggleSong();
};
find("#restore").onclick = () => {
  music.close();
  if (localURL) URL.revokeObjectURL(localURL);
  localURL = undefined;
  audio.src = preview;
  audio.loop = false;
  find("#restore").hidden = true;
  find(".track strong").textContent = "See You Again";
  find(".track span").textContent = "Wiz Khalifa ft. Charlie Puth";
  find(".listen").firstChild.textContent = "Apple Music 试听 ";
  toggleSong();
};
new IntersectionObserver(([entry]) => {
  playerVisible = entry.isIntersecting;
  refresh();
}).observe(find(".player"));
find("#credits").onclick = () => find("#sources").showModal();
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.onclick = (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  };
});
