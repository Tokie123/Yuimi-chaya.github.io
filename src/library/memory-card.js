import { durationLabel } from "./moments.js";

// Preview and downloaded card share a single high resolution drawing.
export async function drawMemory(card, report) {
  const [year, month] = report.month.split("-");
  const picture = new Image();
  picture.src = "/elysia/" + (Number(month) % 2 ? "B" : "A") + "-card.webp";
  await picture.decode().catch(() => {});
  const ctx = card.getContext("2d");
  ctx.scale(2, 2);
  const ink = "#46273d",
    rose = "#a63d6a",
    muted = "#815f72";
  const rect = (x, y, w, h, r, fill) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  function text(
    label,
    x,
    y,
    px,
    color = ink,
    weight = 500,
    align = "left",
    width = 495,
    face = "system-ui, sans-serif",
  ) {
    ctx.font = weight + " " + px + "px " + face;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    let value = String(label),
      letters = Array.from(value);
    if (ctx.measureText(value).width > width) {
      letters = letters.slice(0, 90);
      while (
        letters.length &&
        ctx.measureText(letters.join("") + "…").width > width
      )
        letters.pop();
      value = letters.join("") + "…";
    }
    ctx.fillText(value, x, y);
  }
  const gradient = ctx.createLinearGradient(0, 0, 500, 665);
  gradient.addColorStop(0, "#ffe6ec");
  gradient.addColorStop(0.6, "#fff9f3");
  gradient.addColorStop(1, "#eedcf6");
  rect(0, 0, 540, 675, 0, gradient);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 540, 275);
  ctx.clip();
  if (picture.naturalWidth)
    ctx.drawImage(
      picture,
      0,
      0,
      540,
      (540 * picture.naturalHeight) / picture.naturalWidth,
    );
  ctx.restore();
  const veil = ctx.createLinearGradient(0, 0, 410, 0);
  veil.addColorStop(0, "#261426e0");
  veil.addColorStop(0.52, "#45203c87");
  veil.addColorStop(1, "#40213500");
  rect(0, 0, 540, 272, 0, veil);
  const fade = ctx.createLinearGradient(0, 186, 0, 275);
  fade.addColorStop(0, "#fff2f400");
  fade.addColorStop(1, "#fff2f4");
  rect(0, 186, 540, 91, 0, fade);
  text("花 庭 书 影    /    月 度 回 忆", 34, 45, 15, "#fff3fa", 600);
  text(month, 31, 128, 81, "#fff9fc", 500, "left", 120, "Georgia,serif");
  text(
    "/  " + year,
    128,
    122,
    22,
    "#ffe5ed",
    500,
    "left",
    120,
    "Georgia,serif",
  );
  text(
    "爱莉的书签",
    34,
    173,
    30,
    "#fff",
    600,
    "left",
    280,
    "'Songti SC',SimSun,serif",
  );
  // Curved paper corners and a narrow ribbon mark the monthly page.
  rect(18, 220, 504, 414, 23, "#fffdfa");
  ctx.beginPath();
  ctx.moveTo(458, 215);
  ctx.lineTo(490, 215);
  ctx.lineTo(490, 272);
  ctx.lineTo(474, 261);
  ctx.lineTo(458, 272);
  ctx.closePath();
  ctx.fillStyle = rose;
  ctx.fill();
  text("✦", 474, 246, 20, "#fff", "500", "center");
  const { books, shows, likes, days, episodes } = report;
  text(
    days.length
      ? "有 " + days.length + " 天，我们在花庭相遇"
      : "留给这个月的第一页",
    43,
    263,
    23,
    ink,
    650,
  );
  const length = new Date(Number(year), Number(month), 0).getDate();
  for (let d = 1; d <= length; d++) {
    const x = 46 + (d - 1) * (448 / (length - 1));
    const on = days.includes(d);
    rect(x - 4, 292 - (on ? 8 : 0), 8, on ? 24 : 8, 4, on ? rose : "#eddde5");
  }
  const totals = [
    ["阅读时长", durationLabel(report.book)],
    ["观影时长", durationLabel(report.anime)],
    ["本月追番", episodes + " 集"],
  ];
  totals.forEach(([label, value], i) => {
    const center = 116 + i * 154;
    text(label, center, 347, 16, muted, 500, "center");
    text(value, center, 381, 22, rose, 700, "center", 147);
  });
  ctx.beginPath();
  ctx.setLineDash([3, 5]);
  ctx.moveTo(42, 407);
  ctx.lineTo(498, 407);
  ctx.strokeStyle = "#dbb7c9";
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [i, [label, items, unit]] of [
    ["读过", books, "本"],
    ["追过", shows, "部"],
    ["心动", likes, "部"],
  ].entries()) {
    const y = 450 + i * 55;
    rect(42, y - 25, 62, 34, 16, i === 1 ? "#f0ebfa" : "#ffedf3");
    text(label, 73, y, 16, i === 1 ? "#6c508d" : rose, 600, "center");
    text(items[0]?.title || "—", 119, y, 18, ink, 600, "left", 298);
    text(items.length + " " + unit, 493, y, 16, muted, 500, "right", 66);
  }
  text(
    books.length || shows.length || likes.length
      ? "故事暂时合上了，书签替你记得。"
      : "等你翻开一本书，或点亮一块银幕。",
    270,
    607,
    16,
    muted,
    500,
    "center",
  );
  text(
    "✦   L Y R A I N    /    " + year + "  ·  " + month + "   ✦",
    270,
    659,
    13,
    rose,
    600,
    "center",
  );
}
