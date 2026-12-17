import { test } from "node:test";
import assert from "node:assert/strict";
import {
  games,
  picks,
  retiredIds,
} from "../src/themes/fuyukawa-kagari/elysia/arcade.ts";

test("game cards have distinct, launchable destinations and complete metadata", () => {
  assert.equal(new Set(games.map((g) => g.id)).size, games.length);
  assert.equal(new Set(games.map((g) => g.url)).size, games.length);
  for (const game of games) {
    assert.match(game.id, /^[a-z0-9-]+$/);
    assert.equal(new URL(game.url).protocol, "https:");
    if (game.repo)
      assert.match(game.repo, /^https:\/\/github\.com\/[^/]+\/[^/]+/);
    assert.equal(game.colors.length, 3);
    game.colors.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/i));
    assert.ok(["入门", "进阶"].includes(game.level));
    assert.ok(["触屏", "键盘", "键鼠", "鼠标"].includes(game.input));
  }
});
test("recommendations are playable in the room on touchscreens", () => {
  for (const id of picks) {
    const game = games.find((g) => g.id === id);
    assert.ok(game && !game.external && game.input === "触屏");
  }
  const classic = games.find((g) => g.id === "2048");
  assert.equal(classic?.external, false);
  assert.equal(classic?.url, "https://lyrain.cn/arcade/2048/");
  const adx = games.find((g) => g.id === "adx");
  assert.equal(adx?.external, false);
  assert.equal(adx?.input, "触屏");
  assert.equal(adx?.group, "音乐");
  assert.equal(adx?.url, "https://lyrain.cn/arcade/adx/");
});
test("retired cards stay out of recommendations and the active gallery", () => {
  for (const id of retiredIds) assert.ok(!games.some((game) => game.id === id));
  assert.equal(new Set(games.map((game) => game.group)).size, 4);
  for (const id of picks)
    assert.ok(games.find((game) => game.id === id && "tag" in game));
});
