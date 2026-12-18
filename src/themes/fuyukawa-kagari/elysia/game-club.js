import { games, retiredIds } from "./arcade";
import {
  readJournal,
  dayOf,
  daily,
  modes,
  scoreLabel,
  complete,
  aggregate,
  achievements,
  candidates,
} from "./club-state";
import { beginRound } from "./club-trials";

const STORE = "lyrain-arcade-journal-v1";
const formatTime = (ms) =>
  ms < 60000
    ? Math.floor(ms / 1000) + " 秒"
    : (ms >= 3600000 ? Math.floor(ms / 3600000) + " 小时 " : "") +
      (Math.floor(ms / 60000) % 60) +
      " 分钟";
const allGames = [...games, ...modes];
const journalCatalog = [...games, ...retiredIds.map((id) => ({ id }))];
const make = (tag, text, cls = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
};
export function mountClub(root, { on, favorites, open }) {
  const $ = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const panel = $(".club-panel"),
    field = $("[data-field]"),
    feedback = $("[data-feedback]");
  const temporary = () => {
    $("[data-temporary]").hidden = false;
  };
  let journal = readJournal(null, journalCatalog);
  try {
    journal = readJournal(
      JSON.parse(localStorage.getItem(STORE)),
      journalCatalog,
    );
  } catch {
    temporary();
  }
  let current = null,
    stamp = null,
    elapsed = 0,
    remind = false;
  let view = "",
    audio = null,
    mute = false,
    round = null,
    resume = null,
    mode = daily(dayOf()),
    today = dayOf();
  const buddy = $("[data-speech]");
  const say = (text) => {
    buddy.textContent = text;
  };
  function refresh() {
    today = dayOf();
    $("[data-today]").textContent = daily(today).name;
    $("[data-reward]").textContent = journal.won === today ? "已完成" : "+50";
  }
  function save() {
    // A second tab can finish a challenge while a game here is still open.
    try {
      const other = readJournal(
        JSON.parse(localStorage.getItem(STORE)),
        journalCatalog,
      );
      journal.won = Math.max(journal.won, other.won);
      journal.awards = Math.max(journal.awards, other.awards);
      journal.medals = [...new Set([...journal.medals, ...other.medals])];
      for (const { id } of modes)
        journal.best[id] = Math.max(journal.best[id], other.best[id]);
      for (const [id, entry] of Object.entries(other.history)) {
        const row = journal.history[id];
        if (!row) journal.history[id] = entry;
        else
          for (const key of ["at", "count", "ms"])
            row[key] = Math.max(row[key], entry[key]);
      }
    } catch {}
    const earned = achievements(journal, games, favorites.size).filter(
      (b) => b.unlocked && !journal.medals.includes(b.name),
    );
    for (const badge of earned) journal.medals.push(badge.name);
    try {
      localStorage.setItem(STORE, JSON.stringify(journal));
    } catch {
      temporary();
    }
    refresh();
    return earned.map((b) => b.name);
  }
  const announce = (badges) => {
    if (badges.length)
      say("点亮了「" + badges.join("」「") + "」！去档案看看吧。");
  };
  function tick() {
    if (!current) return;
    const now = performance.now();
    if (stamp !== null) {
      const d = Math.max(0, Math.round(now - stamp));
      journal.history[current].ms += d;
      elapsed += d;
      if (elapsed >= 25 * 60000) {
        elapsed = 0;
        remind = true;
        const note = $(".club-break");
        note.hidden = false;
        clearTimeout(breakTimer);
        breakTimer = setTimeout(() => {
          note.hidden = true;
        }, 5000);
      }
    }
    stamp = document.hidden ? null : now;
    return save();
  }
  let pending = [],
    breakTimer;
  function stop() {
    if (!current) return;
    tick();
    current = null;
    stamp = null;
    $(".club-break").hidden = true;
    if (remind) {
      say("玩了好一会儿啦，陪我看看远处的风景吧。");
      remind = false;
    } else if (pending.length) announce(pending);
    else say("欢迎回来！点一下「最近玩过」，就能找到刚刚那一款。");
    pending = [];
  }
  function loaded(id) {
    if (current === id) return;
    stop();
    current = id;
    const row = (journal.history[id] ??= { count: 0, ms: 0 });
    row.at = Date.now();
    row.count++;
    stamp = document.hidden ? null : performance.now();
    pending = save();
  }
  function saved() {
    announce(save());
  }
  const lines = [
    "想打歌还是合数字？拿不定主意就抽一款吧。",
    "花笺配对时，试试先记住四个角。",
    "喜欢的游戏点颗心，下次一眼就能找到。",
    "节拍的秘密？光圈和花心重合时就按下去♪",
  ];
  let speech = 0;
  on($("[data-guide]"), "click", () => say(lines[++speech % lines.length]));
  say(
    journal.won === today ? "今天的水晶花已经收好啦。再玩一局吗？" : lines[0],
  );
  saved();

  function profile() {
    const stats = aggregate(journal, games),
      medals = achievements(journal, games, favorites.size);
    const title = journal.medals.at(-1) || "花庭新客";
    const rows = [
      ["称号", title],
      ["前台时间", formatTime(stats.ms)],
      ["玩过的游戏", stats.opened + " / " + games.length],
      ["常玩类型", stats.genre],
      ["收藏", favorites.size + " 款"],
      ["水晶花", journal.awards * 50 + " 朵"],
    ];
    $(".club-stats").replaceChildren(
      ...rows.map(([label, value]) => {
        const item = make("div", "");
        item.append(make("small", label), make("b", value));
        return item;
      }),
    );
    $("[data-high]").replaceChildren(
      ...modes.map((m) => {
        const item = make("button", m.name);
        item.append(make("b", scoreLabel(m.id, journal.best[m.id])));
        item.onclick = () => show("daily", m);
        return item;
      }),
    );
    $("[data-medals]").textContent =
      "成就 · " +
      medals.filter((b) => b.unlocked).length +
      " / " +
      medals.length;
    $(".club-medals").replaceChildren(
      ...medals.map(({ name, desc, unlocked }) => {
        const item = make("div", "", unlocked ? "earned" : "");
        item.append(
          make("b", (unlocked ? "✦ " : "◇ ") + name),
          make("small", desc),
        );
        return item;
      }),
    );
  }
  function recent() {
    const list = allGames
      .filter((g) => journal.history[g.id])
      .sort((a, b) => journal.history[b.id].at - journal.history[a.id].at);
    const container = $("[data-recent]");
    if (!list.length) {
      container.replaceChildren(make("p", "还没有记录，来花庭挑一款游戏吧。"));
      return;
    }
    container.replaceChildren(
      ...list.map((g) => {
        const row = journal.history[g.id],
          btn = make("button", "", "recent-entry");
        if (g.url) {
          const img = make("img", "");
          img.src = "/arcade/" + g.id + ".svg";
          img.alt = "";
          btn.append(img);
        } else btn.append(make("span", "✧", "recent-gem"));
        const date = new Date(row.at).toLocaleString("zh-CN", {
          month: "numeric",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
        const name = make("span", "");
        name.append(
          make("b", g.name),
          make("small", date + " · " + formatTime(row.ms)),
        );
        btn.append(name, make("span", "再玩 ›"));
        btn.onclick = () => {
          if (g.url) {
            panel.close();
            open(g);
          } else show("daily", g);
        };
        return btn;
      }),
    );
  }

  const filters = new Set();
  let chosen = null,
    drawTimer;
  const pool = () => candidates(games, journal.history, filters);
  function resetDraw() {
    clearTimeout(drawTimer);
    chosen = null;
    const available = pool();
    $("[data-roll]").disabled = !available.length;
    $("[data-roll]").textContent = "抽取游戏";
    $("[data-launch]").hidden = $("[data-drawn]").hidden = true;
    $("[data-crystal]").hidden = false;
    $(".draw-art").classList.remove("rolling");
    $("[data-result]").textContent = available.length
      ? "让水晶帮你挑一款"
      : "没有匹配的游戏";
    $("[data-choices]").textContent = available.length
      ? "可抽取 " + available.length + " 款"
      : "取消一个条件，再试试吧";
    for (const b of all("[data-pref]"))
      b.setAttribute("aria-pressed", String(filters.has(b.dataset.pref)));
  }
  for (const b of all("[data-pref]"))
    on(b, "click", () => {
      const key = b.dataset.pref;
      if (filters.has(key)) filters.delete(key);
      else {
        if (key === "轻松入门") filters.delete("进阶挑战");
        if (key === "进阶挑战") filters.delete("轻松入门");
        filters.add(key);
      }
      resetDraw();
    });
  on($("[data-roll]"), "click", () => {
    const options = pool(),
      list = options.length > 1 ? options.filter((g) => g !== chosen) : options;
    if (!list.length) return;
    chosen = list[Math.floor(Math.random() * list.length)];
    $("[data-drawn]").hidden =
      $("[data-roll]").disabled =
      $("[data-launch]").hidden =
        true;
    $("[data-crystal]").hidden = false;
    $(".draw-art").classList.add("rolling");
    $("[data-result]").textContent = "花瓣落在了……";
    drawTimer = setTimeout(
      () => {
        $(".draw-art").classList.remove("rolling");
        $("[data-crystal]").hidden = true;
        $("[data-drawn]").src = "/arcade/" + chosen.id + ".svg#play";
        $("[data-result]").textContent = chosen.name;
        $("[data-choices]").textContent = [
          chosen.group,
          chosen.input,
          chosen.duration,
          chosen.level,
        ].join(" · ");
        $("[data-roll]").textContent = "再抽一次";
        $("[data-drawn]").hidden =
          $("[data-roll]").disabled =
          $("[data-launch]").hidden =
            false;
      },
      matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 850,
    );
  });
  on($("[data-launch]"), "click", () => {
    if (chosen) {
      panel.close();
      open(chosen);
    }
  });

  function tone(note) {
    if (!audio || mute) return;
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    osc.frequency.value = 440 * 2 ** (note / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.31);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.33);
  }
  function release() {
    if (!round) return;
    round();
    round = null;
    stop();
    if (resume) {
      resume.play().catch(() => {});
      resume = null;
    }
    $("[data-begin]").disabled = false;
  }
  const modeButtons = modes.map((m) => {
    const button = make("button", m.name);
    on(button, "click", () => {
      if (m !== mode) show("daily", m);
    });
    return button;
  });
  $(".club-modes").append(...modeButtons);
  function task() {
    modeButtons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(modes[i] === mode));
      b.textContent = (modes[i] === daily(today) ? "✦ " : "") + modes[i].name;
    });
    $("[data-objective]").textContent = mode.goal;
    $("[data-prize]").textContent =
      mode !== daily(today)
        ? "练习场"
        : journal.won === today
          ? "今日已完成"
          : "今日 · 50 朵水晶花";
  }
  function ready() {
    release();
    task();
    field.replaceChildren(
      make(
        "div",
        mode.id === "bell" ? "♫" : mode.id === "echo" ? "✦" : "❀",
        "trial-symbol",
      ),
      make("p", mode.hint),
    );
    feedback.textContent =
      "个人最佳 · " + scoreLabel(mode.id, journal.best[mode.id]);
    $("[data-begin]").textContent = "开始挑战";
  }
  on($("[data-sound]"), "click", (e) => {
    mute = !mute;
    e.currentTarget.setAttribute("aria-pressed", String(!mute));
    e.currentTarget.textContent = mute ? "音效关" : "音效开";
  });
  on($("[data-begin]"), "click", () => {
    if (round) return;
    const radio = document.querySelector("#player");
    if (radio && !radio.paused && !radio.ended) {
      resume = radio;
      radio.pause();
    }
    loaded(mode.id);
    const startDay = dayOf();
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {}
    $("[data-begin]").disabled = true;
    round = beginRound(mode.id, field, feedback, tone, (score, detail) => {
      release();
      const { improved, passed, award } = complete(
        journal,
        mode.id,
        score,
        startDay,
        dayOf(),
      );
      const badges = save();
      task();
      const line = award
        ? "今日达标，收获 50 朵水晶花！"
        : passed
          ? "挑战成功！"
          : journal.failures >= 2
            ? "休息一下，换种玩法吧。"
            : "差一点点，再试试吧。";
      const record = improved ? "新纪录！" : "";
      feedback.textContent =
        detail +
        " · " +
        record +
        line +
        (badges.length ? " ✦ " + badges.join("、") : "");
      say(record + line);
      $("[data-begin]").textContent = "再来一局";
      if (passed) tone(12);
    });
  });
  function show(name, selected = daily(dayOf())) {
    view = name;
    refresh();
    all("[data-page]").forEach(
      (node) => (node.hidden = node.dataset.page !== name),
    );
    $("#club-title").textContent = {
      daily: "每日挑战",
      profile: "游戏档案",
      recent: "最近玩过",
      draw: "随机一局",
    }[name];
    if (name === "daily") {
      mode = selected;
      ready();
    }
    if (name === "recent") recent();
    if (name === "profile") profile();
    if (name === "draw") resetDraw();
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  all("[data-club]").forEach((b) => on(b, "click", () => show(b.dataset.club)));
  on($("[data-dismiss]"), "click", () => panel.close());
  on(panel, "close", () => {
    release();
    clearTimeout(drawTimer);
    view = "";
  });
  function pause() {
    if (round) {
      ready();
      feedback.textContent = "切到后台后本轮已停止，重新开始即可。";
    }
    tick();
  }
  on(document, "visibilitychange", () => {
    if (document.hidden) pause();
    else {
      tick();
      refresh();
      if (view === "daily") task();
    }
  });
  on(window, "pagehide", pause);
  on(window, "storage", (e) => {
    if (e.key === STORE && !current) {
      try {
        journal = readJournal(JSON.parse(e.newValue), journalCatalog);
        refresh();
        if (view === "profile") profile();
      } catch {}
    }
  });
  const heartbeat = setInterval(() => {
    const change = today !== dayOf();
    tick();
    if (change) {
      refresh();
      if (view === "daily") task();
    }
  }, 15000);
  return {
    loaded,
    stop,
    saved,
    dispose() {
      release();
      stop();
      clearInterval(heartbeat);
      clearTimeout(drawTimer);
      clearTimeout(breakTimer);
      audio?.close().catch(() => {});
    },
  };
}
