// Prepare a clean snapshot of the same Astro build used by GitHub Pages.
import { cp, readFile, rename, writeFile, mkdir, mkdtemp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const base = fileURLToPath(new URL("./.wrangler/", import.meta.url));
const source = fileURLToPath(new URL("../../dist/", import.meta.url));
const home = await readFile(path.join(source, "index.html"), "utf8");
if (!home.includes("data-home-theme")) throw Error("Build the site before publishing");
await mkdir(base, {recursive:true});
const staging = await mkdtemp(path.join(base, "build-"));
await cp(source, staging, {recursive:true});
await writeFile(path.join(staging, "_headers"), [
  "/*", "  X-Robots-Tag: noindex",
  "/_astro/*", "  Cache-Control: public, max-age=31536000, immutable",
  "/elysia/*", "  Cache-Control: public, max-age=86400",
  "/library/api/read/*", "  Cache-Control: no-store",
  ""
].join("\n"));
const current = path.join(base, "site");
try {
  await rename(current, path.join(base, "prior-" + Date.now()));
} catch(e) { if (e.code !== "ENOENT") throw e; }
await rename(staging, current);
