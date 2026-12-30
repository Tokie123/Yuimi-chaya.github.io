import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { restoreRide } from "../src/station/restore.js";
import { scenes as first, ends } from "../src/station/routes.js";
import { localDay, letters } from "../src/features/letters.js";
import { workKey } from "../src/library/catalog.js";

const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const episodes = json("src/station/episodes.json");

test("the first train keeps existing tickets, later routes have separate storage", () => {
  assert.equal(episodes.length, 7);
  assert.equal(episodes[0].href, "/last-train/");
  assert.equal(episodes[0].key, "lyrain-nightline-v1");
  for (const field of ["key", "href", "slug", "title"]) {
    assert.equal(
      new Set(episodes.map((e: any) => e[field])).size,
      episodes.length,
    );
  }
  assert.deepEqual(
    restoreRide(
      { path: ["gate", "car", "bell"], found: ["bell"] },
      first,
      ends,
    ),
    { path: ["gate", "car", "bell"], found: ["bell"] },
  );
});

for (const episode of episodes) {
  test("all paths reach four distinct tickets in " + episode.slug, () => {
    const scenes = episode.scenes || first;
    const stops = Object.keys(scenes).filter(
      (k) => typeof scenes[k][3] === "string",
    );
    const seen = new Set<string>();
    const tickets = new Set();
    function walk(k: string, path: string[]) {
      assert.ok(!seen.has(k));
      seen.add(k);
      const [name, time, body, choices] = scenes[k];
      assert.ok(name && body && /^\d\d:\d\d$/.test(time));
      const next = [...path, k];
      assert.deepEqual(restoreRide({ path: next }, scenes, stops).path, next);
      if (typeof choices === "string") {
        assert.ok(choices.length);
        tickets.add(name);
      } else {
        assert.equal(choices.length, 2);
        for (const [label, destination] of choices) {
          assert.ok(label);
          walk(destination, next);
        }
      }
    }
    walk("gate", []);
    assert.equal(seen.size, Object.keys(scenes).length);
    assert.equal(tickets.size, 4);
    const bad = {
      path: ["gate", "__proto__"],
      found: [...stops, ...stops, "bad"],
    };
    assert.deepEqual(restoreRide(bad, scenes, stops), {
      path: ["gate"],
      found: stops,
    });
  });
}

test("daily letters follow local calendar dates across the year boundary", () => {
  assert.equal(letters.length, 31);
  assert.equal(new Set(letters.map((x) => x[2])).size, 31);
  assert.equal(
    localDay(new Date(2027, 0, 1, 0, 1)) -
      localDay(new Date(2026, 11, 31, 23, 59)),
    1,
  );
  assert.equal(
    localDay(new Date(2027, 0, 1, 0, 1)),
    localDay(new Date(2027, 0, 1, 23, 59)),
  );
});
test("all eight watchlists lead to 24 distinct local works", () => {
  const lists = json("src/features/picks.json");
  const shows = json("public/library/shows.json");
  const keys = new Set();
  assert.equal(lists.length, 8);
  for (const [slug, , , entries] of lists) {
    assert.match(slug, /^[a-z]+$/);
    assert.equal(entries.length, 3);
    for (const [id, title, tag, body] of entries) {
      const show = shows.find((x: any) => x.id === id && x.title === title);
      assert.ok(show?.sources.length);
      assert.ok(tag && body.length > 18);
      keys.add(workKey("anime", show.title, show.year));
    }
  }
  assert.equal(keys.size, 24);
});
