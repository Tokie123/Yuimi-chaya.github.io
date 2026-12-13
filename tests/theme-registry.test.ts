import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_THEME_ID,
  getCanonicalPath,
  getThemePath,
  isThemeId
} from "../src/core/themes/registry.ts";

test("theme registry uses Kisara as the default", () => {
  assert.equal(DEFAULT_THEME_ID, "kisara");
  assert.equal(isThemeId("fuyukawa-kagari"), true);
  assert.equal(isThemeId("blank"), false);
  assert.equal(isThemeId("kisara"), true);
  assert.equal(isThemeId("removed-theme"), false);
});

test("canonical paths strip alternate theme prefixes", () => {
  assert.equal(getCanonicalPath("/themes/fuyukawa-kagari/"), "/");
  assert.equal(
    getCanonicalPath("/themes/fuyukawa-kagari/blog/hello-asteria/"),
    "/blog/hello-asteria/"
  );
  assert.equal(getCanonicalPath("/themes/kisara/"), "/");
  assert.equal(getCanonicalPath("/themes/kisara/blog/hello-asteria/"), "/blog/hello-asteria/");
  assert.equal(getCanonicalPath("/blog/hello-asteria/"), "/blog/hello-asteria/");
});

test("theme paths preserve the current page context", () => {
  const article = "/blog/hello-asteria/";
  assert.equal(
    getThemePath("fuyukawa-kagari", article),
    "/themes/fuyukawa-kagari/blog/hello-asteria/"
  );
  assert.equal(getThemePath("kisara", article), article);
  assert.equal(
    getThemePath("kisara", "/themes/fuyukawa-kagari/blog/hello-asteria/"),
    article
  );
});
