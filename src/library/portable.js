import { mergeRecords } from "./records.js";
import { siteUrl } from "../themes/fuyukawa-kagari/elysia/garden-data.js";

const keys = ["custom", "favorites", "recent", "pins"];
const gardenKey = (field) => "lyrain-garden-" + field;
const libraryKey = "lyrain-library-history";
const format = "lyrain-personal-1";
const shelfKey = "lyrain-library-shelves-v1";
// Local grouping is included only in an explicit file export. Existing cloud
// profiles and history-only transfers keep their previous scope.
function validateShelves(input) {
  const ids = (rows) => {
    if (
      !Array.isArray(rows) ||
      !rows.every((k) => typeof k === "string" && /^(anime|book):/.test(k))
    )
      throw Error("书架作品编号无效");
    return distinct(rows);
  };
  if (
    !input ||
    typeof input.list !== "boolean" ||
    !Array.isArray(input.folders)
  )
    throw Error("书架设置无效");
  const folders = new Map();
  for (const pair of input.folders) {
    if (
      !Array.isArray(pair) ||
      typeof pair[0] !== "string" ||
      !pair[0].trim() ||
      pair[0].length > 24
    )
      throw Error("分组名称无效");
    const name = pair[0].trim();
    folders.set(
      name,
      distinct([...(folders.get(name) || []), ...ids(pair[1])]),
    );
  }
  return { folders: [...folders], pinned: ids(input.pinned), list: input.list };
}
export function snapshot(storage, includeShelves = false) {
  const garden = {};
  for (const k of keys) {
    const value = storage.getItem(gardenKey(k));
    if (value !== null) garden[k] = JSON.parse(value);
  }
  const shelves = includeShelves && storage.getItem(shelfKey);
  return {
    format,
    garden,
    ...(shelves ? { shelves: validateShelves(JSON.parse(shelves)) } : {}),
    history: JSON.parse(storage.getItem(libraryKey) || "{}"),
  };
}
function distinct(values) {
  return [...new Set(values)];
}
function validAddress(s) {
  return (
    typeof s === "string" &&
    (s === "/games/" || (/^https?:\/\//i.test(s) && !!siteUrl(s)))
  );
}
export function normalizeBackup(data) {
  const legacy = data?.format === "lyrain-history-1";
  if (
    !legacy &&
    (data?.format !== format ||
      !data.garden ||
      Array.isArray(data.garden) ||
      typeof data.garden !== "object")
  )
    throw Error("无法识别备份文件");
  const garden = {},
    input = legacy ? {} : data.garden;
  for (const k of keys) {
    if (!Object.hasOwn(input, k)) continue;
    const rows = input[k];
    if (!Array.isArray(rows)) throw Error("导航数据无效");
    if (k === "custom") {
      garden.custom = rows.map((row) => {
        if (
          !row ||
          typeof row.name !== "string" ||
          !row.name.trim() ||
          row.name.length > 36 ||
          typeof row.desc !== "string" ||
          row.desc.length > 70 ||
          !validAddress(row.url) ||
          row.url !== siteUrl(row.url)
        )
          throw Error("自定义网址格式无效");
        return { name: row.name, url: row.url, desc: row.desc };
      });
    } else {
      if (!rows.every(validAddress)) throw Error("备份中含有无效网址");
      garden[k] = distinct(rows);
    }
  }
  return {
    format,
    garden,
    ...(!legacy && Object.hasOwn(data, "shelves")
      ? { shelves: validateShelves(data.shelves) }
      : {}),
    history: mergeRecords(
      {},
      { format: "lyrain-history-1", history: data.history },
    ),
  };
}
export function restoreBackup(storage, data) {
  const incoming = normalizeBackup(data),
    local = snapshot(storage, !!incoming.shelves);
  const writes = new Map();
  for (const k of keys) {
    const source = incoming.garden[k];
    if (!source) continue;
    const existing = local.garden[k] || [];
    // Preserve local names and ordering. New entries are appended without duplicates.
    let merged;
    if (k === "custom") {
      const seen = new Set();
      merged = [...existing, ...source].filter(
        ({ url }) => !seen.has(url) && seen.add(url),
      );
    } else {
      merged = distinct([...existing, ...source]);
      if (k === "recent") merged = merged.slice(0, 12);
    }
    writes.set(gardenKey(k), JSON.stringify(merged));
  }
  if (Object.keys(incoming.history).length)
    writes.set(
      libraryKey,
      JSON.stringify(
        mergeRecords(local.history, {
          format: "lyrain-history-1",
          history: incoming.history,
        }),
      ),
    );
  if (incoming.shelves) {
    const current = local.shelves,
      next = incoming.shelves;
    const merged = validateShelves({
      list: current?.list ?? next.list,
      folders: [...(current?.folders || []), ...next.folders],
      pinned: [...(current?.pinned || []), ...next.pinned],
    });
    writes.set(shelfKey, JSON.stringify(merged));
  }
  const previous = [];
  try {
    for (const [key, value] of writes) {
      const old = storage.getItem(key);
      storage.setItem(key, value);
      previous.push([key, old]);
    }
  } catch {
    for (const [key, old] of previous.reverse())
      if (old === null) storage.removeItem(key);
      else storage.setItem(key, old);
    throw Error("浏览器存储空间不足或不允许写入");
  }
}
function counts({ garden: g, history, shelves }) {
  const list = Object.values(history);
  return (
    "导航收藏 " +
    (g.favorites?.length || 0) +
    " · 常用 " +
    (g.pins?.length || 0) +
    "\n自定义网址 " +
    (g.custom?.length || 0) +
    " · 最近访问 " +
    (g.recent?.length || 0) +
    "\n书影收藏 " +
    list.filter((r) => r.saved).length +
    " · 足迹 " +
    list.filter((r) => r.at).length +
    " · 书签 " +
    list.reduce((n, r) => n + (r.notes?.length || 0), 0) +
    (shelves
      ? "\n书架分组 " +
        shelves.folders.length +
        " · 置顶 " +
        shelves.pinned.length
      : "")
  );
}
export function openBackup() {
  const dialog = document.createElement("dialog");
  dialog.className = "portable";
  dialog.setAttribute("aria-label", "导航与书影备份");
  dialog.innerHTML = `<header><h2>导航与书影备份</h2><button aria-label="关闭">×</button></header>
    <p class="summary"></p>
    <p>包含网址、访问记录、书架分组、进度与笔记。备份是明文文件，请妥善保管。不会导出密码、本地书籍或影音文件。</p>
    <button class="center">个人数据中心 · 云同步与历史版本</button><div><button class="download">导出备份</button><button class="choose">选择备份文件</button>
    <input type="file" accept=".json,application/json" hidden></div>
    <p role="status"></p><button class="apply" hidden>确认合并并刷新</button>`;
  document.body.append(dialog);
  const find = (s) => dialog.querySelector(s);
  const file = find("input"),
    msg = find('[role="status"]'),
    apply = find(".apply");
  const get = () => normalizeBackup(snapshot(localStorage, true));
  dialog.onclose = () => dialog.remove();
  find("header button").onclick = () => dialog.close();
  try {
    find(".summary").textContent = "此浏览器\n" + counts(get());
  } catch {
    msg.textContent = "暂时无法读取本机记录。";
  }
  find(".center").onclick = async () => {
    const { openCenter } = await import("./cloud.js");
    openCenter();
  };
  find(".download").onclick = () => {
    try {
      const blob = new Blob([JSON.stringify(get())], {
        type: "application/json",
      });
      const a = document.createElement("a");
      a.download =
        "花庭备份-" + new Date().toISOString().slice(0, 10) + ".json";
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      msg.textContent = "无法导出，请检查浏览器存储权限和记录格式。";
    }
  };
  find(".choose").onclick = () => file.click();
  let pending;
  file.onchange = async () => {
    apply.hidden = true;
    const selected = file.files[0];
    if (!selected) return;
    file.value = "";
    pending = null;
    find(".choose").disabled = true;
    try {
      if (selected.size > 8 * 1024 * 1024)
        throw Error("请选择 8 MB 内的 JSON 备份");
      pending = normalizeBackup(JSON.parse(await selected.text()));
      msg.textContent =
        "待合并\n" +
        counts(pending) +
        "\n同一网址沿用本机名称和顺序，最近访问最多保留 12 条。同一作品保留较新记录。";
      apply.hidden = false;
    } catch (e) {
      msg.textContent = e instanceof SyntaxError ? "文件格式有误" : e.message;
    } finally {
      find(".choose").disabled = false;
    }
  };
  apply.onclick = () => {
    try {
      restoreBackup(localStorage, pending);
      location.reload();
    } catch (e) {
      msg.textContent = e.message;
    }
  };
  dialog.showModal();
}
