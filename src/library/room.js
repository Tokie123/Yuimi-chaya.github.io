import { coverLight } from "./moments.js";
import { siteImage } from "./art.js";
import { url } from "./sources.js";
const $ = (s) => document.querySelector(s);
export function createRoom(work, read, store) {
  const trigger = $("#room"),
    glow = $("#room-glow");
  let item,
    light = read("ambient", true) !== false,
    generation = 0;
  const colors = new Map();
  async function illuminate() {
    const launch = ++generation;
    work.classList.toggle("lit", light);
    glow.setAttribute("aria-pressed", String(light));
    if (!light || !item?.cover || !work.classList.contains("screening")) return;
    try {
      const src = siteImage(url(item.cover));
      if (!colors.has(src)) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
        img.src = src;
        await img.decode();
        if (generation !== launch) return;
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 32;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 32, 32);
        const palette = coverLight(ctx.getImageData(0, 0, 32, 32).data);
        if (!palette) return;
        if (colors.size >= 30) colors.delete(colors.keys().next().value);
        colors.set(src, palette);
      }
      const [a, b] = colors.get(src);
      work.style.setProperty("--light-left", a);
      work.style.setProperty("--light-right", b);
    } catch {
      /* Missing or cross-origin art retains the rose and violet palette. */
    }
  }
  function show(on) {
    work.classList.toggle("screening", on);
    glow.hidden = !on;
    trigger.setAttribute("aria-pressed", String(on));
    trigger.querySelector("span").textContent = on ? "退出放映室" : "放映室";
    if (on) void illuminate();
    else generation++;
  }
  trigger.onclick = () => show(!work.classList.contains("screening"));
  glow.onclick = () => {
    light = !light;
    store("ambient", light);
    void illuminate();
  };
  return {
    reset(next) {
      item = next;
      show(false);
      trigger.hidden = true;
      work.style.removeProperty("--light-left");
      work.style.removeProperty("--light-right");
    },
    available() {
      trigger.hidden = false;
    },
    exit() {
      if (!work.classList.contains("screening")) return false;
      show(false);
      trigger.focus({ preventScroll: true });
      return true;
    },
  };
}
