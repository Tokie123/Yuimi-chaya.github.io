import { restoreRide } from "./restore.js";
const el = (id) => document.getElementById(id);
const ride = JSON.parse(el("ride").textContent);
const { key, scenes } = ride;
const ends = Object.keys(scenes).filter(
  (k) => typeof scenes[k][3] === "string",
);
let data;
try {
  data = JSON.parse(localStorage.getItem(key));
} catch {}
const { path, found } = restoreRide(data, scenes, ends);
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify({ path, found }));
  } catch {}
};
function button(parent, text, act) {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = act;
  el(parent).append(b);
  return b;
}
function visit(id) {
  if (id) path.push(id);
  const current = path.at(-1);
  const [title, time, body, choices] = scenes[current];
  document.body.classList.add("reading");
  if (ends.includes(current) && !found.includes(current)) found.push(current);
  save();
  el("album").textContent = "车票夹　" + found.length + " / 4";
  el("eyebrow").textContent =
    time +
    "　 /　 " +
    (ends.includes(current)
      ? "终点站　0" + (ends.indexOf(current) + 1)
      : "夜行线　0" + path.length);
  document.querySelector("h1").textContent = title;
  el("prose").replaceChildren();
  for (const line of body.split("\n")) {
    const p = document.createElement("p");
    p.textContent = line;
    el("prose").append(p);
  }
  el("options").replaceChildren();
  if (Array.isArray(choices))
    for (const [label, next] of choices)
      button("options", label, () => visit(next));
  else {
    const next = document.createElement("a");
    next.href = ride.next || "/post/";
    next.textContent = ride.next ? "下一章 →" : "去星邮局寄信 →";
    el("options").append(next);
    button("options", "保存纪念车票 ↓", () => ticket(current));
    button("options", "再坐一程", restart);
    if (found.length === 4) button("options", "拆开站长的信", album);
  }
  el("prev").hidden = false;
  el("scene").focus({ preventScroll: true });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    el("scene").animate(
      [
        { opacity: 0.4, transform: "translateY(8px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 340 },
    );
  scrollTo(0, 0);
}
function restart() {
  path.length = 0;
  visit("gate");
}
el("prev").onclick = () => {
  path.pop();
  save();
  if (path.length) visit();
  else location.reload();
};
el("start").onclick = restart;
el("album").textContent = "车票夹　" + found.length + " / 4";
if (path.length) {
  el("start").textContent = "续读 · " + scenes[path.at(-1)][0];
  el("start").onclick = () => visit();
  button("options", "从头开始", restart);
}
// Replay one early tap only after the resume path has been restored.
if (el("start").dataset.board) el("start").onclick();
function album() {
  el("tickets").replaceChildren();
  ends.forEach((k, i) => {
    const unlocked = found.includes(k);
    const b = button(
      "tickets",
      "0" + (i + 1) + "　" + (unlocked ? scenes[k][0] + "　↓" : "尚未抵达"),
      () => ticket(k),
    );
    b.disabled = !unlocked;
  });
  if (found.length === 4) el("after").textContent = ride.letter;
  el("book-title").textContent = "我的车票";
  el("album").blur();
  document.querySelector("dialog").showModal();
}
el("album").onclick = album;
async function ticket(k) {
  const [title, time, , line] = scenes[k],
    canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 900;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff5df";
  g.fillRect(0, 0, 1200, 900);
  const image = el("land");
  try {
    await image.decode();
    g.filter = getComputedStyle(image).filter;
    g.drawImage(image, 0, 0, 1200, 675);
    g.filter = "none";
  } catch {
    g.fillStyle = "#0c2348";
    g.fillRect(0, 0, 1200, 675);
  }
  const shade = g.createLinearGradient(0, 300, 0, 675);
  shade.addColorStop(0, "#00183700");
  shade.addColorStop(1, "#051736ee");
  g.fillStyle = shade;
  g.fillRect(0, 300, 1200, 375);
  g.fillStyle = "white";
  g.font = "bold 64px serif";
  g.fillText("花庭站   →   " + title, 64, 566);
  g.font = "30px serif";
  g.fillText(line, 66, 631, 1060);
  g.strokeStyle = "#9f907b";
  g.setLineDash([8, 10]);
  g.beginPath();
  g.moveTo(888, 675);
  g.lineTo(888, 900);
  g.stroke();
  g.fillStyle = "#0a2950";
  g.font = "bold 40px serif";
  g.fillText("0" + ride.number + "　" + ride.title, 62, 776, 785);
  g.font = "23px monospace";
  g.fillText(
    "LYRAIN.CN   /   NIGHT LINE    •    " + ride.time + "   →   " + time,
    64,
    838,
  );
  g.fillStyle = "#b44436";
  g.font = "bold 50px monospace";
  g.fillText("NO. 0" + (1 + ends.indexOf(k)), 950, 790);
  g.font = "24px serif";
  g.fillText("夏 季 限 定", 960, 836);
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = "花庭夜行线-" + title + ".png";
  a.click();
}
let sound;
el("sound").onclick = async () => {
  try {
    if (!sound) {
      sound = new AudioContext();
      const noise = sound.createBuffer(
        2,
        sound.sampleRate * 5,
        sound.sampleRate,
      );
      for (let ch = 0; ch < 2; ch++) {
        const samples = noise.getChannelData(ch);
        let low = 0;
        for (let i = 0; i < samples.length; i++) {
          const v = Math.random() - 0.5;
          low = 0.96 * low + 0.04 * v;
          samples[i] = 0.16 * low + 0.012 * v;
        }
      }
      const src = sound.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.connect(sound.destination);
      src.start();
    }
    const play = el("sound").getAttribute("aria-pressed") !== "true";
    await (play ? sound.resume() : sound.suspend());
    el("sound").setAttribute("aria-pressed", String(play));
    el("sound").textContent = play ? "♫　雨声开" : "♫　雨声关";
  } catch {
    el("sound").textContent = "音频不可用";
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && sound) {
    sound.suspend();
    el("sound").setAttribute("aria-pressed", "false");
    el("sound").textContent = "♫　雨声关";
  }
});
