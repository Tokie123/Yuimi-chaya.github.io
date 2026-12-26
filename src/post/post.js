const $ = (id) => document.getElementById(id);
const desk = $("desk"),
  form = $("letter"),
  body = $("body"),
  when = $("when");
const prefix = "lyrain-star-post-v1-";
let selected;
function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
const welcome = {
  who: "造花庭的人，和路过的你",
  body: "昨晚，末班车的站长托我捎来一件失物。\n\n是一小块亮着的窗子。里面有人在深夜挪动一朵花，来来回回，最后只挪了两个像素。\n\n我把窗子安在海边。现在，每当有人在这里读完一页书，海面就会多一颗星星。\n\n今晚换我值班。你去睡吧，花我会浇的。\n\n白猫邮差　爪印代签",
};
function mail() {
  const letters = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const l = JSON.parse(localStorage.getItem(key));
        if (
          typeof l.who === "string" &&
          typeof l.body === "string" &&
          /^\d{4}-\d\d-\d\d$/.test(l.when)
        )
          letters.push({ ...l, key });
      } catch {
        /* A damaged letter must not hide the other letters. */
      }
    }
  } catch {
    return null;
  }
  return letters.sort((a, b) => a.when.localeCompare(b.when));
}
function updateBadge(letters = mail()) {
  const n = letters?.filter((l) => l.when <= day()).length;
  $("badge").textContent = n ? String(n) : "";
}
function show(id, title) {
  for (const panel of ["box", "preview", "letter"])
    $(panel).hidden = panel !== id;
  $("subject").textContent = title;
  $("notice").textContent = "";
  if (!desk.open) desk.showModal();
  desk.scrollTop = 0;
  $("close").focus();
}
function preview(l, sealed = false) {
  selected = l;
  const locked = l.when > day();
  show("preview", sealed ? "信已封好" : "致 " + l.who);
  $("text").textContent = locked
    ? "给「" +
      l.who +
      "」的信已经收进邮筒。\n请在 " +
      l.when +
      " 回到这台设备，用同一个浏览器拆信。"
    : l.body;
  const extra=$("keepsake");extra.replaceChildren();
  if(!locked){
  if(typeof l.work==="string"&&l.work)extra.append(document.createTextNode("那时喜欢的作品 · "+l.work));
  if(typeof l.wall==="string"&&/^[ABCDE]$/.test(l.wall)){
  const art=new Image();art.alt="信中壁纸 "+l.wall;art.src="/elysia/"+l.wall+"-card.webp";extra.append(art);}
  }
  $("date").textContent = l.when
    ? l.created + " 写下　·　" + l.when + " 可拆"
    : "海岸支局　/　第 001 号来信";
  $("erase").hidden = !l.key;
  $("preview").querySelector(".export").hidden = locked;
}
function inbox() {
  const letters = mail();
  updateBadge(letters);
  show("box", "我的信箱");
  const list = $("letters");
  list.replaceChildren();
  if (!letters)
    $("notice").textContent = "无法访问浏览器存储，仍可写信并保存明信片。";
  for (const l of [welcome, ...(letters || [])]) {
    const button = document.createElement("button");
    const note = document.createElement("small");
    button.textContent = l === welcome ? "白猫邮差的来信" : l.who;
    note.textContent =
      l === welcome
        ? "随时可拆　→"
        : l.when + (l.when > day() ? " 拆封" : " 已到达");
    button.append(note);
    button.onclick = () => preview(l);
    list.append(button);
  }
}
$("welcome").onclick = () => preview(welcome);
$("inbox").onclick = $("back").onclick = inbox;
$("close").onclick = () => desk.close();
desk.addEventListener("click", (e) => {
  if (e.target === desk) desk.close();
});
$("erase").onclick = () => {
  if (!selected?.key || !confirm("确定永久删除这封信吗？")) return;
  try {
    localStorage.removeItem(selected.key);
    inbox();
  } catch {
    $("notice").textContent = "无法删除，请检查浏览器权限。";
  }
};
const prompts = [
  "今天有一件小事，我想让你记得……",
  "那时让你睡不着的事，后来怎么样了？",
  "上一次看海的时候，你在想谁？",
  "如果明天可以休息一整天，我想……",
];
let prompt = 0;
$("prompt").onclick = () => {
  body.placeholder = prompts[++prompt % prompts.length];
  body.focus();
};
body.oninput = () => {
  $("counter").textContent = body.value.length + " / 420";
};
$("write").onclick = () => {
  when.min = day();
  if (!when.value || when.value < when.min) when.value = day(7);
  show("letter", "给未来写一封信");
};
function draft() {
  if (!form.reportValidity()) return;
  if (!$("who").value.trim() || !body.value.trim() || when.value < day()) {
    $("notice").textContent = "请填写收信人、正文和不早于今天的日期。";
    return;
  }
  return {
    work:$("enclosed-work").value,wall:$("enclosed-wall").value,
    who: $("who").value.trim(),
    body: body.value.trim(),
    created: day(),
    when: when.value,
  };
}
form.onsubmit = (e) => {
  e.preventDefault();
  const l = draft();
  if (!l) return;
  try {
    const key = prefix + crypto.getRandomValues(new Uint32Array(4)).join("-");
    localStorage.setItem(key, JSON.stringify(l));
    form.reset();
    body.oninput();
    updateBadge();
    preview({ ...l, key }, l.when > day());
  } catch {
    $("notice").textContent = "浏览器未能保存信件。请先保存明信片，避免丢失。";
  }
};
function refresh() {
  if (desk.open && !$("box").hidden) inbox();
  else updateBadge();
}
window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
updateBadge();

