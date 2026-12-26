import test from "node:test";
import assert from "node:assert/strict";
import {
  locate,
  qualityWarning,
  bufferPlan,
} from "../src/library/continuity.js";
test("edition links require the same section, rejecting repeated or conflicting titles", () => {
  const parts = ["序", "第一回 姜子牙", "第二回 水", "第二回 云"].map(
    (title) => ({ title }),
  );
  assert.equal(locate(parts, "第1回"), 1);
  assert.equal(locate(parts, "第1回 尾声"), -1);
  assert.equal(locate(parts, "第2回"), -1);
  assert.equal(locate(parts, "第二回 云"), 3);
  assert.equal(locate(parts, "卷一"), -1);
});
test("reading quality excludes image-only pages and flags duplication, interruptions and challenge pages", () => {
  const a = ["风".repeat(101)];
  assert.equal(qualityWarning([{ image: "photo" }]), "");
  assert.ok(qualityWarning(a, a));
  assert.ok(qualityWarning(["请完成安全验证"]));
  assert.ok(qualityWarning([]));
  assert.ok(qualityWarning(["正文"], [], true));
  assert.ok(qualityWarning(["�".repeat(8)]));
});
test("metered and slow connections have separate buffering rules", () => {
  assert.equal(bufferPlan({ saveData: true }), 10);
  assert.ok(
    bufferPlan({ effectiveType: "2g" }) > bufferPlan({ effectiveType: "4g" }),
  );
});
