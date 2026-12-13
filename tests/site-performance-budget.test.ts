import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";

const readSource = (relativePath: string) => readFileSync(
  fileURLToPath(new URL(`../${relativePath}`, import.meta.url)),
  "utf8"
);

const profileSource = readSource("src/core/PerformanceProfile.astro");
const fuyukawaThemeSource = readSource("src/themes/fuyukawa-kagari/styles/theme.css");
const packageSource = readSource("package.json");
const budgetSource = readSource("scripts/check-performance-budgets.mjs");

test("shared performance profile publishes document visibility", () => {
  assert.match(profileSource, /root\.dataset\.yuimiVisibility = document\.visibilityState/);
  assert.match(profileSource, /document\.addEventListener\("visibilitychange", applyVisibility/);
});

test("all themes pause CSS animation work while the document is hidden", () => {
  for (const source of [fuyukawaThemeSource]) {
    assert.match(source, /html\[data-yuimi-visibility="hidden"\][^]*animation-play-state: paused !important/);
  }
});

test("lite mode removes only persistent decorative motion", () => {
  assert.match(fuyukawaThemeSource, /data-yuimi-performance="lite"\] \.sakura-rain span[^]*\.console-meter span[^]*animation: none !important/);
});

test("build enforces page and media budgets", () => {
  assert.match(packageSource, /check:performance/);
  for (const label of ["Fuyukawa Home HTML","Fuyukawa Home CSS","Fuyukawa Works page and details runtime","Responsive cover derivatives"]) assert.ok(budgetSource.includes(label));
});
