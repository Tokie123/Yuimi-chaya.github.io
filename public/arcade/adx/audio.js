// Tiny Web Audio synth used by ADX: every sound in the game (music and hit
// effects) is generated procedurally, so there are no audio downloads.

export function createAudio() {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let noiseBuf = null;
  let run = null;
  const AC = window.AudioContext || window.webkitAudioContext;
  // Browsers without Web Audio (or where it is blocked) still get a working
  // game: everything runs off a plain performance-clock fallback.
  const hasAudio = typeof AC === "function";

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clock = () => performance.now() / 1000;

  function ensure() {
    if (ctx || !hasAudio) return ctx;
    ctx = new AC({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = 0.92;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    master.connect(comp);
    comp.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(master);
    const len = Math.floor(ctx.sampleRate * 1.2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let seed = 0x1234567;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    return ctx;
  }

  function unlock() {
    if (!hasAudio) return;
    try {
      ensure();
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    } catch {
      /* audio unavailable: the game falls back to the silent clock */
    }
  }

  // ---- voice helpers -------------------------------------------------------
  function noise(when, dur, off, sources, dest) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.loopStart = 0;
    s.loopEnd = noiseBuf.duration;
    s.connect(dest);
    s.start(when, (off || 0) % 1);
    s.stop(when + dur + 0.03);
    if (sources) sources.push(s);
    return s;
  }

  function makeDest(runObj) {
    return runObj ? runObj.bus : sfxBus;
  }

  function vKick(when, g, runObj, dest, send) {
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(168, when);
    o.frequency.exponentialRampToValueAtTime(46, when + 0.12);
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.92 * g, when + 0.006);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.27);
    o.connect(gn);
    gn.connect(dest);
    o.start(when);
    o.stop(when + 0.3);
    runObj.sources.push(o);
    const nf = ctx.createBiquadFilter();
    nf.type = "lowpass";
    nf.frequency.value = 1600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.16 * g, when);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.022);
    nf.connect(ng);
    ng.connect(dest);
    noise(when, 0.03, 0.3, runObj.sources, nf);
  }

  function vSnare(when, g, runObj, dest) {
    const nf = ctx.createBiquadFilter();
    nf.type = "highpass";
    nf.frequency.value = 1500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, when);
    ng.gain.exponentialRampToValueAtTime(0.46 * g, when + 0.005);
    ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.17);
    nf.connect(ng);
    ng.connect(dest);
    noise(when, 0.19, 0.12, runObj.sources, nf);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(198, when);
    o.frequency.exponentialRampToValueAtTime(140, when + 0.07);
    og.gain.setValueAtTime(0.0001, when);
    og.gain.exponentialRampToValueAtTime(0.3 * g, when + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    o.connect(og);
    og.connect(dest);
    o.start(when);
    o.stop(when + 0.11);
    runObj.sources.push(o);
  }

  function vClap(when, g, runObj, dest) {
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1180;
    f.Q.value = 1.1;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.5 * g, when + 0.004);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    f.connect(gn);
    gn.connect(dest);
    noise(when, 0.18, 0.55, runObj.sources, f);
  }

  function vHat(when, g, open, runObj, dest) {
    const dur = open ? 0.27 : 0.055;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = open ? 6800 : 8200;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime((open ? 0.2 : 0.14) * g, when + 0.003);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    f.connect(gn);
    gn.connect(dest);
    noise(when, dur, 0.2 + Math.random() * 0.5, runObj.sources, f);
  }

  function vCrash(when, g, runObj, dest) {
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 4200;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.3 * g, when + 0.006);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 1.3);
    f.connect(gn);
    gn.connect(dest);
    noise(when, 1.32, 0.7, runObj.sources, f);
  }

  function vBass(when, note, dur, g, wave, runObj, dest) {
    const w = wave || "sawtooth";
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const gn = ctx.createGain();
    o.type = w;
    o.frequency.setValueAtTime(mtof(note), when);
    f.type = "lowpass";
    f.Q.value = 3.5;
    const cut = w === "triangle" ? 420 : w === "square" ? 760 : 640;
    f.frequency.setValueAtTime(cut * 2.1, when);
    f.frequency.exponentialRampToValueAtTime(cut * 0.85, when + Math.max(0.06, dur * 0.8));
    const peak = (w === "square" ? 0.22 : 0.32) * g;
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(peak, when + 0.008);
    gn.gain.setValueAtTime(peak * 0.85, when + Math.max(0.02, dur - 0.045));
    gn.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.04);
    o.connect(f);
    f.connect(gn);
    gn.connect(dest);
    o.start(when);
    o.stop(when + dur + 0.07);
    runObj.sources.push(o);
    const s = ctx.createOscillator();
    const sg = ctx.createGain();
    s.type = "sine";
    s.frequency.setValueAtTime(mtof(note > 45 ? note - 12 : note), when);
    sg.gain.setValueAtTime(0.0001, when);
    sg.gain.exponentialRampToValueAtTime(0.2 * g, when + 0.012);
    sg.gain.setValueAtTime(0.18 * g, when + Math.max(0.02, dur - 0.045));
    sg.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.045);
    s.connect(sg);
    sg.connect(dest);
    s.start(when);
    s.stop(when + dur + 0.08);
    runObj.sources.push(s);
  }

  function vPad(when, notes, dur, g, wave, cut, runObj, dest) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cut || 1100;
    f.Q.value = 0.7;
    const gn = ctx.createGain();
    const peak = (0.085 * g) / Math.sqrt(Math.max(1, notes.length));
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.linearRampToValueAtTime(peak, when + Math.min(0.24, dur * 0.3));
    gn.gain.setValueAtTime(peak, when + Math.max(0.08, dur - 0.14));
    gn.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.3);
    f.connect(gn);
    gn.connect(dest);
    for (const m of notes) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = wave || "sawtooth";
        o.frequency.setValueAtTime(mtof(m), when);
        o.detune.setValueAtTime(det, when);
        o.connect(f);
        o.start(when);
        o.stop(when + dur + 0.32);
        runObj.sources.push(o);
      }
    }
  }

  function vStab(when, notes, g, runObj, dest) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(2400, when);
    f.frequency.exponentialRampToValueAtTime(520, when + 0.22);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.08 * g, when + 0.007);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.27);
    f.connect(gn);
    gn.connect(dest);
    for (const m of notes) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(mtof(m), when);
      o.connect(f);
      o.start(when);
      o.stop(when + 0.29);
      runObj.sources.push(o);
    }
  }

  function vLead(when, note, dur, g, wave, runObj, dest, send) {
    const w = wave || "sawtooth";
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const gn = ctx.createGain();
    o.type = w;
    o.frequency.setValueAtTime(mtof(note), when);
    o2.type = w === "square" ? "square" : "sawtooth";
    o2.frequency.setValueAtTime(mtof(note), when);
    o2.detune.setValueAtTime(7, when);
    f.type = "lowpass";
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(w === "square" ? 3400 : 2800, when);
    f.frequency.exponentialRampToValueAtTime(w === "square" ? 1450 : 900, when + Math.min(0.2, dur));
    const peak = 0.12 * g;
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(peak, when + 0.012);
    gn.gain.exponentialRampToValueAtTime(peak * 0.62, when + Math.min(0.16, dur * 0.7));
    gn.gain.setValueAtTime(peak * 0.5, when + Math.max(0.04, dur - 0.035));
    gn.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.13);
    o.connect(f);
    o2.connect(f);
    f.connect(gn);
    gn.connect(dest);
    if (send) gn.connect(send);
    const end = when + dur + 0.15;
    o.start(when);
    o2.start(when);
    o.stop(end);
    o2.stop(end);
    runObj.sources.push(o, o2);
  }

  function vArp(when, note, g, wave, runObj, dest, send) {
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = wave || "triangle";
    o.frequency.setValueAtTime(mtof(note), when);
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.1 * g, when + 0.004);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.23);
    o.connect(gn);
    gn.connect(dest);
    if (send) gn.connect(send);
    o.start(when);
    o.stop(when + 0.26);
    runObj.sources.push(o);
  }

  function vRiser(when, dur, g, runObj, dest) {
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(340, when);
    f.frequency.exponentialRampToValueAtTime(6500, when + dur);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.2 * g, when + dur * 0.93);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.07);
    f.connect(gn);
    gn.connect(dest);
    noise(when, dur, 0.4, runObj.sources, f);
  }

  function vTick(when, g, runObj, dest) {
    const o = ctx.createOscillator();
    const gn = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1180, when);
    gn.gain.setValueAtTime(0.0001, when);
    gn.gain.exponentialRampToValueAtTime(0.12 * g, when + 0.003);
    gn.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    o.connect(gn);
    gn.connect(dest);
    o.start(when);
    o.stop(when + 0.09);
    runObj.sources.push(o);
  }

  function playEvent(ev, when, runObj, dest, send) {
    switch (ev.k) {
      case "kick":
        return vKick(when, ev.g ?? 1, runObj, dest, send);
      case "snare":
        return vSnare(when, ev.g ?? 1, runObj, dest);
      case "clap":
        return vClap(when, ev.g ?? 1, runObj, dest);
      case "hat":
        return vHat(when, ev.g ?? 1, false, runObj, dest);
      case "haopen":
        return vHat(when, ev.g ?? 1, true, runObj, dest);
      case "crash":
        return vCrash(when, ev.g ?? 1, runObj, dest);
      case "bass":
        return vBass(when, ev.n, ev.dur, ev.g ?? 1, ev.w, runObj, dest);
      case "pad":
        return vPad(when, ev.notes, ev.dur, ev.g ?? 1, ev.w, ev.cut, runObj, dest);
      case "stab":
        return vStab(when, ev.notes, ev.g ?? 1, runObj, dest);
      case "lead":
        return vLead(when, ev.n, ev.dur, ev.g ?? 1, ev.w, runObj, dest, send);
      case "arp":
        return vArp(when, ev.n, ev.g ?? 1, ev.w, runObj, dest, send);
      case "riser":
        return vRiser(when, ev.dur, ev.g ?? 1, runObj, dest);
      case "tick":
        return vTick(when, ev.g ?? 1, runObj, dest);
    }
  }

  // ---- transport -----------------------------------------------------------
  function stopRun() {
    if (!run) return;
    const r = run;
    run = null;
    if (r.clock) return;
    clearInterval(r.timer);
    for (const s of r.sources) {
      try {
        s.stop(0);
      } catch {}
    }
    try {
      const t = ctx.currentTime;
      r.bus.gain.cancelScheduledValues(t);
      r.bus.gain.setTargetAtTime(0.0001, t, 0.012);
    } catch {}
    setTimeout(() => {
      for (const n of [r.bus, r.send, r.delay, r.fb, r.wet, r.dlp]) {
        try {
          n.disconnect();
        } catch {}
      }
    }, 90);
  }

  function tick() {
    if (!run || ctx.state !== "running") return;
    const now = ctx.currentTime - run.startAt;
    const until = now + 0.32;
    const evs = run.events;
    let guard = 0;
    while (run.idx < evs.length && evs[run.idx].t <= until && guard++ < 200) {
      const ev = evs[run.idx++];
      const when = Math.max(ctx.currentTime + 0.004, run.startAt + ev.t);
      playEvent(ev, when, run, run.bus, run.send);
    }
  }

  function start(events, bpm, fromT = 0) {
    stopRun();
    if (!hasAudio) {
      // silent clock: keeps timing, judgments and scoring fully playable
      run = { clock: true, events, startAt: clock() + 0.09 - fromT, pausedAt: 0 };
      return;
    }
    try {
      ensure();
    } catch {
      run = { clock: true, events, startAt: clock() + 0.09 - fromT, pausedAt: 0 };
      return;
    }
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const bus = ctx.createGain();
    bus.gain.value = 0.86;
    bus.connect(master);
    const send = ctx.createGain();
    send.gain.value = 0.9;
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = Math.min(0.58, (60 / bpm) * 0.75);
    const fb = ctx.createGain();
    fb.gain.value = 0.25;
    const dlp = ctx.createBiquadFilter();
    dlp.type = "lowpass";
    dlp.frequency.value = 2700;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    send.connect(delay);
    delay.connect(dlp);
    dlp.connect(fb);
    fb.connect(delay);
    dlp.connect(wet);
    wet.connect(bus);
    run = {
      bus,
      send,
      delay,
      fb,
      dlp,
      wet,
      sources: [],
      events,
      idx: 0,
      startAt: ctx.currentTime + 0.09 - fromT,
      timer: null,
    };
    let lo = 0;
    let hi = events.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (events[mid].t < fromT - 0.02) lo = mid + 1;
      else hi = mid;
    }
    run.idx = lo;
    run.timer = setInterval(tick, 25);
    tick();
  }

  function pause() {
    if (!run) return;
    if (run.clock) {
      if (!run.pausedAt) run.pausedAt = clock();
      return;
    }
    if (ctx && ctx.state === "running") ctx.suspend().catch(() => {});
  }
  function resume() {
    if (run && run.clock) {
      if (run.pausedAt) {
        run.startAt += clock() - run.pausedAt;
        run.pausedAt = 0;
      }
      return;
    }
    if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
  }
  function stop() {
    stopRun();
  }
  function songTime() {
    if (!run) return 0;
    if (run.clock) return (run.pausedAt || clock()) - run.startAt;
    if (!ctx) return 0;
    return ctx.currentTime - run.startAt;
  }
  function isRunning() {
    if (run && run.clock) return !run.pausedAt;
    return !!ctx && ctx.state === "running";
  }

  // ---- hit sound effects ---------------------------------------------------
  function blip(type, f0, f1, dur, peak) {
    const t = ctx.currentTime + 0.004;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function sfx(name) {
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.004;
    if (name === "tap") blip("sine", 860, 1320, 0.075, 0.2);
    else if (name === "touch") blip("triangle", 1040, 1040, 0.07, 0.17);
    else if (name === "hold") blip("triangle", 520, 620, 0.12, 0.15);
    else if (name === "miss") blip("sine", 170, 120, 0.08, 0.13);
    else if (name === "break") {
      blip("sine", 1568, 1568, 0.2, 0.14);
      blip("sine", 1976, 1976, 0.26, 0.11);
      blip("triangle", 2637, 2637, 0.14, 0.07);
    } else if (name === "slide") {
      blip("triangle", 820, 1480, 0.24, 0.13);
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 1.3;
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(3000, t + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.1, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
      f.connect(g);
      g.connect(sfxBus);
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true;
      s.loopEnd = noiseBuf.duration;
      s.connect(f);
      s.start(t, 0.35);
      s.stop(t + 0.3);
    }
  }

  function drain() {
    return ctx && ctx.state !== "running" ? ctx.resume().catch(() => {}) : Promise.resolve();
  }

  return { unlock, ensure, start, pause, resume, stop, songTime, isRunning, sfx, drain };
}
