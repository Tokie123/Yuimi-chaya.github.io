import { snapshot, normalizeBackup, restoreBackup } from "./portable.js";
import { exchange } from "./records.js";
const fields = {
  "ely3-order":
    /^\["(?:book|today|anime|year|studio|find)"(?:,"(?:book|today|anime|year|studio|find)"){5}\]$/,
  "ely3-hidden":
    /^\[(?:"(?:book|today|anime|year|studio|find)"(?:,"(?:book|today|anime|year|studio|find)"){0,4})?\]$/,
  "ely3-lovedWalls": /^\[(?:[0-4](?:,[0-4]){0,4})?\]$/,
  "ely3-late": /^1$/,
  "ely3-days":
    /^\[(?:"\d{4}-\d{1,2}-\d{1,2}"(?:,"\d{4}-\d{1,2}-\d{1,2}")*)?\]$/,
  "ely3-buddy": /^[01]$/,
  "ely3-motion": /^[01]$/,
  "ely3-petals": /^[01]$/,
  "ely3-wall": /^[0-4]$/,
  "ely3-cycle": /^[01]$/,
  "ely3-scheme": /^(day|night|system)$/,
  "ely3-dailyWall": /^[01]$/,
  "ely3-nightSky": /^[01]$/,
  "library-ambient": /^(true|false)$/,
  "library-repair": /^(true|false)$/,
  "library-reminders": /^(true|false)$/,
};
const groups = ["stats", "hearts", "tastes", "muted-shows"];
const prefix = "lyrain-",
  vault = "lyrain-revisions-v2";
