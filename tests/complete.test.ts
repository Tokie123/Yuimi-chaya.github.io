import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const catalog = JSON.parse(
  readFileSync("public/library/complete.json", "utf8"),
);
test("complete editions have local, ordered text and individual credits", () => {
  const files = new Set();
  for (const book of catalog) {
    assert.match(book.volume, /^\/library\/complete\/[a-z-]+\.json$/);
    assert.ok(
      book.author &&
        book.title &&
        book.name &&
        book.page.startsWith("https://"),
    );
    if (book.page.includes("wikidot.com")) assert.ok(book.cc);
    assert.ok(!files.has(book.volume));
    files.add(book.volume);
    const parts = JSON.parse(readFileSync("public" + book.volume, "utf8"));
    assert.equal(parts.length, book.size);
    assert.ok(parts.length > 0);
    assert.equal(new Set(parts.map((p: any) => p.title)).size, parts.length);
    for (const p of parts) {
      assert.ok(p.title && !p.href && !p.url);
      assert.ok(
        p.blocks.every((b: unknown) => typeof b === "string" && b.trim()),
      );
      const text = p.blocks.join("");
      assert.ok(text.length > 1000);
      assert.doesNotMatch(text, /�|\{\$|<script|WIKIDOT\.page|访问被拒绝/);
    }
  }
});
