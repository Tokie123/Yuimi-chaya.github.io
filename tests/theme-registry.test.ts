import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_THEME_ID, themes, getThemePath, getCanonicalPath } from "../src/core/themes/registry.ts";

test("only Fuyukawa is served and its links use canonical paths", () => {
  assert.equal(DEFAULT_THEME_ID, "fuyukawa-kagari");
  assert.deepEqual(themes.map(t => t.id), [DEFAULT_THEME_ID]);
  for (const path of ["/", "/blog/", "/blog/hello-asteria/", "/about/", "/projects/", "/games/"]) {
    assert.equal(getThemePath(DEFAULT_THEME_ID, path), path);
    assert.equal(getCanonicalPath("/themes/fuyukawa-kagari" + path), path);
  }
});
