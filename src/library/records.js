export function mergeRecords(local, data) {
  if (
    data?.format !== "lyrain-history-1" ||
    !data.history ||
    Array.isArray(data.history) ||
    typeof data.history !== "object"
  )
    throw Error("无法识别同步文件");
  const output = { ...local };
  for (const [key, entry] of Object.entries(data.history)) {
    let r = entry;
    if (!/^(anime|book):/.test(key) || !r || typeof r !== "object")
      throw Error("记录格式错误");
    // A series followed from its detail page may not have been played yet.
    if (
      typeof r.saved === "boolean" &&
      ["index", "pos", "label", "at", "source"].every(
        (k) => !Object.hasOwn(r, k),
      )
    )
      r = { ...r, index: 0, pos: 0, label: "", at: 0, source: "" };
    const n = (x) => Number.isFinite(x) && x >= 0;
    const time = r.changed ?? r.at;
    if (
      !n(time) ||
      time > Date.now() + 86400000 ||
      !Number.isInteger(r.index) ||
      r.index < 0 ||
      !n(r.pos) ||
      typeof r.label !== "string" ||
      typeof r.source !== "string" ||
      !n(r.at)
    )
      throw Error("记录字段无效");
    if ((output[key]?.changed ?? output[key]?.at ?? -1) >= time) continue;
    const { index, pos, at, label, source } = r;
    const clean = {
      index,
      pos,
      at,
      label,
      source,
      saved: r.saved === true,
      changed: time,
    };
    if (typeof r.title === "string") clean.title = r.title.slice(0, 200);
    if (n(r.duration)) clean.duration = r.duration;
    if (n(r.total) && Number.isInteger(r.total)) clean.total = r.total;
    for (const f of ["intro", "outro"])
      if (n(r[f]) && r[f] <= 600) clean[f] = r[f];
    if (typeof r.status === "string") clean.status = r.status;
    if (
      key.startsWith("anime:") &&
      r.episodeLog &&
      typeof r.episodeLog === "object"
    )
      clean.episodeLog = Object.fromEntries(
        Object.entries(r.episodeLog)
          .filter(
            ([k, v]) =>
              /^(?:ep:\d+|title:.{1,150})$/.test(k) && (v === -1 || n(v)),
          )
          .slice(-150),
      );
    if (Array.isArray(r.notes))
      clean.notes = r.notes.slice(0, 100).map((i) => {
        if (
          !Number.isInteger(i.chapter) ||
          i.chapter < 0 ||
          !n(i.pos) ||
          typeof i.label !== "string" ||
          typeof i.text !== "string"
        )
          throw Error("书签格式错误");
        return {
          chapter: i.chapter,
          pos: i.pos,
          label: i.label,
          text: i.text.slice(0, 1000),
        };
      });
    output[key] = clean;
  }
  return output;
}
export const pack = (history) =>
  JSON.stringify({ format: "lyrain-history-1", history });
export function syncDav(base, user, password, records) {
  return exchange(
    base,
    user,
    password,
    "lyrain-history-v1.json",
    (data) => (data ? mergeRecords(records, data) : records),
    pack,
  );
}
export async function exchange(
  base,
  user,
  password,
  filename,
  combine,
  encode = JSON.stringify,
) {
  const target = new URL(base.endsWith("/") ? base : base + "/");
  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    target.search ||
    target.hash ||
    !password ||
    !user
  )
    throw Error("请填写 HTTPS 目录、用户名和应用密码");
  const auth =
    "Basic " +
    btoa(
      Array.from(new TextEncoder().encode(user + ":" + password), (x) =>
        String.fromCharCode(x),
      ).join(""),
    );
  const request = (method, headers = {}, body) =>
    fetch(new URL(filename, target), {
      method,
      body,
      headers: { ...headers, Authorization: auth },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(12000),
    });
  const res = await request("GET");
  let merged,
    condition = { "If-None-Match": "*" };
  if (res.ok) {
    const tag = res.headers.get("etag");
    if (!tag || tag.startsWith("W/"))
      throw Error("需要服务器向浏览器提供强 ETag，已停止写入");
    const data = await res.text();
    if (data.length > 8 * 1024 * 1024) throw Error("文件超过 8 MB");
    const file = JSON.parse(data);
    if (!file || typeof file !== "object" || Array.isArray(file))
      throw Error("无法识别同步文件，已停止写入");
    merged = combine(file);
    condition = { "If-Match": tag };
  } else if (res.status !== 404) throw Error("读取失败 " + res.status);
  else merged = combine(null);
  const saved = await request(
    "PUT",
    { "Content-Type": "application/json", ...condition },
    encode(merged),
  );
  if (!saved.ok)
    throw Error(
      saved.status === 412
        ? "文件已更新，请再次同步"
        : "保存失败 " + saved.status,
    );
  return merged;
}
