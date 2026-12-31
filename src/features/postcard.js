// Only imported by the postcard button. All text and artwork stay on this device.
const palettes = [
  [
    "#f6b5cc",
    "#fff7f5",
    "#502138",
    "#a03a63",
    "#ffffff",
    "#ea729f",
    "#bd8a62",
    "#875377",
  ],
  [
    "#93cae8",
    "#f4faff",
    "#183a57",
    "#275f83",
    "#fffcee",
    "#6f9bdb",
    "#a17748",
    "#507b86",
  ],
  [
    "#211833",
    "#352546",
    "#fff5ec",
    "#ffcee1",
    "#eec2ff",
    "#a465d2",
    "#f7cf91",
    "#c29ee7",
  ],
];
const serif = 'Georgia, "Songti SC", "Noto Serif CJK SC", SimSun, serif';
const pad = (v) => String(v).padStart(2, "0");
function rand(i) {
  const x = Math.sin(12.9898 * i + 1.23) * 43758.5453;
  return x - Math.floor(x);
}

function garden(g, colors, n) {
  const [sky, paper, , , highlight, petal, gold, green] = colors;
  const fill = g.createLinearGradient(50, 0, 190, 750);
  fill.addColorStop(0, sky);
  fill.addColorStop(0.75, paper);
  fill.addColorStop(1, paper);
  g.fillStyle = fill;
  g.fillRect(0, 0, 1080, 1440);
  function disc(x, y, r, c) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  }
  function glint(x, y, r) {
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    g.fillStyle = "#fffbe3";
    g.fill(
      new Path2D(
        "M0 -1 Q.07 -.1 .7 0 Q.07 .07 0 1 Q-.07 .07 -.7 0 Q-.07 -.1 0 -1",
      ),
    );
    g.restore();
  }
  const halo = g.createRadialGradient(734, 204, 22, 734, 204, 316);
  halo.addColorStop(0, "#fffdebce");
  halo.addColorStop(1, "#fffdeb00");
  disc(734, 204, 316, halo);
  disc(734, 204, 114, "#fffad7a0");
  for (let i = 0; i < 75; i++) {
    const x = 45 + rand(i + n) * 990,
      y = 50 + rand(i + 92) * 454;
    if (i % 7 === 0) glint(x, y, 9 + rand(i * 3) * 12);
    else disc(x, y, 1 + rand(2 * i) * 4, i % 2 ? "#fffbe1c4" : gold + "6b");
  }
  function sprig(x, y, scale, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(scale, scale);
    g.strokeStyle = green + "95";
    g.lineWidth = 3;
    g.stroke(new Path2D("M0 0 Q-100 -120 0 -300"));
    for (let i = 0; i < 6; i++) {
      g.save();
      const t = 0.18 + i * 0.125;
      g.translate(-200 * t * (1 - t), -240 * t - 60 * t * t);
      g.rotate(-0.46 + 0.8 * t);
      g.scale(i % 2 ? 1 : -1, 1);
      g.fillStyle = green + (i % 2 ? "5a" : "38");
      const leaf = new Path2D("M0 0 Q80 -11 86 -93 Q7 -72 0 0");
      g.fill(leaf);
      g.strokeStyle = gold + "8a";
      g.lineWidth = 1.3;
      g.stroke(leaf);
      g.stroke(new Path2D("M0 0 L86 -93"));
      g.restore();
    }
    g.restore();
  }
  sprig(1090, 480, 1.5, -0.25);
  sprig(15, 461, 1.5, 0.88);
  sprig(500, 470, 0.98, 1);
  sprig(245, 390, 0.88, -0.28);
  function blossom(x, y, s, tilt, count) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(s, s * 0.87);
    const blade = new Path2D(
      "M0 0 C-30 -17 -76 -82 -43 -131 Q-32 -153 -4 -140 Q19 -163 42 -136 C72 -99 50 -31 0 0",
    );
    for (let j = 0; j < 2; j++) {
      g.rotate(0.24);
      g.scale(j ? 0.68 : 1, j ? 0.68 : 1);
      const tint = g.createLinearGradient(0, -150, 0, -3);
      tint.addColorStop(0, highlight + "ef");
      tint.addColorStop(0.54, petal + "d9");
      tint.addColorStop(1, highlight);
      for (let k = 0; k < count; k++) {
        g.rotate((Math.PI * 2) / count);
        g.save();
        g.scale(1, 0.87 + 0.15 * rand(k + 4));
        g.fillStyle = tint;
        g.fill(blade);
        g.lineWidth = 1.8;
        g.strokeStyle = "#fffaf3bb";
        g.stroke(blade);
        g.lineWidth = 1;
        g.strokeStyle = highlight + "aa";
        for (let a = -2; a <= 2; a++) {
          g.beginPath();
          g.moveTo(0, -8);
          g.quadraticCurveTo(a * 20, -74, a * 13, -116);
          g.stroke();
        }
        g.restore();
      }
    }
    disc(0, 0, 39, gold);
    for (let k = 0; k < 32; k++) {
      g.rotate(2.4);
      const r = 25 + rand(k + 3) * 26;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, r);
      g.strokeStyle = "#fff3c9aa";
      g.stroke();
      disc(0, r, 4, "#ffedac");
    }
    disc(0, 0, 17, "#ffdda1");
    g.restore();
  }
  blossom(1000, 268, 1.23, 0.43, 8);
  blossom(120, 394, 1.08, 0.3, 9);
  blossom(350, 277, 1.37, -0.24, 8 + (n % 3));
  blossom(802, 411, 0.82, 0.12, 9);
  blossom(552, 413, 0.53, 0.1, 7);
  const mist = g.createLinearGradient(0, 335, 0, 566);
  mist.addColorStop(0, paper + "00");
  mist.addColorStop(1, paper);
  g.fillStyle = mist;
  g.fillRect(0, 335, 1080, 234);
  g.strokeStyle = gold + "aa";
  g.lineWidth = 2;
  g.strokeRect(35, 35, 1010, 1370);
  g.strokeStyle = gold + "60";
  g.lineWidth = 1;
  g.strokeRect(46, 46, 988, 1348);
  for (const x of [35, 1045]) for (const y of [35, 1405]) glint(x, y, 18);
}
export function wrapNote(text, measure, max) {
  const lines = [];
  let line = "";
  for (const ch of text) {
    if (
      line &&
      measure(line + ch) > max &&
      !/[，。？、！；：」”）》…]/.test(ch)
    ) {
      const tail = /[「“（《]$/.test(line) ? line.slice(-1) : "";
      lines.push(line.slice(0, line.length - tail.length));
      line = tail;
    }
    line += ch;
  }
  if (line) lines.push(line);
  return lines;
}
export function compose(n, [flower, meaning, body], url) {
  const el = (id) => document.getElementById(id);
  const dialog = el("postcard"),
    area = dialog.querySelector(".card-preview"),
    name = el("recipient"),
    status = el("card-tip");
  const manual = el("manual-link"),
    tones = [...dialog.querySelectorAll("[data-tone]")];
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  canvas.setAttribute("aria-label", flower + " · " + meaning + "，明信片预览");
  const g = canvas.getContext("2d");
  const date = new Date();
  area.replaceChildren(canvas);
  let tone = 0;
  name.value = "";
  manual.hidden = true;
  status.textContent = "链接只包含原信，称呼只会写进图片。";
  function draw() {
    const colors = palettes[tone],
      [, , ink, accent, , , gold] = colors;
    tones.forEach((b, i) => b.setAttribute("aria-pressed", String(tone === i)));
    garden(g, colors, n);
    function text(s, x, y, font, color, maxWidth = 865) {
      g.fillStyle = color;
      g.font = font;
      g.fillText(s, x, y, maxWidth);
    }
    text("Lyrain Lab", 92, 116, "italic 45px Georgia", ink);
    text(
      "F L O W E R    P O S T     /     " + pad(n),
      106,
      564,
      "bold 23px Georgia",
      accent,
    );
    text(flower + " · " + meaning, 102, 672, "bold 75px " + serif, ink);
    g.strokeStyle = gold + "91";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(108, 728);
    g.lineTo(970, 728);
    g.stroke();
    const person = name.value.trim();
    if (person) text("致　" + person, 108, 808, "39px " + serif, accent);
    const style = "44px " + serif;
    g.font = style;
    const lines = wrapNote(body, (t) => g.measureText(t).width, 809);
    const start = person ? 897 : 834;
    lines.forEach((line, i) =>
      text(line, 107, start + i * 81, style, ink, 882),
    );
    text("花 庭 来 信", 106, 1304, "bold 36px " + serif, accent);
    text("lyrain.cn / elysia", 107, 1350, "italic 30px Georgia", accent);
    g.save();
    g.translate(857, 1261);
    g.rotate(-0.15);
    g.strokeStyle = accent + "a6";
    g.lineWidth = 2.6;
    for (const r of [96, 85]) {
      g.beginPath();
      g.arc(0, 0, r, 0, 2 * Math.PI);
      g.stroke();
    }
    g.textAlign = "center";
    text("✧", 0, -24, "35px " + serif, accent);
    text(
      date.getFullYear() +
        "." +
        pad(date.getMonth() + 1) +
        "." +
        pad(date.getDate()),
      0,
      13,
      "bold 23px Georgia",
      accent,
    );
    text("LYRAIN", 0, 49, "19px Georgia", accent);
    g.restore();
  }
  draw();
  tones.forEach(
    (b, i) =>
      (b.onclick = () => {
        tone = i;
        draw();
      }),
  );
  name.oninput = draw;
  el("copy-letter").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "已复制「" + flower + "」的原信链接。";
    } catch {
      status.textContent = "请长按或选中下方链接复制。";
      manual.value = url;
      manual.hidden = false;
      manual.focus();
      manual.select();
    }
  };
  el("save-card").onclick = () => {
    canvas.toBlob((blob) => {
      if (!blob) {
        status.textContent = "图片生成失败，请重试。";
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "花庭来信-" + pad(n) + "-" + flower + ".png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }, "image/png");
  };
  dialog.onclose = () => {
    name.value = "";
    area.replaceChildren();
    canvas.width = canvas.height = 0;
    name.oninput = el("save-card").onclick = el("copy-letter").onclick = null;
    for (const b of tones) b.onclick = null;
    dialog.onclose = null;
    el("make-card").focus({ preventScroll: true });
  };
  dialog.showModal();
}
