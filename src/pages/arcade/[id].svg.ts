import { games, type Game } from "@/themes/fuyukawa-kagari/elysia/arcade";

export function getStaticPaths() {
  return games.map((game) => ({ params: { id: game.id }, props: { game } }));
}
const many = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join("");
const dot = (x: number, y: number, r: number, c: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const box = (x: number, y: number, w: number, h: number, c: string, r = 5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`;
const group = (x: number, y: number, inner: string, extra = "") =>
  `<g transform="translate(${x} ${y}) ${extra}">${inner}</g>`;
const text = (x: number, y: number, s: string, size: number, c = "#fff") =>
  `<text x="${x}" y="${y}" font-family="Arial,sans-serif" text-anchor="middle" font-weight="bold" fill="${c}" font-size="${size}">${s}</text>`;
const white = "#fff6df",
  pink = "#ff7292",
  blue = "#59dbe3",
  yellow = "#ffca52",
  dark = "#33284b";
const star =
  '<path d="M0-10Q1 0 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10" fill="#fffddd"/>';
function landscape(id: Game["id"], color: string) {
  let city = many(24, (i) => {
    const h = 24 + ((i * 23) % 47);
    return group(
      i * 18 - 12,
      214 - h,
      box(0, 0, 20, h + 15, color, 1) +
        many(6, (j) =>
          box(3 + (j % 2) * 9, 6 + Math.floor(j / 2) * 10, 4, 6, white, 1),
        ),
    );
  });
  const clouds = many(5, (i) =>
    group(
      i * 108 - 30,
      77 + ((i * 47) % 108),
      '<path d="M-54 8Q-43-9-30 0Q-19-40 9-18Q19-9 16-4Q36-17 46 0L64 8" fill="#fff"/>',
    ),
  );
  const hills = `<path d="M-10 153L49 97L134 163L248 113L276 133L354 74L423 161V240H-10Z" fill="${color}" opacity=".44"/><path d="M0 162Q53 121 160 170T416 149V240H0" fill="${color}" opacity=".72"/>`;
  const forest = many(18, (i) =>
    group(
      i * 24 - 3,
      205,
      `<path fill="#13243a" d="M0 8V-4H-18L-9-20H-15L-5-35H-11L0-56L11-35H5L15-20H9L18-4H3V8"/>`,
      `scale(${0.4 + ((i * 31) % 9) / 7})`,
    ),
  );
  if (["fire", "teyvat", "bird", "kano", "bridge", "flappy"].includes(id))
    return `${dot(309, 65, 45, "#fff4d480")}${dot(309, 65, 35, "#fff6cb")}<g opacity=".46" class="drift">${clouds}</g>${hills}${id === "fire" ? forest : id === "kano" ? `<g opacity=".45">${city}</g>` : ""}`;
  return `<g fill="none" stroke="white" opacity=".18">${many(8, (i) => `<ellipse cx="205" cy="104" rx="${90 + i * 17}" ry="${55 + i * 14}" transform="rotate(-16 200 104)"/>`)}</g>`;
}
function picture(id: Game["id"]) {
  switch (id) {
    case "rhythm": {
      const pads = ["#6de0fd", "#fc91b4", "#ae99ff", "#85efd0"];
      return `<path d="M-10 182L160 0H240L420 182" fill="#2a1749" opacity=".68"/>
      ${many(5, (i) => `<path stroke="#dbf9ff" opacity=".6" stroke-width="2" d="M${160 + i * 20} 0L${i * 100} 182"/>`)}
      <g class="fall">${many(8, (i) => {
        const y = ((i * 53) % 134) - 25;
        const j = i % 4;
        return group(
          200 + (j - 1.5) * (20 + 0.44 * y),
          y,
          box(-13 - y * 0.1, 0, 26 + y * 0.2, 7, pads[j], 3) +
            box(-10 - y * 0.1, 0, 20 + y * 0.2, 2, white, 1),
        );
      })}</g>
      <path d="M0 160H400" stroke="#fff4de" stroke-width="3"/>
      ${many(4, (i) =>
        group(
          73 + i * 84,
          145,
          `<g class="pop" style="animation-delay:-${i * 0.35}s">
        <path d="M-37 10Q-33-15-17-24Q-5-29 3-42Q24-28 32-10Q55 30 0 29Q-41 27-37 10Z" fill="${pads[i]}" stroke="#4e2e75" stroke-width="4"/>
        <path d="M-27-5Q-23-16-14-17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        ${dot(-11, 1, 4, dark) + dot(11, 1, 4, dark) + dot(-18, 8, 3, white) + dot(18, 8, 3, white)}
        <path d="M-5 7Q0 14 5 7" stroke="#472658" stroke-width="3" fill="none"/></g>`,
        ),
      )}
      <g class="float">${group(87, 61, text(0, 0, "♫", 43), "rotate(-17)") + group(285, 85, text(0, 0, "♪", 45, yellow), "rotate(20)")}</g>`;
    }
    case "teyvat": {
      const island = `<path d="M-54 0H53L36 23L14 26L4 53L-22 27H-33Z" fill="#4d5763"/>
      <path d="M-54 0H1L4 53L-22 27H-33Z" fill="#707e7a"/>
      <path d="M-57-6L-42-15H38L56-7V4H-57Z" fill="#72ba68"/>
      <path d="M-54-5H54" stroke="#dded83" stroke-width="6"/>`;
      return `${group(58, 125, island, "scale(.68)") + group(350, 104, island, "scale(.52)")}
      <g class="drift"><path fill="none" stroke="#ffffe9" stroke-width="3" d="M12 54Q144 91 140 50Q137 25 117 42M240 97Q278 57 369 55"/></g>
      ${group(205, 168, island, "scale(1.45 1.25)")}
      <g class="float">
      <path d="M140 125Q129 93 162 73L120 41Q146 29 177 65Q200 53 226 66Q247 34 273 40L245 76Q288 130 238 138H170Z" fill="#84eed2" stroke="#246b7d" stroke-width="4"/>
      <path d="M153 118Q199 147 250 114Q234 140 174 132Z" fill="#3ab9a3"/>
      <path d="M164 84Q178 68 190 72" stroke="#f7ffef" stroke-width="7" stroke-linecap="round" fill="none"/>
      ${box(175, 94, 8, 18, dark) + box(216, 94, 8, 18, dark)}
      <path d="M202 60Q172 54 176 26Q204 31 202 60Q202 23 232 17Q233 45 202 60" fill="#c6ef66" stroke="#407954" stroke-width="3"/></g>`;
    }
    case "endfield":
      return `<g opacity=".39" stroke="#fcd865" fill="none">${many(13, (i) => `<path d="M${i * 36} 0L${i * 36 - 55} 210M0 ${i * 24}H400"/>`)}</g>
      <path d="M65 189L126 22H341L281 189Z" fill="#282b3d" stroke="#fdc847" stroke-width="3"/>
      ${many(8, (i) => box(125 + i * 19, 176, 12, 6, yellow, 1))}
      <g class="float">${box(144, 66, 112, 80, "#9f7160", 21) + box(144, 57, 112, 80, "#ffdf54", 21) + box(153, 72, 94, 47, "#202634", 14) + box(175, 86, 10, 21, blue) + box(216, 86, 10, 21, blue) + box(130, 81, 14, 34, white) + box(256, 81, 14, 34, white) + box(195, 30, 7, 31, white) + dot(199, 32, 10, yellow)}
      <path d="M178 144L164 161M223 144L237 161" stroke="white" stroke-width="8"/></g>
      ${group(93, 96, box(-14, -14, 28, 28, yellow, 2), "rotate(25)") + group(313, 126, box(-13, -13, 26, 26, blue, 2), "rotate(-16)")}`;
    case "animedle":
      return `${dot(256, 69, 45, "#fff0bf")}
      <path fill="#45305f" d="M0 167L60 120L128 153L196 102L234 136L301 109L400 147V222H0"/>
      ${many(21, (i) => {
        const h = 24 + ((i * 23) % 48);
        return group(
          20 * i,
          210 - h,
          box(0, 0, 20, h, "#292447", 0) + box(5, 5, 6, 9, yellow, 0),
        );
      })}
      <g transform="rotate(-9 200 101)">${box(126, 75, 148, 90, dark, 8) + box(126, 75, 148, 19, white, 1)}
      ${many(5, (i) => `<path d="M${126 + 30 * i} 75h15l11 19h-15Z" fill="#302946"/>`)}
      <g class="clap">${box(126, 53, 148, 20, white, 2)}${many(5, (i) => `<path d="M${139 + 30 * i} 53h14l-10 20h-14Z" fill="#302946"/>`)}</g>
      ${text(200, 150, "?", 58, "#ffdf8b") + dot(142, 128, 4, pink) + dot(258, 128, 4, pink)}</g>
      <g class="drift"><path stroke="#fffd" stroke-width="3" d="M12 50H130M278 99H342M5 104H56"/></g>`;
    case "flandre":
      return `${dot(214, 99, 87, "#ffebc7")}
      <path fill="#743358" d="M0 140L108 91L156 124L256 98L324 75L400 117V220H0"/>
      <path fill="#36213f" d="M0 171L110 118L210 186L339 111L400 155V222H0"/>
      <path d="M189 210L202 119L219 119L251 210" fill="#f5abb0"/>
      <path d="M140 188L151 47H171L160 188M247 188L239 47H259L268 188" fill="#bc2949" stroke="#4b2542" stroke-width="3"/>
      <path d="M111 86H297M90 43Q187 65 315 43" stroke="#9b1c42" stroke-width="14" fill="none"/>
      <path d="M77 31Q202 53 329 31L318 43Q187 65 90 43Z" fill="#301f45"/>
      ${group(204, 99, box(-22, -27, 44, 53, "#552949", 3) + text(0, 14, "?", 37, "#ffe6aa"))}
      <g class="drift">${many(23, (i) => group((i * 97) % 382, (i * 43) % 201, `<path d="M0 0Q2-12 10-8Q12-1 0 0" fill="#ffc2db"/>`, `rotate(${i * 33})`))}</g>`;
    case "toho":
      return `<g class="vortex">${many(7, (i) =>
        group(
          200,
          91,
          many(10, (k) =>
            group(
              0,
              0,
              dot(18 + k * 13, 0, 3 + 0.46 * k, i % 2 ? pink : blue) +
                dot(18 + k * 13, 0, 1 + k * 0.19, white),
              `rotate(${k * 6})`,
            ),
          ),
          `rotate(${(i * 360) / 7})`,
        ),
      )}</g>
      <g class="float">${group(200, 171, `<path d="M0-29L23 12L0 6L-23 12Z" fill="#fdf2ff" stroke="#492378" stroke-width="3"/>${dot(0, 0, 5, pink)}`)}</g>`;
    case "kano":
      return `<g class="drift">${many(16, (i) => group(i * 28 - 14, 150, box(0, -((i * 33) % 45), 12, 48 + ((i * 33) % 45), "#fff7", 6)))}</g>
  <g class="float"><g transform="rotate(-13 200 105)">
  <path d="M123 117V95A77 77 0 0 1 277 95V117" stroke="#712859" stroke-width="24" fill="none"/>
  <path d="M123 113V95A77 77 0 0 1 277 95V113" stroke="#ffe7dd" stroke-width="17" fill="none"/>
  <path d="M135 62Q191-12 255 42" fill="none" stroke="white" stroke-width="5"/>
  ${many(2, (i) => group(i ? 274 : 126, 116, box(-20, -23, 33, 60, "#9f3567", 15) + box(-9, -27, 29, 66, "#722753", 14) + box(-14, -31, 30, 63, pink, 13) + box(-12, -29, 18, 55, "#ffbbbf", 9) + dot(-3, -4, 6, white), i ? "scale(-1 1)" : ""))}
  <g class="pop"><path d="M173 147V85L230 73V132" fill="none" stroke="#8b3158" stroke-width="13"/>
  <path d="M173 143V81L230 69V128" fill="none" stroke="#ffdc77" stroke-width="12"/>
  ${[
    [159, 143],
    [216, 130],
  ]
    .map(([x, y]) =>
      group(
        x,
        y,
        box(-19, -10, 39, 31, "#9f3567", 14) +
          box(-19, -14, 39, 29, "#ffe691", 14) +
          box(-12, -11, 16, 6, "white", 4),
        "rotate(-12)",
      ),
    )
    .join("")}</g></g></g>
  ${group(55, 92, text(0, 0, "♫", 38), "rotate(-23)") + group(329, 150, text(0, 0, "♪", 40), "rotate(19)")}`;
    case "bird":
      return `<g class="drift" fill="#fff6ce"><path d="M-10 98H94V102H-10M65 115H153V119H65M267 53H407V58H267"/></g>
  <g class="float">${group(111, 26, '<path d="M0 18L196 62L24 158L53 93Z" fill="#fff4e0"/><path d="M0 18L53 93L196 62Z" fill="#f7adb1"/><path d="M53 93L24 158L196 62Z" fill="#fffbe7"/><path d="M53 93L95 128L196 62Z" fill="#d1668d"/><path d="M53 93L79 153L196 62Z" fill="#ed8ba0"/>', "rotate(-12 98 80)")}</g>`;
    case "fire":
      return `${box(0, 183, 400, 32, "#172838", 0)}<ellipse cx="200" cy="173" rx="103" ry="16" fill="#ffa264" opacity=".22"/>
  ${group(194, 170, box(-55, -9, 119, 17, "#512e40", 8) + dot(52, 0, 9, "#c67046"), "rotate(-9)") + group(199, 173, box(-55, -9, 113, 17, "#7f3c37", 8) + dot(-47, 0, 9, "#ffc379"), "rotate(10)")}
  <g class="pop"><path d="M202 165Q128 160 165 85Q177 118 187 99Q208 67 198 25Q238 59 231 107L247 88Q261 157 202 165" fill="#ff673d"/><path d="M201 163Q165 158 185 116Q208 122 211 74Q247 169 201 163" fill="#ffcc45"/><path d="M202 163Q187 156 209 122Q221 155 202 163" fill="#fff8ab"/></g>`;
    case "2048":
      return group(
        200,
        106,
        box(-129, -74, 258, 148, "#885037", 13) +
          many(8, (i) =>
            group(
              (i % 4) * 62 - 121,
              Math.floor(i / 4) * 65 - 61,
              box(
                0,
                0,
                56,
                57,
                [white, "#ffc254", "#ff975b", "#e44e45"][i % 4],
                7,
              ) +
                text(
                  28,
                  36,
                  ["2", "4", "16", "32", "4", "8", "16", "64"][i],
                  25,
                  i % 4 > 1 ? "white" : "#854637",
                ),
            ),
          ),
        "rotate(-6)",
      );
    case "h1":
      return (
        box(118, 21, 164, 164, dark, 14) +
        many(16, (i) => {
          const c = [1, 2, 1, 0, 2, 0, 1, 2, 0, 1, 2, 2, 1, 0, 2, 1][i];
          const fill = ["#544a65", pink, blue][c];
          return group(
            (i % 4) * 38 + 143,
            Math.floor(i / 4) * 38 + 46,
            `<g class="${i === 5 ? "pop" : ""}">${box(-16, -16, 32, 32, fill, 4)}</g>`,
          );
        })
      );
    case "liferestart": {
      return `${dot(200, 94, 70, "#fff3d466")}${dot(200, 94, 60, "#fff7e2")}
  <g class="pop">
    <path d="M143 94A57 57 0 0 1 234 51" fill="none" stroke="${pink}" stroke-width="7" stroke-linecap="round"/>
    <path d="M240 44L247 61L229 59Z" fill="${pink}"/>
    <path d="M257 94A57 57 0 0 1 166 137" fill="none" stroke="${yellow}" stroke-width="7" stroke-linecap="round"/>
    <path d="M160 144L153 127L171 129Z" fill="${yellow}"/>
  </g>
  <g class="float">
    <circle cx="200" cy="95" r="35" fill="#ffe1c2" stroke="#e8a273" stroke-width="3"/>
    <path d="M184 68Q200 50 214 66Q203 62 198 73" fill="#8a5a44"/>
    ${dot(187, 93, 4.4, "#4a3038") + dot(213, 93, 4.4, "#4a3038")}
    ${dot(176, 104, 6, "#ff9db0") + dot(224, 104, 6, "#ff9db0")}
    <path d="M193 109Q200 116 207 109" fill="none" stroke="#a04a52" stroke-width="3.4" stroke-linecap="round"/>
  </g>
  <g class="float">
    ${box(146, 164, 108, 27, "#fff8ea", 13.5) + box(146, 164, 108, 27, "none", 13.5).replace("<rect", `<rect stroke="${pink}" stroke-width="3"`)}
    ${text(200, 183, "立即重开", 16, "#d94a70")}
  </g>
  ${group(92, 62, text(0, 0, "✦", 20, white)) + group(318, 76, text(0, 0, "✦", 24, "#ffe08a")) + group(300, 150, text(0, 0, "✧", 17, white))}`;
    }
    case "trust":
      return `${[0, 1].map((i) => group(i ? 248 : 152, 105, box(-37, 21, 74, 58, i ? dark : "#cd485a", 17) + dot(0, -7, 40, white) + dot(-13, -5, 4, dark) + dot(13, -5, 4, dark) + (i ? box(-52, -40, 104, 9, dark) + box(-34, -69, 68, 33, dark) : box(-45, -44, 90, 16, "#de3842", 8) + dot(0, -47, 29, "#de3842")))).join("")}<g class="float">${text(200, 63, "♥", 33, "#fff8cc")}</g>`;
    case "net":
    case "bridge":
      return `<path d="M73 102H143V44H255V158H143V102H255H327" stroke="#282c53" stroke-width="13" fill="none"/><path d="M73 102H143V44H255V158H143V102H255H327" stroke="#fff2d7" stroke-width="5" fill="none" class="wire"/>${[
        [73, 102],
        [143, 44],
        [255, 44],
        [255, 158],
        [143, 158],
        [143, 102],
        [255, 102],
        [327, 102],
      ]
        .map(
          ([x, y], i) =>
            dot(x, y + 4, 19, dark) +
            dot(x, y, 18, id === "net" ? blue : white) +
            (id === "net"
              ? dot(x, y, 9, i === 5 ? pink : dark)
              : text(x, y + 6, String([1, 2, 2, 2, 2, 4, 4, 1][i]), 18, dark)),
        )
        .join("")}`;
    case "ztype":
      return `<g class="float">${text(107, 79, "ORBIT", 20, white) + text(249, 52, "STELLAR", 24, blue) + text(289, 110, "MOON", 18, "#ffbcdc")}</g>
   <path d="M200 188L154 163L200 110L246 163Z" fill="white"/><path d="M200 188L154 163L191 154L200 110L213 154L246 163Z" fill="#fa6799"/>${dot(196, 75, 4, yellow) + dot(176, 57, 3, yellow)}`;
    case "candy":
      return many(3, (i) =>
        group(
          101 + i * 96,
          94 + (i % 2) * 28,
          `<g class="float"><path d="M-50-31L0 0L-50 31L-44 0ZM50-31L0 0L50 31L44 0Z" fill="#fff4db"/>${dot(0, 0, 35, dark) + dot(0, 0, 31, [blue, pink, yellow][i])}<path d="M-19-23Q0-27-6 1T11 28L21 20Q3 20 12-8T-5-30" fill="white"/></g>`,
          `rotate(${i * 28 - 30})`,
        ),
      );
    case "solo":
      return many(9, (i) =>
        group(
          145 + (i % 3) * 55,
          50 + Math.floor(i / 3) * 55,
          box(-25, -25, 51, 51, i === 4 ? dark : white, 6) +
            text(
              0,
              10,
              String([8, 1, 6, 3, 5, 7, 4, 9, 2][i]),
              28,
              i === 4 ? white : dark,
            ),
        ),
      );
    case "flappy": {
      const cloud = (x: number, y: number, s: number) =>
        group(
          x,
          y,
          '<path d="M-42 10Q-34-6-20 0Q-12-24 8-16Q26-22 30-4Q46-6 48 10Z" fill="#fff"/>',
          `scale(${s})`,
        );
      return `<g class="drift">${cloud(72, 58, 0.8) + cloud(322, 46, 0.62) + cloud(212, 176, 0.55)}</g>
  ${box(300, 0, 44, 76, "#73bf2e", 4) + box(292, 68, 60, 20, "#73bf2e", 5) + box(308, 0, 7, 76, "#a8e05f", 2)}
  ${box(62, 156, 44, 60, "#73bf2e", 4) + box(54, 144, 60, 20, "#73bf2e", 5) + box(70, 156, 7, 60, "#a8e05f", 2)}
  <g class="float"><ellipse cx="200" cy="107" rx="34" ry="29" fill="#ffd93d"/>
  <path d="M171 107Q186 118 203 113Q190 126 172 119Z" fill="#f0b429"/>
  <ellipse cx="206" cy="111" rx="17" ry="11" fill="#ffe9a3"/>
  ${dot(218, 95, 10, white) + dot(221, 96, 4, dark)}
  <path d="M163 102L141 110L163 118Z" fill="#ff7c3f"/>
  <path d="M202 137Q214 143 222 136" stroke="#d7921a" stroke-width="3" fill="none"/></g>`;
    }
    case "adx": {
      const lanes = [
        "#ff7eb6",
        "#ffb45e",
        "#ffe066",
        "#8ce99a",
        "#5fe3d0",
        "#74c0fc",
        "#a58bff",
        "#ff9ad5",
      ];
      const cx = 200,
        cy = 103;
      const at = (k: number, r: number): [number, number] => {
        const a = -Math.PI / 2 + (k * Math.PI) / 4;
        return [
          Math.round((cx + Math.cos(a) * r) * 10) / 10,
          Math.round((cy + Math.sin(a) * r) * 10) / 10,
        ];
      };
      const gem = (k: number, r: number, size: number, fill: string) => {
        const [x, y] = at(k, r);
        return group(
          x,
          y,
          `<rect x="${-size}" y="${-size}" width="${size * 2}" height="${size * 2}" rx="${size * 0.42}" fill="${fill}" stroke="#fff" stroke-width="2.2" transform="rotate(45)"/>`,
        );
      };
      const pad = (k: number) => {
        const [x, y] = at(k, 67);
        return `<circle cx="${x}" cy="${y}" r="12.5" fill="${lanes[k]}" opacity=".3"/><circle cx="${x}" cy="${y}" r="12.5" fill="none" stroke="${lanes[k]}" stroke-width="3.2"/>${dot(x, y, 3.4, lanes[k])}`;
      };
      const [sx, sy] = at(2, 67);
      const [ex, ey] = at(4, 67);
      const [hx, hy] = at(5, 67);
      const [ix, iy] = [
        Math.round((cx + 31) * 10) / 10,
        Math.round((cy + 12) * 10) / 10,
      ];
      return `<path d="M0 168Q100 142 200 160T400 150V210H0Z" fill="#120a2e" opacity=".5"/>
  <g opacity=".34" fill="none" stroke="#fff">${many(3, (i) => `<circle cx="${cx}" cy="${cy}" r="${87 + i * 16}" stroke-dasharray="${i % 2 ? "2 9" : "20 13"}" opacity="${0.6 - i * 0.14}"/>`)}</g>
  <g class="float">
    <path d="M${hx} ${hy}L${ix} ${iy}" stroke="${lanes[5]}" stroke-width="10" stroke-linecap="round" opacity=".5"/>
    ${many(8, (i) => pad(i))}
    <circle cx="${cx}" cy="${cy}" r="57" fill="#1a0f3d" opacity=".55"/>
    <circle cx="${cx}" cy="${cy}" r="57" fill="none" stroke="#fff6ef" stroke-width="4"/>
    <circle cx="${cx}" cy="${cy}" r="45" fill="none" stroke="#fff" stroke-width="1.4" opacity=".2"/>
    <g class="pop"><path d="M${sx} ${sy}A67 67 0 0 1 ${ex} ${ey}" fill="none" stroke="${yellow}" stroke-width="8.5" stroke-linecap="round" opacity=".9"/></g>
    ${many(5, (i) => {
      const a = -Math.PI / 2 + ((2.1 + i * 0.42) * Math.PI) / 4;
      return dot(
        Math.round((cx + Math.cos(a) * 67) * 10) / 10,
        Math.round((cy + Math.sin(a) * 67) * 10) / 10,
        2.6,
        "#fff8d6",
      );
    })}
    ${group(ix, iy, `<rect x="-8" y="-8" width="16" height="16" rx="3.6" fill="${lanes[5]}" stroke="#fff" stroke-width="2.2" transform="rotate(45)"/>`)}
    ${gem(7, 67, 9.5, yellow)}
    ${group(ex, ey, `<path d="M0-14L4.2-4.4L14-4L6.2 2.4L8.7 12.2L0 6.8L-8.7 12.2L-6.2 2.4L-14-4L-4.2-4.4Z" fill="${yellow}" stroke="#fff8d6" stroke-width="2" transform="rotate(18)"/>`)}
    ${group(171, 88, `<rect x="-7" y="-7" width="14" height="14" rx="3.4" fill="#fff4fb" stroke="${lanes[0]}" stroke-width="2.2" transform="rotate(45)"/>` + dot(0, 0, 2.8, lanes[0]), "rotate(0)")}
    ${group(229, 96, `<rect x="-7" y="-7" width="14" height="14" rx="3.4" fill="#fff4fb" stroke="${lanes[4]}" stroke-width="2.2" transform="rotate(45)"/>` + dot(0, 0, 2.8, lanes[4]))}
    ${group(213, 128, `<rect x="-6.4" y="-6.4" width="12.8" height="12.8" rx="3" fill="#fff4fb" stroke="${lanes[6]}" stroke-width="2.2" transform="rotate(45)"/>` + dot(0, 0, 2.5, lanes[6]))}
    <g opacity=".9">${text(cx, cy + 7, "ADX", 19, "#fff4e4")}</g>
  </g>
  <g class="drift" opacity=".8">${group(58, 48, text(0, 0, "♪", 26, lanes[2]), "rotate(-16)") + group(343, 62, text(0, 0, "♫", 27, lanes[4]), "rotate(14)") + group(320, 166, text(0, 0, "♪", 21, "#fff4fb"), "rotate(12)")}</g>`;
    }
    default:
      return `<g class="float">${box(150, 79, 100, 62, white, 16) + dot(176, 100, 7, pink) + dot(224, 100, 7, pink) + box(184, 114, 32, 7, dark, 3) + box(126, 124, 22, 9, white, 4) + box(252, 124, 22, 9, white, 4)}</g>`;
  }
}
export function GET({ props: { game } }: { props: { game: Game } }) {
  const [a, b, c] = game.colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 210" width="800" height="420">
 <style>
 @keyframes drift{to{transform:translateX(14px)}}
 @keyframes hover{to{transform:translateY(-11px) rotate(4deg)}}
 @keyframes pulse{to{transform:scale(.88,1.09)}}
 @keyframes swing{from{transform:rotate(-21deg)}to{transform:rotate(21deg)}}
 @keyframes beatfall{to{transform:translateY(34px)}}
 @keyframes slate{from{transform:rotate(-14deg)}to{transform:rotate(0)}}
 @keyframes spiral{to{transform:rotate(360deg)}}
 @keyframes wire{to{stroke-dashoffset:56}}
 @media(prefers-reduced-motion:no-preference){
 #play:target .float,#play:target .pop{transform-box:fill-box;transform-origin:center;animation:hover 1.25s ease-in-out infinite alternate}
 #play:target .pop{animation-name:pulse;animation-duration:.62s}
 #play:target .drift{animation:drift 2.3s ease-in-out infinite alternate}
 #play:target .swing{animation:swing 1.45s ease-in-out infinite alternate;transform-origin:198px 0}
 #play:target .fall{animation:beatfall 1s ease-in-out infinite alternate}
 #play:target .clap{transform-origin:128px 72px;animation:slate .8s ease infinite alternate}
 #play:target .vortex{transform-origin:200px 91px;animation:spiral 16s linear infinite}
 #play:target .wire{animation:wire 1s linear infinite;stroke-dasharray:10 4}
 }
 </style>
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".68" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
 <g id="play"><rect width="400" height="210" fill="url(#sky)"/>
 ${landscape(game.id, a)}
 <g opacity=".72">${many(35, (i) => dot((i * 113) % 400, (i * i * 17) % 210, (i % 3) * 0.6 + 0.4, "white"))}</g>
 ${picture(game.id)}
 <g class="float">${many(8, (i) => group(i % 2 ? 28 + ((i * 37) % 77) : 286 + ((i * 43) % 100), 24 + ((i * 53) % 173), star, `scale(${0.4 + (i % 4) * 0.27})`))}</g>
 </g></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