async function postcard(l) {
  await $("sea").decode();
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  const font = '38px "Songti SC", SimSun, serif';
  c.font = font;
  const lines = [];
  for (const paragraph of l.body.split("\n")) {
    let line = "";
    for (const ch of paragraph) {
      if (c.measureText(line + ch).width > 1030) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
    lines.push(line);
  }
  if (lines.length > 80) throw Error("lines");
  canvas.width = 1200;
  canvas.height = 1070 + lines.length * 67;
  c.fillStyle = "#fff8ee";
  c.fillRect(0, 0, 1200, canvas.height);
  c.drawImage($("sea"), 0, 0, 1200, 675);
  c.fillStyle = "#8a435b";
  c.font = "24px Georgia,serif";
  c.fillText("✦   LYRAIN    /    花庭星邮局", 80, 747);
  c.textAlign = "right";
  c.fillText(
    l.when ? l.created + "  →  " + l.when : "海岸支局    № 001",
    1120,
    747,
  );
  c.textAlign = "left";
  c.fillStyle = "#302b45";
  c.font = 'bold 46px "Songti SC", SimSun,serif';
  c.fillText("致 " + l.who, 80, 857, 1030);
  c.font = font;
  lines.forEach((line, i) => c.fillText(line, 80, 948 + i * 67, 1040));
  c.fillStyle = "#8a435b";
  c.font = "24px Georgia";
  c.fillText("LYRAIN.CN    /    NIGHT POST", 80, canvas.height - 66);
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "花庭星邮局-" + day() + ".png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
for (const button of document.querySelectorAll(".export"))
  button.onclick = async () => {
    const l = form.hidden ? selected : draft();
    if (!l || (form.hidden && l.when > day())) return;
    button.disabled = true;
    $("notice").textContent = "正在制作明信片…";
    try {
      await postcard(l);
      $("notice").textContent = "明信片已生成，请查看浏览器下载。";
    } catch (e) {
      $("notice").textContent =
        e.message === "lines"
          ? "换行过多，请减少空行后再导出。"
          : "明信片生成失败，请检查插画是否加载完成。";
    } finally {
      button.disabled = false;
    }
  };
try{
const history=JSON.parse(localStorage.getItem("lyrain-library-history")||"{}");
for(const [k,row] of Object.entries(history))if(row.saved){
const t=row.title||k.split(":")[1];$("enclosed-work").add(new Option(t,t));}
if(new URLSearchParams(location.search).get("capsule")==="1"){
$("write").click();document.querySelector(".enclose").open=true;
$("enclosed-wall").value="ABCDE"[Number(localStorage.getItem("lyrain-ely3-wall"))]||"A";
}
}catch{}
