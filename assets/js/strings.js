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
  const loadNotes = () =>
    Promise.all(
      ["high", "middle", "low"].map(async (name) => {
        if (notes[name]) return;
        const res = await fetch(`${document.body.dataset.notes}${name}.wav`);
        notes[name] = await audio.decodeAudioData(await res.arrayBuffer());
      })
    );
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
  // The bowl's bridge and tail, as fractions of its drawing (assets/img/setar-bowl.svg).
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
    const bowl = parseFloat(getComputedStyle(neck, "::after").width);
    const nut = wood.left - outer.left;
    const end = wood.right - outer.left;
    box = {
      w: outer.width,
      h: outer.height,
      nut,
      end,
      middle: (wood.top + wood.bottom) / 2 - outer.top,
      bridge: end + bowl * BRIDGE,
      tail: end + bowl * TAIL,
    };
    for (const s of strings) {
      s.line = s.el.getBoundingClientRect().bottom - outer.top - 4;
      for (const item of s.items) item.li.style.setProperty("--at", `${item.pos * (box.bridge - nut)}px`);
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
    // Each fret shows as a short tie across a string, so it never cuts through a word.
    g.strokeStyle = "#fff3d6";
    g.lineWidth = 2;
    g.beginPath();
    for (const c of FRETS) {
      const x = box.nut + along(c) * span;
      if (x > box.end - 6) break;
      for (const s of strings) {
        g.moveTo(x, s.line - 6);
        g.lineTo(x, s.line + 6);
      }
    }
    g.stroke();
    for (const s of strings) {
      const live = s.pluck;
      const steps = live ? 160 : 1;
      g.strokeStyle = s.colour;
      g.lineWidth = s.weight;
      g.beginPath();
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        g.lineTo(box.nut + f * span, s.line + (live ? sway(s, f, now) * 15 : 0));
      }
      g.lineTo(box.tail, box.middle + (s.i - 1.5) * 7);
      g.stroke();
      for (const item of s.items) {
        g.beginPath();
        g.arc(box.nut + item.pos * span, s.line, 4.5, 0, 7);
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
        if (e.pointerType === "mouse") pluck(s, item.cents, item.pos, 0.6);
      });
      item.link.addEventListener("click", () => pluck(s, item.cents, item.pos));
    }
  }

  // Run the mouse across the strings and they answer, open.
  let lastY = null;
  neck.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const y = e.clientY - neck.getBoundingClientRect().top;
    if (lastY !== null && !e.target.closest("a")) {
      for (const s of strings) {
        if (lastY < s.line !== y < s.line) pluck(s, 0, 0, Math.min(1, 0.35 + Math.abs(y - lastY) / 50));
      }
    }
    lastY = y;
  });
  neck.addEventListener("pointerleave", () => (lastY = null));

  const soundButton = $(".sound");
  soundButton.hidden = false;
  soundButton.addEventListener("click", async () => {
    soundOn = !soundOn;
    soundButton.setAttribute("aria-pressed", soundOn);
    soundButton.textContent = soundOn ? "Sound is on" : "Sound is off";
    if (!soundOn) return;
    wake();
    await loadNotes();
    [3, 2, 1, 0].forEach((i, k) => setTimeout(() => pluck(strings[i], 0, 0, 0.8), k * 130));
  });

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

  measure();
  new ResizeObserver(measure).observe(plank);
  if (document.fonts) document.fonts.ready.then(measure);
  if (!still.matches) [3, 2, 1, 0].forEach((i, k) => setTimeout(() => pluck(strings[i], 0, 0, 0.8), 350 + k * 150));
})();
