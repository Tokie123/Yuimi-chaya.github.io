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
  if (
    [
      "fire",
      "trimps",
      "tower",
      "bird",
      "frog",
      "kano",
      "bridge",
      "garden",
    ].includes(id)
  )
    return `${dot(309, 65, 45, "#fff4d480")}${dot(309, 65, 35, "#fff6cb")}<g opacity=".46" class="drift">${clouds}</g>${hills}${["fire", "trimps"].includes(id) ? forest : ["tower", "kano"].includes(id) ? `<g opacity=".45">${city}</g>` : ""}`;
  return `<g fill="none" stroke="white" opacity=".18">${many(8, (i) => `<ellipse cx="205" cy="104" rx="${90 + i * 17}" ry="${55 + i * 14}" transform="rotate(-16 200 104)"/>`)}</g>`;
}
function picture(id: Game["id"]) {
  switch (id) {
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
    case "tower": {
      const floor = (y: number, c: string) =>
        group(
          146,
          y,
          box(0, 0, 106, 37, c, 2) +
            box(-6, 0, 118, 6, "#493652", 2) +
            many(
              4,
              (i) =>
                box(7 + 24 * i, 10, 17, 21, "#563553", 2) +
                box(9 + 24 * i, 12, 13, 12, white, 1),
            ),
        );
      return `<path stroke="#554266" stroke-width="3" d="M198-10V32L146 60H252L198 32" fill="none" class="swing"/><g class="swing">${floor(57, "#ffc652")}</g>${floor(109, "#f58866") + floor(146, "#ffcd76") + floor(183, "#65baa9")}`;
    }
    case "bird":
      return `<g class="drift" fill="#fff6ce"><path d="M-10 98H94V102H-10M65 115H153V119H65M267 53H407V58H267"/></g>
  <g class="float">${group(111, 26, '<path d="M0 18L196 62L24 158L53 93Z" fill="#fff4e0"/><path d="M0 18L53 93L196 62Z" fill="#f7adb1"/><path d="M53 93L24 158L196 62Z" fill="#fffbe7"/><path d="M53 93L95 128L196 62Z" fill="#d1668d"/><path d="M53 93L79 153L196 62Z" fill="#ed8ba0"/>', "rotate(-12 98 80)")}</g>`;
    case "fire":
      return `${box(0, 183, 400, 32, "#172838", 0)}<ellipse cx="200" cy="173" rx="103" ry="16" fill="#ffa264" opacity=".22"/>
  ${group(194, 170, box(-55, -9, 119, 17, "#512e40", 8) + dot(52, 0, 9, "#c67046"), "rotate(-9)") + group(199, 173, box(-55, -9, 113, 17, "#7f3c37", 8) + dot(-47, 0, 9, "#ffc379"), "rotate(10)")}
  <g class="pop"><path d="M202 165Q128 160 165 85Q177 118 187 99Q208 67 198 25Q238 59 231 107L247 88Q261 157 202 165" fill="#ff673d"/><path d="M201 163Q165 158 185 116Q208 122 211 74Q247 169 201 163" fill="#ffcc45"/><path d="M202 163Q187 156 209 122Q221 155 202 163" fill="#fff8ab"/></g>`;
    case "song":
      return `${box(55, 29, 290, 155, white, 14)}${many(72, (i) => box(63 + (i % 12) * 23, 37 + Math.floor(i / 12) * 23, 20, 20, [24, 13, 26, 39, 40, 53, 42, 31, 20, 9, 22, 35].includes(i) ? ["#fb6994", "#ffa042", "#a792ec", "#43c7b4"][i % 4] : "#dbd5e6", 4))}
  <g class="scan">${box(64, 29, 4, 155, "#464372", 2)}</g>`;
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
    case "n0":
      return (
        box(118, 21, 164, 164, dark, 14) +
        many(16, (i) => {
          const c = [1, 2, 1, 0, 2, 0, 1, 2, 0, 1, 2, 2, 1, 0, 2, 1][i];
          const fill = ["#544a65", pink, blue][c];
          return group(
            (i % 4) * 38 + 143,
            Math.floor(i / 4) * 38 + 46,
            `<g class="${i === 5 ? "pop" : ""}">${id === "n0" ? dot(0, 0, 16, fill) + (c === 2 ? text(0, 6, String((i % 3) + 1), 17) : "") : box(-16, -16, 32, 32, fill, 4)}</g>`,
          );
        })
      );
    case "frog":
      return `${many(6, (i) => group(i * 81, 155 + ((i * 7) % 20), '<ellipse rx="45" ry="15" fill="#47a85a"/><ellipse rx="46" ry="13" fill="#93dc5d" cy="-4"/>'))}
    <g class="float">${dot(200, 122, 44, "#39984e") + dot(200, 126, 32, "#fff396") + box(133, 63, 134, 76, "#80ce46", 38) + [166, 234].map((x) => dot(x, 63, 30, "#7dcc42") + dot(x, 63, 21, white) + dot(x, 63, 12, dark) + dot(x + 3, 58, 4, "white") + dot(x, 108, 9, pink)).join("")}<path d="M181 104Q200 124 219 104" stroke="#384239" stroke-width="5" fill="none"/></g>`;
    case "patatap":
      return `<g class="pop">${dot(201, 101, 85, yellow) + dot(201, 101, 63, dark) + dot(201, 101, 31, pink)}</g><g transform="rotate(-24 200 105)">${many(6, (i) => box(54 + i * 52, 89 + (i % 2) * 26, 39, 15, blue, 8))}</g>${star}`;
    case "maze":
      return group(
        201,
        102,
        box(-117, -88, 234, 176, "#262651", 8) +
          '<path stroke="#a69cee" fill="none" stroke-width="11" d="M-89-86V-18H-15V23H-88V63M-55-60H76V26H50V59H-29M-40-60V-18M15-57V-7H43M116 33H81V88"/><g class="float">' +
          dot(16, 16, 15, white) +
          dot(12, 11, 5, "white") +
          "</g>",
        "rotate(-12) scale(1 .88)",
      );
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
    case "garden":
      return (
        box(70, 18, 260, 174, "#733f32", 12) +
        many(15, (i) =>
          group(
            101 + 49 * (i % 5),
            52 + Math.floor(i / 5) * 54,
            box(-23, -24, 45, 46, "#9c5944", 5) +
              (i % 3
                ? '<g class="pop"><path d="M-15-8H15L0 21Z" fill="#ff9022"/><path d="M0-6L-15-16L0-13L8-22L12-11Z" fill="#ace751"/></g>'
                : dot(0, 0, 7, "#593744")),
          ),
        )
      );
    case "candy":
      return many(3, (i) =>
        group(
          101 + i * 96,
          94 + (i % 2) * 28,
          `<g class="float"><path d="M-50-31L0 0L-50 31L-44 0ZM50-31L0 0L50 31L44 0Z" fill="#fff4db"/>${dot(0, 0, 35, dark) + dot(0, 0, 31, [blue, pink, yellow][i])}<path d="M-19-23Q0-27-6 1T11 28L21 20Q3 20 12-8T-5-30" fill="white"/></g>`,
          `rotate(${i * 28 - 30})`,
        ),
      );
    case "clips":
      return many(4, (i) =>
        group(
          100 + i * 65,
          103,
          `<path class="float" d="M-6 26V-33A11 11 0 0 1 16-33V43A18 18 0 0 1-20 43V-40A26 26 0 0 1 32-40V27" stroke="${i % 2 ? white : yellow}" stroke-width="9" fill="none" stroke-linecap="round"/>`,
          "rotate(24)",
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
    case "trimps":
      return `<path d="M65 170L155 46H226L325 170" fill="#ffa743"/><path d="M65 170L155 46L232 170" fill="#ffe697"/><path d="M108 170L155 90L196 170" fill="#50314d"/><g class="drift"><path d="M154 49V15L210 28L154 39" fill="#fa6188"/></g>`;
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
 @keyframes scan{to{transform:translateX(269px)}}
 @keyframes wire{to{stroke-dashoffset:56}}
 @media(prefers-reduced-motion:no-preference){
 #play:target .float,#play:target .pop{transform-box:fill-box;transform-origin:center;animation:hover 1.25s ease-in-out infinite alternate}
 #play:target .pop{animation-name:pulse;animation-duration:.62s}
 #play:target .drift{animation:drift 2.3s ease-in-out infinite alternate}
 #play:target .swing{animation:swing 1.45s ease-in-out infinite alternate;transform-origin:198px 0}
 #play:target .scan{animation:scan 2s linear infinite}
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
