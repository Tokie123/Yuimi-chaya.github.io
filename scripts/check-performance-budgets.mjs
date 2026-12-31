import { readFile, readdir, stat } from "node:fs/promises";
import { excludedPublicMedia } from "./lib/media-publish-policy.mjs";

const distDir = new URL("../dist/", import.meta.url);
const astroDir = new URL("_astro/", distDir);
const failures = [];

const fileBudgets = [
  ["Flower letters HTML", "elysia/index.html", 45000],
  ["Themed watchlists HTML", "library/picks/index.html", 65000],
  ["Cabinet HTML", "collection/index.html", 78_000],
  ["Monthly notebook HTML", "journal/index.html", 45_000],
  ["Weekly edition HTML", "weekly/index.html", 68_000],
  ...["A","B","C","D","E","post"].map(id=>["Handheld art "+id,"features/"+id+".webp",39_000]),
  ["Fuyukawa Blog HTML", "blog/index.html", 155_000],
  ["Fuyukawa Games HTML", "games/index.html", 166_000],
  ["Fuyukawa Works HTML", "projects/index.html", 198_000],
  ["Fuyukawa About HTML", "about/index.html", 149_000],
  ["Fuyukawa Home HTML", "index.html", 100_000],
  ["Navigation HTML with styles", "nav/index.html", 201_000],
  ["Library HTML with styles", "library/index.html", 193_000],
  ["Tall phone wallpaper", "elysia/fast/A-phone.avif", 56000],
  ...["B","D","E"].map(id => ["Tall phone " + id, "elysia/fast/" + id + "-phone.avif", 85000]),
  ["First mobile wallpaper", "elysia/fast/A-portrait.avif", 80000],
  ["First desktop wallpaper", "elysia/fast/A-wide.avif", 100000],
  ["Wallpaper picker strip", "elysia/picker.webp", 10_000],
];

const stylesheetBudgets = [
  ["Fuyukawa Blog CSS", "blog/index.html", 220_000],
  ["Fuyukawa Games CSS", "games/index.html", 240_000],
  ["Fuyukawa Works CSS", "projects/index.html", 255_000],
  ["Fuyukawa About CSS", "about/index.html", 260_000],
  ["Fuyukawa Home CSS", "index.html", 65_000]
];


const formatBytes = (value) => `${(value / 1024).toFixed(1)} KiB`;

const recordBudget = (label, size, limit) => {
  const passed = size <= limit;
  console.log(`${passed ? "PASS" : "FAIL"} ${label}: ${formatBytes(size)} / ${formatBytes(limit)}`);
  if (!passed) failures.push(`${label} exceeded its budget by ${formatBytes(size - limit)}`);
};

for (const [label, relativePath, limit] of fileBudgets) {
  try {
    const details = await stat(new URL(relativePath, distDir));
    recordBudget(label, details.size, limit);
  } catch {
    failures.push(`${label} is missing: dist/${relativePath}`);
  }
}

for (const [label, relativePath, limit] of stylesheetBudgets) {
  try {
    const html = await readFile(new URL(relativePath, distDir), "utf8");
    const stylesheetPaths = [...html.matchAll(/href="\/_astro\/([^"?]+\.css)(?:\?[^\"]*)?"/g)]
      .map((match) => match[1]);
    const uniquePaths = [...new Set(stylesheetPaths)];
    const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)]
      .reduce((total, [, css]) => total + Buffer.byteLength(css), 0);
    if (relativePath === "index.html") {
      if (!/<style data-home-theme>[^<]*\.hero\{/.test(html)) throw new Error("missing inline home theme");
      if (uniquePaths.length) throw new Error("unexpected blocking stylesheet on home");
    } else if (uniquePaths.length === 0) throw new Error("no stylesheets found");
    const sizes = await Promise.all(uniquePaths.map((name) => stat(new URL(name, astroDir))));
    recordBudget(label, sizes.reduce((total, details) => total + details.size, inline), limit);
  } catch (error) {
    failures.push(`${label} could not be measured: ${error.message}`);
  }
}

let astroFiles = [];
try {
  astroFiles = await readdir(astroDir);
} catch {
  failures.push("dist/_astro is missing");
}

