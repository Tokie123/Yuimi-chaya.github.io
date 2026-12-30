import { dayKey, durationLabel } from "../library/moments.js";
import {
  storageKey,
  parseNotes,
  changeMonth,
  importNotes,
  recap,
} from "./notebook.js";
const $ = (id) => document.getElementById(id);
const status = $("notice"),
  form = $("entry"),
  body = $("thought"),
  month = $("month"),
  day = $("day"),
  kind = $("kind");
const say = (text) => (status.textContent = text);
let editing = null;
const today = () => dayKey();
const load = () => parseNotes(localStorage.getItem(storageKey) || "[]");
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem("lyrain-library-" + k)) || {};
  } catch {
    return {};
  }
};
function node(tag, text, cls) {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
function reset() {
  editing = null;
  body.value = "";
  day.value = today();
  kind.selectedIndex = 0;
  $("save-entry").textContent = "收进手帐";
  $("cancel").hidden = true;
}
function commit(rows) {
  localStorage.setItem(
    storageKey,
    JSON.stringify(parseNotes(JSON.stringify(rows))),
  );
}
function writeError() {
  say("保存失败。请检查浏览器存储权限和剩余空间，原记录已保留。");
}
function refresh() {
  let rows = [];
  try {
    rows = load();
  } catch {
    say("无法读取本地手帐，已停止写入。请检查浏览器存储或备份。");
  }
  const m = month.value;
  const view = rows
    .filter((n) => n.date.startsWith(m + "-"))
    .sort((a, b) => b.date.localeCompare(a.date));
  const recapData = recap(read("stats"), read("hearts"), m);
  const { books, shows, likes, book, anime } = recapData;
  $("prev-month").disabled = m === "1900-01";
  $("next-month").disabled = m >= today().slice(0, 7);
  $("entry-count").textContent = view.length + " 条";
  $("read-time").textContent = durationLabel(book);
  $("watch-time").textContent = durationLabel(anime);
  $("activity").replaceChildren();
  for (const [label, works] of [
    ["读过", books],
    ["追过", shows],
    ["喜欢", likes],
  ]) {
    if (!works.length) continue;
    const line = node("p", label + " · ");
    for (const item of works) {
      const link = node("a", item.title);
      link.href =
        ["book", "anime"].includes(item.kind) &&
        item.id.startsWith(item.kind + ":")
          ? "/library/?type=" +
            item.kind +
            "#read=" +
            encodeURIComponent(item.id)
          : "/library/?q=" + encodeURIComponent(item.title);
      line.append(link);
    }
    $("activity").append(line);
  }
  const list = $("pages");
  list.replaceChildren();
  if (!view.length)
    list.append(
      node(
        "p",
        "这个月还有空白页。记下一句台词带来的感受，或者今天修好的一个小问题。",
        "hint",
      ),
    );
  for (const row of view) {
    const article = document.createElement("article"),
      top = node("div", "", "row"),
      actions = node("div", "", "actions");
    const edit = node("button", "编辑"),
      remove = node("button", "删除");
    edit.onclick = () => {
      if (
        body.value.trim() &&
        !confirm("切换记录会放弃当前未保存的文字。继续吗？")
      )
        return;
      editing = row;
      body.value = row.body;
      kind.value = row.kind;
      day.value = row.date;
      $("cancel").hidden = false;
      $("save-entry").textContent = "保存修改";
      say("");
      body.focus();
    };
    remove.onclick = () => {
      if (!confirm("删除 " + row.date + " 的这条手帐吗？")) return;
      try {
        const latest = load();
        if (!latest.some((n) => same(n, row))) return conflict();
        commit(latest.filter((n) => n.id !== row.id));
        if (editing?.id === row.id) reset();
        refresh();
        say("已删除。");
      } catch {
        writeError();
      }
    };
    actions.append(edit, remove);
    top.append(node("small", row.date + "　/　" + row.kind), actions);
    article.append(top, node("p", row.body));
    list.append(article);
  }
  const year = m.slice(0, 4),
    yearRows = rows.filter((n) => n.date.startsWith(year + "-"));
  $("year-title").textContent =
    year + " 年 · 共 " + yearRows.length + " 条手帐";
  const months = [...new Set(yearRows.map((n) => n.date.slice(0, 7)))].sort();
  $("year-months").replaceChildren();
  for (const ym of months) {
    const b = node(
      "button",
      Number(ym.slice(5)) +
        " 月 · " +
        yearRows.filter((n) => n.date.startsWith(ym)).length +
        " 条",
      "soft",
    );
    b.onclick = () => jump(ym);
    $("year-months").append(b);
  }
  if (!months.length)
    $("year-months").append(node("p", "本年还没有写下手帐。"));
}
const same = (a, b) =>
  a.id === b.id && a.date === b.date && a.kind === b.kind && a.body === b.body;
function conflict() {
  refresh();
  say(
    "原记录已在其他页面变动，本次没有覆盖。请先复制输入框中的文字，再重新编辑。",
  );
}
function jump(m) {
  if (!/^\d{4}-\d{2}$/.test(m) || m < "1900-01" || m > today().slice(0, 7))
    return;
  month.value = m;
  refresh();
  if (!editing && !body.value)
    day.value = m === today().slice(0, 7) ? today() : m + "-01";
}
form.onsubmit = (e) => {
  e.preventDefault();
  if (!body.value.trim()) return say("先写几个字吧。");
  const note = {
    id:
      editing?.id ||
      crypto.randomUUID?.() ||
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2),
    body: body.value.trim(),
    kind: kind.value,
    date: day.value,
  };
  try {
    const rows = load();
    if (editing && !rows.some((n) => same(n, editing))) return conflict();
    if (!editing && rows.length >= 5000)
      return say("手帐已满，请先导出备份并整理旧记录。");
    commit(
      editing
        ? rows.map((n) => (n.id === note.id ? note : n))
        : [note, ...rows],
    );
    reset();
    jump(note.date.slice(0, 7));
    say("已保存在此浏览器。");
  } catch {
    writeError();
  }
};
$("cancel").onclick = () => {
  reset();
  say("已取消编辑。");
};
$("prev-month").onclick = () => jump(changeMonth(month.value, -1));
$("next-month").onclick = () => jump(changeMonth(month.value, 1));
$("this-month").onclick = () => jump(today().slice(0, 7));
month.onchange = () => {
  if (month.value && month.validity.valid) jump(month.value);
  else jump(today().slice(0, 7));
};
$("export").onclick = () => {
  try {
    const file = new Blob(
      [JSON.stringify({ format: storageKey, notes: load() }, null, 2)],
      { type: "application/json" },
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "花庭手帐-" + today() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  } catch {
    say("无法导出，请检查本地手帐。");
  }
};
$("import").onchange = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  e.target.value = "";
  if (file.size > 12 * 1024 * 1024) return say("请选择小于 12 MB 的手帐文件。");
  try {
    const json = await file.text(),
      old = load(),
      merged = importNotes(old, json);
    const added = merged.slice(old.length);
    if (!added.length) return say("没有新的记录，现有手帐已保留。");
    if (added.some((n) => n.date > today())) throw Error();
    commit(merged);
    jump(
      added
        .map((n) => n.date)
        .sort()
        .at(-1)
        .slice(0, 7),
    );
    say("已导入 " + added.length + " 条，重复记录保留本机版本。");
  } catch {
    say("导入失败，请检查文件格式、日期和可用空间。本机记录未被替换。");
  }
};
function syncDate() {
  day.max = today();
  month.max = today().slice(0, 7);
}
const fromWeek = new URLSearchParams(location.search).get("week");
const prompt = JSON.parse($("prompts").textContent).find(
  ([id]) => id === fromWeek,
);
if (prompt) {
  $("prompt").hidden = false;
  $("prompt").querySelector("p").textContent = prompt[1];
  $("prompt").querySelector("a").href = "/weekly/#issue-" + prompt[0];
}
reset();
syncDate();
jump(month.max);
$("private-desk").hidden = false;
window.addEventListener("pageshow", () => {
  syncDate();
  refresh();
});
window.addEventListener("storage", (e) => {
  if (
    [
      null,
      storageKey,
      "lyrain-library-stats",
      "lyrain-library-hearts",
    ].includes(e.key)
  )
    refresh();
});
