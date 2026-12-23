import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalize,
  workKey,
  baseTitle,
  resultRank,
} from "../src/library/catalog.js";

test("finder uses library history keys across punctuation, width and case", () => {
  assert.equal(workKey("book", "Ｒｅ： 从零", null), "book:re从零:");
  assert.notEqual(
    workKey("anime", "花园", "2023"),
    workKey("anime", "花园", "2024"),
  );
  assert.notEqual(
    workKey("book", "花园", null),
    workKey("anime", "花园", null),
  );
});

test("exact local editions win over unmarked online copies, without merging progress", () => {
  for (const [name, edition] of [
    ["封神演义", "古登堡"],
    ["警世通言", "汉川草庐"],
  ]) {
    const label = name + "（" + edition + "版）";
    assert.equal(baseTitle(label), name);
    assert.ok(
      resultRank(normalize(label), name, name, true, label) >
        resultRank(name, name, name, false, name),
    );
    assert.notEqual(workKey("book", label, null), workKey("book", name, null));
  }
  assert.notEqual(baseTitle("老残游记续集"), baseTitle("老残游记（古登堡版）"));
});