try {
  const html = await readFile(new URL("projects/index.html", distDir), "utf8");
  const scripts = [...html.matchAll(/src="\/_astro\/(ProjectsPage\.astro_astro_type_script_index_[^"]+\.js)"/g)];
  // Astro inlines small module entries, including the Elysia project filter.
  const inline = [...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)]
    .filter(([, code]) => code.includes("#works [data-line]"));
  if (scripts.length + inline.length !== 1) throw new Error("expected one Works page entry");
  const entryBytes = scripts.length
    ? (await stat(new URL(scripts[0][1], astroDir))).size
    : Buffer.byteLength(inline[0][1]);
  // The details controller now has one consumer and is normally inlined into this entry.
  const shared = astroFiles.find(name => name.startsWith("worksDetails.") && name.endsWith(".js"));
  const details = shared ? (await stat(new URL(shared, astroDir))).size : 0;
  recordBudget("Fuyukawa Works page and details runtime", entryBytes + details, 12_000);
} catch (error) {
  failures.push(`Fuyukawa Works runtime could not be measured: ${error.message}`);
}

try {
  const home = await readFile(new URL("index.html", distDir), "utf8");
  const about = await readFile(new URL("about/index.html", distDir), "utf8");
  for (const page of [home, about]) {
    if (!page.includes("data-fuyukawa") || page.includes("data-theme-select")) failures.push("Unexpected theme markup");
    if (!page.includes('href="https://pan.lyrain.cn/"')) failures.push("Missing drive link");
  }
  // Verify the initial graph after Astro has named the final chunks.
  for (const [route, budget] of [["", 50_000], ["nav/", 61_000], ["library/", 132_000], ["journal/", 16_000], ["elysia/", 15_000]]) {
    const html = await readFile(new URL(route+"index.html",distDir),"utf8");
    const hints = [...html.matchAll(/rel="modulepreload" href="\/_astro\/([\w.-]+\.js)"/g)].map(m=>m[1]);
    if (!hints.length || hints.length!==new Set(hints).size) failures.push("No usable module hints on /"+route);
    const sizes=await Promise.all(hints.map(file=>stat(new URL(file,astroDir))));
    recordBudget("Preloaded modules on /"+route, sizes.reduce((n,f)=>n+f.size,0), budget);
    if (route && (!html.includes("<style data-page-theme>") || html.includes('rel="stylesheet"')))
      failures.push("Review render-blocking styles on /"+route);
  }
  for (const route of ["elysia/","library/picks/"]) {
    const html = await readFile(new URL(route+"index.html",distDir),"utf8");
    if (/rel="stylesheet"|rel="modulepreload" href="[^"]*postcard/.test(html))
      failures.push("Keep styles inline and postcard export on demand on /"+route);
    if (!html.includes("data-near=") || !html.includes('srcset="/features/'))
      failures.push("Missing deferred images or responsive header on /"+route);
  }
  const covers = JSON.parse(await readFile(new URL("../src/core/content/responsive-covers.json", import.meta.url), "utf8"));
  let bytes = 0;
  let smallBytes = 0;
  let originalBytes = 0;
  for (const [source, cover] of Object.entries(covers)) {
    originalBytes += (await stat(new URL(source.slice(1), distDir))).size;
    smallBytes += cover.variants[0]?.bytes ?? 0;
    for (const variant of cover.variants) {
      const published = await stat(new URL(variant.src.slice(1), distDir));
      if (published.size !== variant.bytes) failures.push(`Responsive cover size mismatch: ${variant.src}`);
      bytes += published.size;
    }
  }
  recordBudget("Responsive cover derivatives", bytes, 5_000_000);
  recordBudget("Small covers versus originals", smallBytes, Math.floor(originalBytes * 0.4));
  for (const relative of excludedPublicMedia) {
    try {
      await stat(new URL(relative, distDir));
      failures.push(`Reviewed source media leaked into the build: ${relative}`);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
} catch (error) {
  failures.push(`Published media validation failed: ${error.message}`);
}

if (failures.length > 0) {
  console.error("\nPerformance budget violations:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("\nAll performance budgets passed.");
}
