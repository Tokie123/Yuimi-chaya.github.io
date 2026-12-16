import test from "node:test";
import assert from "node:assert/strict";
import { games } from "../src/themes/fuyukawa-kagari/elysia/arcade.ts";
import {
  readJournal,
  dayOf,
  daily,
  complete,
  candidates,
  achievements,
  beatAt,
  scoreLabel,
  aggregate,
} from "../src/themes/fuyukawa-kagari/elysia/club-state.js";

test("the monthly boundary uses Shanghai midnight and a single daily reward", () => {
  const d = dayOf(Date.parse("2026-12-31T15:59:59Z"));
  assert.equal(dayOf(Date.parse("2026-12-31T16:00:00Z")), d + 1);
  const j = readJournal(null, games);
  const { id, target } = daily(d);
  assert.equal(complete(j, id, target - 1, d, d).award, false);
  assert.equal(complete(j, id, target, d, d).award, true);
  assert.equal(complete(j, id, target + 1, d, d).award, false);
  assert.equal(complete(j, id, target, d, d + 1).award, false);
  const next = daily(d + 1);
  assert.equal(complete(j, next.id, next.target, d, d + 1).award, false);
  assert.equal(complete(j, next.id, next.target, d + 1, d + 1).award, true);
  assert.equal(j.awards, 2);
});
test("recent foreground time survives browser reload and bad records are discarded", () => {
  const state = readJournal(
    {
      history: {
        "2048": { at: 100, ms: 1234.6, count: 4 },
        noSuchGame: { at: 1, ms: 500 },
        bell: { at: null, ms: -2 },
      },
    },
    games,
  );
  assert.equal(aggregate(state, games).ms, 1235);
  assert.deepEqual(Object.keys(state.history), ["2048"]);
  assert.equal(state.history["2048"].count, 4);
  assert.equal(aggregate(state, games).genre, "益智");
  assert.equal(aggregate(state, games).opened, 1);
});
test("a draw respects all selected constraints", () => {
  assert.deepEqual(
    candidates(games, {}, new Set(["可触屏", "三分钟内"]))
      .map((g) => g.id)
      .sort(),
    ["flappy", "hextris", "kano", "pacman", "tower"],
  );
  assert.deepEqual(
    candidates(games, { kano: {} }, new Set(["可触屏", "没玩过"]))
      .map((g) => g.id)
      .sort(),
    ["2048", "flappy", "hextris", "pacman", "tower"],
  );
  const result = candidates(games, { kano: {} }, new Set(["没玩过"]));
  assert.deepEqual(
    result.map((g) => g.id).sort(),
    ["2048", "flappy", "hextris", "pacman", "tower", "trust"],
  );
  assert.ok(result.every((g) => g.id !== "kano"));
  assert.deepEqual(
    candidates(
      result,
      Object.fromEntries(result.map((g) => [g.id, {}])),
      new Set(["没玩过"]),
    ),
    [],
  );
});
test("achievements are permanent and the top title requires all other medals", () => {
  const j = readJournal(null, games);
  assert.equal(
    achievements(j, games, 0).some((b) => b.unlocked),
    false,
  );
  const time = new Date(2026, 5, 2, 21).getTime();
  for (const g of games) j.history[g.id] = { at: time, ms: 100 };
  Object.assign(j, { best: { bell: 8, pair: 7, echo: 4 }, awards: 3 });
  assert.equal(achievements(j, games, games.length - 1).at(-1)?.unlocked, false);
  assert.ok(achievements(j, games, games.length).every((b) => b.unlocked));
  j.medals = ["水晶收藏家"];
  assert.equal(achievements(j, games, 0).at(-1)?.unlocked, true);
});
test("beats have a bounded window and fewer matching turns rank higher", () => {
  assert.equal(beatAt(0, 800), null);
  assert.equal(beatAt(625, 800)?.hit, false);
  assert.deepEqual(beatAt(965, 800), { beat: 1, hit: true });
  assert.equal(beatAt(10400, 800), null);
  const j = readJournal(null, games);
  complete(j, "pair", 15, 1, 1);
  complete(j, "pair", 7, 1, 1);
  assert.equal(scoreLabel("pair", j.best.pair), "6 次配齐");
});
