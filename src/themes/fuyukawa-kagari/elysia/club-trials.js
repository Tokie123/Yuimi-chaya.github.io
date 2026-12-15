import { beatAt } from "./club-state.js";

// Each round owns its timers and listeners. Cancelling a round cannot submit a result.
export function beginRound(id, field, feedback, play, finish) {
  const events = new AbortController();
  const signal = events.signal;
  const timeouts = new Set();
  let raf = 0;
  function later(fn, ms) {
    const job = setTimeout(() => {
      timeouts.delete(job);
      fn();
    }, ms);
    timeouts.add(job);
  }
  function cancel() {
    events.abort();
    timeouts.forEach(clearTimeout);
    cancelAnimationFrame(raf);
  }
  function end(score, detail) {
    cancel();
    field.querySelectorAll("button").forEach((b) => (b.disabled = true));
    finish(score, detail);
  }
  const el = (type, cls, t) => {
    const node = document.createElement(type);
    node.className = cls;
    node.textContent = t;
    return node;
  };
  const keyboard = (fn) =>
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.repeat || e.metaKey || e.altKey || e.ctrlKey || e.isComposing)
          return;
        if (
          e.key === " " &&
          e.target.matches("button:not([data-field] button)")
        )
          return;
        if (fn(e.key)) e.preventDefault();
      },
      { signal },
    );
  const report = (t) => (feedback.textContent = t);
  field.replaceChildren();
  if (id === "bell") {
    const target = el("button", "bell-pad", ""),
      ring = el("span", "bell-ring", ""),
      mark = el("b", "", "✦"),
      meter = el("div", "bell-meter", "");
    target.setAttribute("aria-label", "打拍子");
    target.append(ring, mark);
    field.append(target, meter);
    for (let i = 0; i < 12; i++) meter.append(el("i", "", ""));
    const period = 800;
    const zero = performance.now() + 450;
    let pulse = 0,
      hits = 0,
      attempt = 0;
    const notes = [0, 2, 4, 7, 9, 7, 4, 2, 0, 4, 2, 0];
    report("准备好，等光圈合拢");
    function tick(time) {
      const t = time - zero;
      const phase = Math.max(0, t / period);
      const index = Math.floor(phase);
      ring.style.transform = "scale(" + (1 + 1.12 * (1 - (phase % 1))) + ")";
      ring.style.opacity = String(0.42 + 0.58 * (phase % 1));
      if (index > pulse && index <= 12) {
        pulse = index;
        play(notes[index - 1]);
        mark.textContent = index;
        target.classList.add("on");
        later(() => target.classList.remove("on"), 170);
      }
      if (t > 12 * period + 300) {
        end(hits, "命中 " + hits + " / 12 拍");
        return;
      }
      raf = requestAnimationFrame(tick);
    }
    function tap() {
      const result = beatAt(performance.now() - zero, period);
      if (!result || result.beat <= attempt) return;
      attempt = result.beat;
      meter.children[attempt - 1].className = result.hit ? "hit" : "miss";
      if (result.hit) hits++;
      report(
        (result.hit ? "合拍！" : "稍早或稍晚啦") +
          "  ·  已命中 " +
          hits +
          " 拍",
      );
    }
    target.addEventListener(
      "pointerdown",
      (e) => {
        if (e.isPrimary && e.button === 0) tap();
      },
      { signal },
    );
    target.addEventListener(
      "click",
      (e) => {
        if (e.detail === 0) tap();
      },
      { signal },
    );
    keyboard((key) => {
      if (key === " ") {
        tap();
        return true;
      }
    });
    target.focus({ preventScroll: true });
    raf = requestAnimationFrame(tick);
  } else if (id === "pair") {
    const symbols = ["✿", "☾", "♬", "♥", "✦", "❄"];
    const deck = [...symbols, ...symbols];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const grid = el("div", "pair-grid", "");
    field.append(grid);
    let first = null,
      locked = false,
      turns = 0,
      pairs = 0;
    const status = () =>
      report("已配对 " + pairs + " / 6　剩余 " + (14 - turns) + " 次");
    status();
    deck.forEach((face, i) => {
      const tile = el("button", "", "❀");
      const flip = (open) => {
        tile.classList.toggle("up", open);
        tile.textContent = open ? face : "❀";
        tile.setAttribute(
          "aria-label",
          "第 " + (i + 1) + " 张，" + (open ? face : "未翻开"),
        );
      };
      flip(false);
      grid.append(tile);
      tile.addEventListener(
        "click",
        () => {
          if (locked || tile === first?.tile || tile.disabled) return;
          flip(true);
          play(symbols.indexOf(face) * 2);
          if (!first) {
            first = { tile, face, flip };
            return;
          }
          turns++;
          locked = true;
          const match = first.face === face;
          if (match) {
            pairs++;
            tile.disabled = first.tile.disabled = true;
            tile.classList.add("found");
            first.tile.classList.add("found");
          }
          status();
          if (pairs === 6) {
            end(21 - turns, turns + " 次配齐");
            return;
          }
          if (turns >= 14) {
            end(0, "已找到 " + pairs + " 对");
            return;
          }
          later(
            () => {
              if (!match) {
                first.flip(false);
                flip(false);
              }
              first = null;
              locked = false;
            },
            match ? 110 : 630,
          );
        },
        { signal },
      );
    });
  } else {
    const grid = el("div", "echo-grid", "");
    const sequence = [];
    const keys = [0, 4, 7, 12].map((note, i) => {
      const button = el("button", "", i + 1);
      grid.append(button);
      button.addEventListener("click", () => choose(i), { signal });
      return button;
    });
    field.append(grid);
    let step = 0,
      listening = true,
      cleared = 0;
    function flash(i) {
      keys[i].classList.add("lit");
      play([0, 4, 7, 12][i]);
      later(() => keys[i].classList.remove("lit"), 350);
    }
    function pattern() {
      listening = true;
      step = 0;
      while (sequence.length < cleared + 3)
        sequence.push(Math.floor(Math.random() * 4));
      report("先听星铃演奏 · 第 " + (cleared + 1) + " 组");
      keys.forEach((k) => k.setAttribute("aria-disabled", "true"));
      sequence.forEach((v, j) => later(() => flash(v), 550 + j * 610));
      later(
        () => {
          listening = false;
          keys.forEach((k) => k.setAttribute("aria-disabled", "false"));
          report("轮到你了 · 0 / " + sequence.length);
        },
        500 + sequence.length * 610,
      );
    }
    function choose(i) {
      if (listening) return;
      flash(i);
      if (i !== sequence[step]) {
        end(
          cleared,
          "完成 " +
            cleared +
            " 组 · 这一组是 " +
            sequence.map((n) => n + 1).join(" "),
        );
        return;
      }
      step++;
      report("轮到你了 · " + step + " / " + sequence.length);
      if (step === sequence.length) {
        cleared++;
        if (cleared === 4) {
          end(4, "全部 4 组完成");
          return;
        }
        listening = true;
        keys.forEach((k) => k.setAttribute("aria-disabled", "true"));
        report("答对了！下一组稍长一点");
        later(pattern, 680);
      }
    }
    keyboard((k) => {
      if (/^[1-4]$/.test(k)) {
        choose(Number(k) - 1);
        return true;
      }
    });
    pattern();
  }
  return cancel;
}
