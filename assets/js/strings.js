// The setar on the home page. Its words live in _data/strings.yml.
(() => {
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // Size a canvas to its box and return a context that draws in CSS pixels.
  const fit = (canvas, w, h) => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return g;
  };

  /* ---------- sound: single notes cut from Taha's own recordings ---------- */

  // Which note each string borrows, the pitch it was played at, and the open string's pitch (Hz).
  const VOICES = [
    { file: "high", at: 338, open: 252 },
    { file: "middle", at: 190, open: 189 },
    { file: "high", at: 338, open: 252 },
    { file: "low", at: 125, open: 126 },
  ];
  let audio = null;
  let soundOn = false;
  const notes = {};
  const wake = () => {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    return audio;
  };
  const files = {};
  const fetchNote = (name) =>
    (files[name] ??= fetch(`${document.body.dataset.notes}${name}.wav`)
      .then((res) => res.arrayBuffer())
      .catch((err) => {
        delete files[name];
        throw err;
      }));
  let loading = null;
  const loadNotes = () =>
    (loading ??= Promise.all(
      ["high", "middle", "low"].map(async (name) => {
        notes[name] = await audio.decodeAudioData(await fetchNote(name));
      })
    ).catch(() => (loading = null)));
  const ring = (i, cents, level) => {
    const voice = VOICES[i];
    if (!soundOn || !audio || !notes[voice.file]) return;
    const src = audio.createBufferSource();
    const gain = audio.createGain();
    src.buffer = notes[voice.file];
    src.playbackRate.value = (voice.open * 2 ** (cents / 1200)) / voice.at;
    gain.gain.value = 0.5 * level;
    src.connect(gain).connect(audio.destination);
    src.start();
  };

  /* ---------- the neck ---------- */

  const neck = $(".neck");
  const plank = $(".plank");
  const wires = $(".wires");
  // Fraction of the string between the nut and a note this many cents up.
  const along = (cents) => 1 - 2 ** (-cents / 1200);
  // Where the gut frets are tied on a Persian neck, quarter tones included.
  const FRETS = [90, 135, 205, 295, 340, 410, 500, 590, 700, 790, 835, 905, 995, 1040, 1110, 1200, 1290, 1340, 1410, 1500, 1610, 1700];
  // On a phone the setar stands upright. "Along" is down the neck there, and "across" is sideways.
  const upright = matchMedia("(max-width: 760px)");
  // The bowl's bridge and tail, as fractions of its drawing (assets/img/setar-bowl.svg, and the same one upright).
  const BRIDGE = 330 / 460;
  const TAIL = 447 / 460;

  const strings = $$(".string", neck).map((el, i) => ({
    el,
    i,
    items: $$("li", el).map((li) => ({ li, link: $("a", li), cents: +li.dataset.cents, pos: along(+li.dataset.cents) })),
    pluck: null, // { from: 0..1 along the string, t0, amp }
    colour: ["#f7fafc", "#8d4f12", "#f7fafc", "#8d4f12"][i],
    weight: [1.6, 1.8, 1.6, 3][i],
  }));

  let box = null;
  const measure = () => {
    const outer = neck.getBoundingClientRect();
    const wood = plank.getBoundingClientRect();
    const up = upright.matches;
    const bowl = parseFloat(getComputedStyle(neck, "::after")[up ? "height" : "width"]);
    const nut = up ? wood.top - outer.top : wood.left - outer.left;
    const end = up ? wood.bottom - outer.top : wood.right - outer.left;
    box = {
      up,
      slim: up ? parseFloat(getComputedStyle(plank, "::before").width) : 0,
      w: outer.width,
      h: outer.height,
      nut,
      end,
      middle: up ? outer.width / 2 : (wood.top + wood.bottom) / 2 - outer.top,
      bridge: end + bowl * BRIDGE,
      tail: end + bowl * TAIL,
    };
    for (const s of strings) {
      s.line = up ? box.middle + (s.i - 1.5) * box.slim * 0.23 : s.el.getBoundingClientRect().bottom - outer.top - 4;
      for (const item of s.items) {
        item.pos = along(item.cents);
        item.note = item.cents;
        item.li.style.setProperty("--at", `${item.pos * (box.bridge - nut)}px`);
        if (!up) continue;
        // Beside the neck, each word sounds the note at its own height.
        const r = item.link.getBoundingClientRect();
        item.pos = ((r.top + r.bottom) / 2 - 2 - outer.top - nut) / (box.bridge - nut);
        item.note = -1200 * Math.log2(1 - item.pos);
        item.edge = (s.i < 2 ? r.right + 5 : r.left - 5) - outer.left;
      }
    }
    draw(performance.now());
  };

  // Displacement of a string plucked near the bridge: a few harmonics, each dying at its own rate.
  const sway = (s, u, now) => {
    let y = 0;
    if (s.pluck) {
      const t = (now - s.pluck.t0) / 1000;
      const v = (u - s.pluck.from) / (1 - s.pluck.from);
      if (v > 0) {
        for (let n = 1; n <= 6; n++) {
          y += (Math.sin(n * 0.8) / n ** 1.4) * Math.sin(n * Math.PI * v) * Math.cos(2 * Math.PI * 7.3 * n * t) * Math.exp(-(1 + 0.6 * n) * t);
        }
        y *= s.pluck.amp;
      }
    }
    return y;
  };

  const draw = (now) => {
    if (!box) return;
    const g = fit(wires, box.w, box.h);
    const span = box.bridge - box.nut;
    const to = (step, along, across) => (box.up ? g[step](across, along) : g[step](along, across));
    // Lying down, a fret shows as a short tie across each string, so it never cuts through a word.
    // Upright, the words are beside the neck, and a fine line leads each one to its string.
    g.strokeStyle = box.up ? "#d08f3d" : "#fff3d6";
    g.lineWidth = box.up ? 1 : 2;
    g.beginPath();
    for (const c of FRETS) {
      const x = box.nut + along(c) * span;
      if (x > box.end - 6) break;
      if (box.up) {
        to("moveTo", x, box.middle - box.slim / 2);
        to("lineTo", x, box.middle + box.slim / 2);
        continue;
      }
      for (const s of strings) {
        to("moveTo", x, s.line - 6);
        to("lineTo", x, s.line + 6);
      }
    }
    g.stroke();
    if (box.up) {
      for (const s of strings) {
        const rim = box.middle + ((s.i < 2 ? -1 : 1) * box.slim) / 2;
        for (const item of s.items) {
          const y = box.nut + item.pos * span;
          for (const [from, to, colour] of [
            [item.edge, rim, "#b0763a"],
            [rim, s.line, "#8a4a20"],
          ]) {
            g.strokeStyle = colour;
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(from, y);
            g.lineTo(to, y);
            g.stroke();
          }
        }
      }
    }
    for (const s of strings) {
      const live = s.pluck;
      const steps = live ? 160 : 1;
      g.strokeStyle = s.colour;
      g.lineWidth = s.weight;
      g.beginPath();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        to("lineTo", box.nut + f * span, s.line + (live ? sway(s, f, now) * (box.up ? 7 : 15) : 0));
      }
      to("lineTo", box.tail, box.middle + (s.i - 1.5) * (box.up ? 3 : 7));
      g.stroke();
      for (const item of s.items) {
        g.beginPath();
        const spot = [box.nut + item.pos * span, s.line];
        g.arc(...(box.up ? spot.reverse() : spot), box.up ? 3.5 : 4.5, 0, 7);
        g.fillStyle = "#fffaf0";
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = "#6d3a19";
        g.stroke();
      }
    }
  };

  let ticking = false;
  const tick = (now) => {
    let busy = false;
    for (const s of strings) {
      if (s.pluck && now - s.pluck.t0 > 3200) s.pluck = null;
      if (s.pluck) busy = true;
    }
    draw(now);
    ticking = busy;
    if (busy) requestAnimationFrame(tick);
  };
  const stir = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(tick);
  };
  const pluck = (s, cents, from, amp = 1) => {
    ring(s.i, cents, amp);
    if (still.matches) return;
    s.pluck = { from, t0: performance.now(), amp };
    stir();
  };

  for (const s of strings) {
    for (const item of s.items) {
      item.link.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse") pluck(s, item.note, item.pos, 0.6);
      });
      item.link.addEventListener("click", () => pluck(s, item.note, item.pos));
    }
  }

  /* ---------- playing it ---------- */

  const soundButton = $(".sound");
  let chosen = false; // has the visitor used the sound button? Then leave their choice alone.
  const setSound = async (on) => {
    soundOn = on;
    soundButton.setAttribute("aria-pressed", on);
    soundButton.textContent = on ? "Sound is on" : "Sound is off";
    if (!on) return;
    wake();
    await loadNotes();
  };
  soundButton.hidden = false;
  soundButton.addEventListener("click", async () => {
    chosen = true;
    await setSound(!soundOn);
    if (soundOn) [3, 2, 1, 0].forEach((i, k) => setTimeout(() => pluck(strings[i], 0, 0, 0.8), k * 130));
  });

  const spot = (e) => {
    const r = neck.getBoundingClientRect();
    const [x, y] = [e.clientX - r.left, e.clientY - r.top];
    return box.up ? { along: y, across: x } : { along: x, across: y };
  };
  // The note under a finger: the nearest fret on the neck, the open string over the bowl.
  const noteAt = (along) => {
    if (along > box.end || along < box.nut) return 0;
    const f = (along - box.nut) / (box.bridge - box.nut);
    const cents = -1200 * Math.log2(1 - f);
    return [0, ...FRETS].reduce((best, c) => (Math.abs(c - cents) < Math.abs(best - cents) ? c : best));
  };

  // Run the mouse or a finger across the strings and they answer.
  let last = null;
  let touch = null; // { x, y, played: [[string, cents, amp]] } while a finger or button is down
  const strum = (e) => {
    const here = spot(e);
    if (last !== null) {
      for (const s of strings) {
        if (last < s.line === here.across < s.line) continue;
        const cents = touch ? noteAt(here.along) : 0;
        const amp = Math.min(1, 0.35 + Math.abs(here.across - last) / 50);
        pluck(s, cents, along(cents), amp);
        if (touch) touch.played.push([s, cents, amp]);
      }
    }
    last = here.across;
  };
  neck.addEventListener("pointerdown", (e) => {
    touch = { x: e.clientX, y: e.clientY, played: [] };
    // Get the notes ready while the finger is still moving.
    if (!chosen && !audio) {
      wake();
      loadNotes();
    }
    last = spot(e).across;
  });
  neck.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && !touch && e.target.closest("a")) last = spot(e).across;
    else if (e.pointerType === "mouse" || touch) strum(e);
  });
  neck.addEventListener("pointerup", async (e) => {
    if (!touch) return;
    const { x, y, played } = touch;
    touch = null;
    if (e.pointerType !== "mouse") last = null;
    // A tap on the wood plays the nearest string. A tap on a word is a link.
    if (!played.length && !e.target.closest("a") && Math.hypot(e.clientX - x, e.clientY - y) < 10) {
      const here = spot(e);
      const s = strings.reduce((a, b) => (Math.abs(b.line - here.across) < Math.abs(a.line - here.across) ? b : a));
      if (Math.abs(s.line - here.across) < 40) {
        const cents = noteAt(here.along);
        pluck(s, cents, along(cents));
        played.push([s, cents, 1]);
      }
    }
    // Browsers allow sound only after a touch has ended, so the first strum is heard as the finger lifts.
    if (played.length && !soundOn && !chosen) {
      await setSound(true);
      played.forEach(([s, cents, amp], k) => setTimeout(() => ring(s.i, cents, amp), k * 90));
    }
  });
  for (const gone of ["pointercancel", "pointerleave"]) {
    neck.addEventListener(gone, () => {
      last = null;
      touch = null;
    });
  }

  /* ---------- light and dark ---------- */

  const shade = $(".shade");
  const root = document.documentElement;
  const nameShade = () => (shade.textContent = root.dataset.theme === "dark" ? "Light" : "Dark");
  shade.hidden = false;
  nameShade();
  shade.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", root.dataset.theme);
    nameShade();
  });

  // A phone gets the three small notes in advance, so the first strum answers at once.
  if (matchMedia("(pointer: coarse)").matches) addEventListener("load", () => ["high", "middle", "low"].forEach((n) => fetchNote(n).catch(() => {})));

  measure();
  new ResizeObserver(measure).observe(neck);
  if (document.fonts) document.fonts.ready.then(measure);
  if (!still.matches) [3, 2, 1, 0].forEach((i, k) => setTimeout(() => pluck(strings[i], 0, 0, 0.8), 350 + k * 150));
})();
