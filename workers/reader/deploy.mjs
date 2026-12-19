// Deploy only to the narrow site reader route. Does not change DNS or account permissions.
import { script } from "./bundle.mjs";
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token) throw Error("CLOUDFLARE_API_TOKEN is missing");
async function api(path, method = "GET", data) {
  const form = data instanceof FormData;
  const r = await fetch("https://api.cloudflare.com/client/v4/" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(data && !form ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json();
  if (!r.ok || !j.success)
    throw Error(
      "Cloudflare " + method + " " + r.status + " " + j.errors?.[0]?.message,
    );
  return j.result;
}
const z = (await api("zones?name=lyrain.cn")).find(
  (z) => z.name === "lyrain.cn",
);
const scripts = "accounts/" + z.account.id + "/workers/scripts",
  routes = "zones/" + z.id + "/workers/routes",
  name = "lyrain-library-reader",
  pattern = "lyrain.cn/library/api/read/*";
const list = await api(scripts),
  r = await api(routes);
const route = r.find((i) => i.pattern === pattern);
if (route && route.script !== name)
  throw Error("Route already used by a different service");
if (!route && list.some((i) => i.id === name))
  throw Error("Script name already used");
const form = new FormData();
form.set(
  "metadata",
  new Blob(
    [
      JSON.stringify({
        main_module: "index.js",
        compatibility_date: "2025-11-20",
        workers_dev: false,
      }),
    ],
    { type: "application/json" },
  ),
);
form.set(
  "index.js",
  new Blob([script], { type: "application/javascript+module" }),
  "index.js",
);
await api(scripts + "/" + name, "PUT", form);
if (!route) await api(routes, "POST", { pattern, script: name });
console.log("Configured", pattern);