const key = (f) => prefix + "library-" + f;
const format = "garden-sync-2";
function check(valid) {
  if (!valid) throw Error("个人数据格式无效，已停止合并");
}
function record(x) {
  check(x && typeof x === "object" && !Array.isArray(x));
  return Object.entries(x);
}
function seconds(n) {
  check(Number.isFinite(n) && n >= 0 && n <= 172800);
  return n;
}
function validate(x) {
  check(x?.format === format);
  const profile = normalizeBackup(x.profile);
  const settings = {};
  for (const [f, v] of record(x.settings))
    if (Object.hasOwn(fields, f) && typeof v === "string" && fields[f].test(v))
      settings[f] = v;
  const library = {};
  for (const f of groups) {
    const rows = x.library[f];
    if (Array.isArray(rows)) {
      check(
        (f === "tastes" || f === "muted-shows") &&
          rows.every((t) => typeof t === "string" && t.length <= 500),
      );
    } else {
      check(f === "stats" || f === "hearts");
      for (const [d, v] of record(rows)) {
        const stats = f === "stats";
        check((stats ? /^\d{4}-\d\d-\d\d$/ : /^\d{4}-\d\d$/).test(d));
        if (stats) {
          seconds(v.book);
          seconds(v.anime);
          for (const [h, n] of record(v.hours)) {
            check(/^\d{1,2}$/.test(h));
            seconds(n);
          }
        }
        for (const [id, i] of record(stats ? v.items : v)) {
          check(
            /^(anime|book):/.test(id) &&
              typeof i.title === "string" &&
              ["anime", "book"].includes(i.kind),
          );
          if (stats) {
            seconds(i.seconds || 0);
            for (const [p, n] of record(i.parts))
              check(/^\d+$/.test(p) && Number.isFinite(n) && n >= 0);
          }
        }
      }
    }
    library[f] = rows;
  }
  const devices = {};
  for (const [id, d] of record(x.devices))
    if (
      /^[a-f0-9-]{36}$/.test(id) &&
      typeof d.name === "string" &&
      Number.isFinite(d.at)
    )
      devices[id] = { name: d.name.slice(0, 32), at: d.at };
  return { format, profile, settings, library, devices };
}
export function capture(storage) {
  const library = Object.fromEntries(
    groups.map((f, i) => [
      f,
      JSON.parse(storage.getItem(key(f)) || (i < 2 ? "{}" : "[]")),
    ]),
  );
  const settings = Object.fromEntries(
    Object.keys(fields).flatMap((f) =>
      storage.getItem(prefix + f) != null
        ? [[f, storage.getItem(prefix + f)]]
        : [],
    ),
  );
  return validate({
    format,
    library,
    settings,
    devices: {},
    profile: snapshot(storage),
  });
}
function writes(x) {
  const changes = new Map();
  changes.set(key("history"), JSON.stringify(x.profile.history));
  for (const f of ["pins", "favorites", "recent", "custom"])
    changes.set(
      prefix + "garden-" + f,
      JSON.stringify(x.profile.garden[f] || []),
    );
  for (const [f, v] of Object.entries(x.library))
    changes.set(key(f), JSON.stringify(v));
  for (const [f, v] of Object.entries(x.settings)) changes.set(prefix + f, v);
  return changes;
}
function memory(m) {
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
}
export function mergeCloud(local, remote, preferRemote = false) {
  if (!remote) return validate(local);
  const a = validate(preferRemote ? remote : local),
    b = validate(preferRemote ? local : remote);
  const temp = memory(writes(a));
  restoreBackup(temp, b.profile);
  const out = capture(temp);
  out.devices = { ...b.devices, ...a.devices };
  out.settings = { ...b.settings, ...a.settings };
  const lib = out.library;
  for (const f of ["ely3-days", "ely3-lovedWalls"])
    if (out.settings[f]) {
      out.settings[f] = JSON.stringify([
        ...new Set([
          ...JSON.parse(a.settings[f] || "[]"),
          ...JSON.parse(b.settings[f] || "[]"),
        ]),
      ]);
    }
  for (const f of ["tastes", "muted-shows"])
    if (!a.library[f].length) lib[f] = b.library[f];
  for (const m of Object.keys(b.library.hearts))
    lib.hearts[m] = { ...b.library.hearts[m], ...lib.hearts[m] };
  for (const [day, s] of Object.entries(b.library.stats)) {
    const d = lib.stats[day];
    if (!d) {
      lib.stats[day] = s;
      continue;
    }
    // A shared day can have been copied before. Never add both snapshots wholesale.
    for (const [id, i] of Object.entries(s.items)) {
      const prev = d.items[id];
      if (!prev) {
        d.items[id] = i;
        continue;
      }
      prev.seconds = Math.max(prev.seconds || 0, i.seconds || 0);
      for (const [p, n] of Object.entries(i.parts))
        prev.parts[p] = Math.max(prev.parts[p] || 0, n);
    }
    for (const kind of ["book", "anime"])
      d[kind] = Math.max(
        d[kind],
        s[kind],
        Object.values(d.items)
          .filter((i) => i.kind === kind)
          .reduce((n, i) => n + (i.seconds || 0), 0),
      );
    for (const [h, n] of Object.entries(s.hours))
      d.hours[h] = Math.max(d.hours[h] || 0, n);
  }
  return validate(out);
}
function versions() {
  return JSON.parse(localStorage.getItem(vault) || "[]");
}
export function checkpoint(force = false) {
  const arr = versions();
  if (!force && arr[0]?.time > Date.now() - 86400000) return;
  const data = capture(localStorage);
  if (
    !force &&
    !Object.keys(data.profile.history).length &&
    !Object.keys(data.profile.garden).length &&
    !Object.keys(data.library.stats).length
  )
    return;
  const next = [{ data, time: Date.now() }, ...arr].slice(0, 4);
  while (next.length > 1 && JSON.stringify(next).length > 700000) next.pop();
  localStorage.setItem(vault, JSON.stringify(next));
}
function restore(data) {
  const pairs = writes(validate(data));
  for (const f of Object.keys(fields))
    if (!pairs.has(prefix + f)) pairs.set(prefix + f, null);
  const old = new Map();
  try {
    for (const [k, v] of pairs) {
      old.set(k, localStorage.getItem(k));
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    }
  } catch {
    for (const [k, v] of [...old].reverse())
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    throw Error("本机空间不足，未能恢复");
  }
}
export function openCenter() {
  const el = document.createElement("dialog");
  el.className = "portable";
  el.innerHTML =
    '<header><h2>个人数据中心</h2><button aria-label="关闭">×</button></header><p>导航收藏和访问记录、书影进度和笔记、每月统计、偏好与壁纸。不会同步密码、私人信件、媒体或本地书籍。</p><h3>本机历史版本</h3><p>每天首次访问自动保存一次，最多四份。恢复将替换对应数据。</p><section></section><button class="make">保存当前版本</button><h3>跨设备同步</h3><p>在各设备或镜像站使用同一私人 HTTPS WebDAV 目录。仅点击时向它读写明文数据文件，密码不保存。服务需支持跨域、ETag 和条件写入。</p><form><input type="url" placeholder="https://…/私人目录/" required><input placeholder="用户名" required><input type="password" autocomplete="off" placeholder="应用专用密码" required><input maxlength="32" placeholder="设备别名" required><select aria-label="偏好冲突处理"><option>壁纸和偏好使用本机</option><option>壁纸和偏好使用云端</option></select><p>同一作品取最近更新，导航取并集，同日同一作品的时长取较大值。合并前自动备份。</p><button class="apply">双向同步</button></form><p role="status"></p><div class="devices"></div>';
  document.body.append(el);
  const $ = (s) => el.querySelector(s),
    msg = $("[role=status]"),
    form = $("form"),
    [base, user, pass, name] = form.querySelectorAll("input");
  const btn = (title, go) => {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      try {
        go();
      } catch (e) {
        msg.textContent = e.message;
      }
    };
    return b;
  };
  const deviceKey = prefix + "device-id",
    id = localStorage.getItem(deviceKey) || crypto.randomUUID();
  localStorage.setItem(deviceKey, id);
  name.value = localStorage.getItem("lyrain-device-name") || location.hostname;
  function list() {
    $("section").replaceChildren(
      ...versions().map((v) =>
        btn(new Date(v.time).toLocaleString() + " · 恢复", () => {
          if (confirm("保存当前版本后，恢复所选版本并刷新？")) {
            checkpoint(true);
            restore(v.data);
            location.reload();
          }
        }),
      ),
    );
  }
  $(".make").onclick = () => {
    try {
      checkpoint(true);
      list();
      msg.textContent = "已保存";
    } catch (e) {
      msg.textContent = e.message;
    }
  };
  $("header button").onclick = () => el.close();
  el.onclose = () => {
    pass.value = "";
    el.remove();
  };
  const forget = new Set();
  function devices(rows) {
    $(".devices").replaceChildren();
    for (const [k, v] of Object.entries(rows)) {
      const b = btn(
        v.name +
          " · " +
          new Date(v.at).toLocaleDateString() +
          (k === id ? " · 本机" : " · 移除记录"),
        () => {
          forget.add(k);
          b.disabled = true;
          msg.textContent =
            "下一次同步时移除此设备记录。撤销访问请在 WebDAV 服务商处停用其密码。";
        },
      );
      b.disabled = k === id;
      $(".devices").append(b);
    }
  }
  devices(JSON.parse(localStorage.getItem("lyrain-devices") || "{}"));
  form.onsubmit = async (e) => {
    e.preventDefault();
    $(".apply").disabled = true;
    msg.textContent = "正在校验并合并…";
    try {
      checkpoint(true);
      list();
      const local = capture(localStorage);
      const result = await exchange(
        base.value,
        user.value,
        pass.value,
        "lyrain-garden-v2.json",
        (remote) => {
          const profile = mergeCloud(
            local,
            remote,
            $("select").selectedIndex === 1,
          );
          profile.devices[id] = { name: name.value, at: Date.now() };
          for (const k of forget) delete profile.devices[k];
          return profile;
        },
      );
      localStorage.setItem("lyrain-device-name", name.value);
      localStorage.setItem("lyrain-devices", JSON.stringify(result.devices));
      devices(result.devices);
      if (JSON.stringify(local) !== JSON.stringify(capture(localStorage)))
        throw Error("同步期间本机记录发生改变，已保留本机内容，请再同步一次");
      restore(result);
      msg.textContent = "同步完成，正在刷新…";
      location.reload();
    } catch (e) {
      msg.textContent =
        e instanceof TypeError ? "请检查连接、跨域设置和应用密码" : e.message;
    } finally {
      pass.value = "";
      $(".apply").disabled = false;
    }
  };
  list();
  el.showModal();
}
