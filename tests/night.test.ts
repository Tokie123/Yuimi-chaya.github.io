import { test } from "node:test";
import assert from "node:assert/strict";
import { restore, scenes, ends } from "../src/station/routes.js";
import { readFileSync } from "node:fs";
test("every train ride reaches one of four unique tickets, even after reloading", () => {
  const seen = new Set();
  function walk(id: string, prior: string[]) {
    assert.ok(!prior.includes(id));
    const path = [...prior, id];
    assert.deepEqual(restore({ path }).path, path);
    const choices = scenes[id][3];
    if (Array.isArray(choices)) {
      assert.equal(choices.length, 2);
      for (const [, next] of choices) walk(next, path);
    } else {
      assert.ok(choices.length > 0);
      seen.add(id);
    }
  }
  walk("gate", []);
  assert.equal(seen.size, 4);
  assert.deepEqual(seen, new Set(ends));
});
test("saved ticket state rejects unknown or unreachable stations", () => {
  assert.deepEqual(
    restore({ path: ["gate", "car", "sea"], found: ["sea", "sea", "fake"] }),
    { path: ["gate", "car"], found: ["sea"] },
  );
  assert.deepEqual(restore(null), { path: [], found: [] });
});
test("all added classics have a complete chapter list with local text", () => {
  for (const [id, count] of [
    [23910, 100],
    [23835, 100],
    [24239, 40],
    [25124, 20],
    [25376, 120],
  ]) {
    const chapters = JSON.parse(
      readFileSync("public/library/" + id + ".json", "utf8"),
    );
    assert.equal(chapters.length, count);
    assert.ok(
      chapters.every((p: any) => p.title && p.blocks.join("").length > 250),
    );
  }
});
