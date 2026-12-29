// The shelves on /work/, /sound/, /story/ and /play/, and the moving pieces beside some of the things.
(() => {
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let ink = {};
  const readInk = () => {
    const css = getComputedStyle(document.documentElement);
    for (const name of ["ground", "ink", "quiet", "steel", "brass", "picked"]) ink[name] = css.getPropertyValue(`--${name}`).trim();
  };
  readInk();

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

  let audio = null;
  const wake = () => {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    return audio;
  };

  // The book, reel, tape or cartridge that stands for a thing, if it has one.
  const objects = $$(".row a");
  const objectFor = (thing) => objects.find((a) => a.hash === `#${thing.id}`);

  /* ---------- moving pieces ---------- */

  // Shared loop: draws only while its panel is open, on screen, and the tab is visible.
  const stage = (figure, ratio, paint) => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    figure.prepend(canvas);
    let open = false;
    let seen = true;
    let id = 0;
    let t0 = 0;
    const frame = (now) => {
      id = 0;
      if (!open) return;
      const w = figure.clientWidth;
      const h = w * ratio;
      canvas.style.height = `${h}px`;
      paint(fit(canvas, w, h), w, h, (now - t0) / 1000);
      if (seen && !still.matches) id = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!id && open) id = requestAnimationFrame(frame);
    };
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      kick();
    }).observe(canvas);
    return {
      canvas,
      kick,
      open() {
        open = true;
        t0 = performance.now();
        kick();
      },
      close() {
        open = false;
      },
    };
  };

  const slider = (figure, label, min, max, value, onInput) => {
    const row = document.createElement("div");
    row.className = "control";
    const input = Object.assign(document.createElement("input"), { type: "range", min, max, step: "any" });
    input.value = value;
    input.setAttribute("aria-label", label);
    input.addEventListener("input", () => onInput(+input.value));
    row.append(input);
    figure.insertBefore(row, $("figcaption", figure));
    return { row, input };
  };

  const pieces = {
    // Rule 30, one row at a time.
    rule30(figure) {
      const COLS = 121;
      const ROWS = 60;
      const rows = [new Uint8Array(COLS * 2 + 1)];
      rows[0][COLS] = 1;
      while (rows.length < ROWS) {
        const up = rows[rows.length - 1];
        rows.push(up.map((c, x) => (up[x - 1] || 0) ^ (c | (up[x + 1] || 0))));
      }
      return stage(figure, ROWS / COLS, (g, w, h, t) => {
        const size = w / COLS;
        const shown = still.matches ? ROWS : Math.min(ROWS, 1 + Math.floor((t % 16) * 5));
        for (let y = 0; y < shown; y++) {
          for (let x = 0; x < COLS; x++) {
            if (!rows[y][x + COLS - (COLS >> 1)]) continue;
            g.fillStyle = x === COLS >> 1 ? ink.picked : ink.ink;
            g.fillRect(x * size, y * size, size * 0.86, size * 0.86);
          }
        }
      });
    },

    // A limit cycle, and the same cycle after its space has been bent.
    twins(figure) {
      const flow = (s) => [Math.cos(s) + 0.28 * Math.cos(2 * s), Math.sin(s)];
      const bend = ([x, y]) => [0.62 * x + 0.5 * y * y - 0.2, 0.85 * y + 0.55 * x * x * x * 0.45 - 0.35 * x];
      return stage(figure, 0.5, (g, w, h, t) => {
        const r = h * 0.34;
        const now = still.matches ? 1 : t * 1.5;
        [flow, (s) => bend(flow(s))].forEach((f, k) => {
          const cx = w * (k ? 0.76 : 0.24);
          const at = (s) => {
            const [x, y] = f(s);
            return [cx + x * r, h / 2 - y * r];
          };
          g.strokeStyle = ink[k ? "brass" : "steel"];
          g.lineWidth = 1.4;
          g.beginPath();
          for (let i = 0; i <= 160; i++) g.lineTo(...at((i / 160) * 2 * Math.PI));
          g.stroke();
          for (let i = 14; i >= 0; i--) {
            g.fillStyle = ink.picked;
            g.globalAlpha = i ? 0.35 * (1 - i / 15) : 1;
            g.beginPath();
            g.arc(...at(now - i * 0.045), i ? 4 : 7, 0, 7);
            g.fill();
          }
          g.globalAlpha = 1;
        });
      });
    },

    // The recording is a string: what you see is the waveform you hear.
    recording(figure) {
      const player = $("audio", figure);
      let tap = null;
      let wave = null;
      const connect = () => {
        if (tap) return;
        wake();
        tap = audio.createAnalyser();
        tap.fftSize = 2048;
        wave = new Float32Array(tap.fftSize);
        // phone recordings, peaking around a quarter of full scale: lift them to a normal level
        const lift = audio.createGain();
        lift.gain.value = 2.6;
        audio.createMediaElementSource(player).connect(lift).connect(tap).connect(audio.destination);
      };
      const show = stage(figure, 0.3, (g, w, h) => {
        g.strokeStyle = ink.brass;
        g.lineWidth = 1.6;
        g.beginPath();
        if (tap && !player.paused) {
          tap.getFloatTimeDomainData(wave);
          const n = 700;
          for (let i = 0; i < n; i++) {
            const pin = Math.sin((Math.PI * i) / (n - 1)) ** 0.5;
            g.lineTo((i / (n - 1)) * w, h / 2 + Math.max(-0.48, Math.min(0.48, wave[i] * 1.8)) * h * pin);
          }
        } else {
          g.moveTo(0, h / 2);
          g.lineTo(w, h / 2);
        }
        g.stroke();
      });
      const button = Object.assign(document.createElement("button"), { type: "button", className: "play", textContent: "Play" });
      const { row, input } = slider(figure, "Position in the recording", 0, 1, 0, (v) => {
        if (player.duration) player.currentTime = v * player.duration;
      });
      const clock = document.createElement("output");
      row.prepend(button);
      row.append(clock);
      const time = () => {
        const s = Math.floor(player.currentTime);
        clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
        if (player.duration) input.value = player.currentTime / player.duration;
      };
      time();
      const object = objectFor(figure.closest(".thing"));
      const calm = () => {
        button.textContent = "Play";
        if (object) object.classList.remove("playing");
      };
      player.addEventListener("timeupdate", time);
      player.addEventListener("play", () => {
        button.textContent = "Pause";
        if (object) object.classList.add("playing");
        show.kick();
      });
      player.addEventListener("pause", calm);
      player.addEventListener("ended", calm);
      button.addEventListener("click", () => {
        if (!player.paused) return player.pause();
        connect();
        wake();
        player.play();
      });
      return {
        ...show,
        close() {
          player.pause();
          show.close();
        },
      };
    },

    // A zigzag path up a bare hill, a tree at the top, and someone small on it.
    path(figure) {
      const turns = [
        [0.3, 0.94],
        [0.66, 0.83],
        [0.34, 0.72],
        [0.63, 0.61],
        [0.38, 0.51],
        [0.59, 0.42],
        [0.42, 0.34],
        [0.53, 0.27],
      ];
      return stage(figure, 0.66, (g, w, h, t) => {
        const P = turns.map(([x, y]) => [x * w, y * h]);
        g.strokeStyle = ink.ink;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(0, h * 0.86);
        g.bezierCurveTo(w * 0.25, h * 0.7, w * 0.36, h * 0.24, w * 0.53, h * 0.24);
        g.bezierCurveTo(w * 0.7, h * 0.24, w * 0.76, h * 0.66, w, h * 0.8);
        g.stroke();
        g.strokeStyle = ink.brass;
        g.lineWidth = 2.4;
        g.lineJoin = "round";
        g.beginPath();
        P.forEach((p) => g.lineTo(...p));
        g.stroke();
        g.strokeStyle = ink.ink;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(w * 0.535, h * 0.24);
        g.lineTo(w * 0.535, h * 0.13);
        g.stroke();
        g.fillStyle = ink.ink;
        g.beginPath();
        g.ellipse(w * 0.535, h * 0.1, w * 0.032, h * 0.062, 0, 0, 7);
        g.fill();
        const lengths = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1]));
        const total = lengths.reduce((a, b) => a + b);
        let d = still.matches ? total * 0.45 : Math.min(1, (t % 19) / 16) * total;
        let i = 0;
        while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
        const f = Math.min(1, d / lengths[i]);
        const x = P[i][0] + (P[i + 1][0] - P[i][0]) * f;
        const y = P[i][1] + (P[i + 1][1] - P[i][1]) * f;
        g.fillStyle = ink.picked;
        g.beginPath();
        g.arc(x, y - 5 - Math.abs(Math.sin(t * 9)) * 2.5, 5, 0, 7);
        g.fill();
      });
    },

    // Lumet's lenses: step back and zoom in, so the table holds still and the room closes.
    room(figure) {
      let mm = 28;
      const show = stage(figure, 0.62, (g, w, h) => {
        const k = (mm - 28) / 72;
        const eye = 2.5 - 0.95 * k;
        const dist = mm * 0.115;
        const at = (x, y, z) => {
          const s = (w * 0.165 * dist) / Math.max(0.35, dist + z);
          return [w / 2 + x * s, h * (0.62 - 0.06 * k) - (y - eye) * s - (eye - 0.75) * s * 0.55];
        };
        const line = (...pts) => {
          g.beginPath();
          pts.forEach((p) => g.lineTo(...at(...p)));
          g.stroke();
        };
        const back = 3.4;
        const near = -1.9;
        g.strokeStyle = ink.steel;
        g.lineWidth = 1.2;
        for (const x of [-3, 3]) {
          line([x, 0, near], [x, 0, back], [x, 3, back], [x, 3, near]);
        }
        line([-3, 0, back], [3, 0, back]);
        line([-3, 3, back], [3, 3, back]);
        for (const x of [-1.9, 0, 1.9])
          line([x - 0.55, 1, back], [x + 0.55, 1, back], [x + 0.55, 2.5, back], [x - 0.55, 2.5, back], [x - 0.55, 1, back]);
        const people = [];
        for (const x of [-1.25, -0.42, 0.42, 1.25]) people.push([x, 0.95], [x, -0.95]);
        people.push([-2.05, 0.3], [-2.05, -0.35], [2.05, 0.3], [2.05, -0.35]);
        const person = ([x, z]) => {
          const [px, py] = at(x, 1.28, z);
          const [, qy] = at(x, 0.72, z);
          const s = (qy - py) / 0.56;
          g.fillStyle = z < 0 && Math.abs(x) < 2 ? ink.ink : ink.quiet;
          g.beginPath();
          g.arc(px, py, s * 0.13, 0, 7);
          g.fill();
          g.beginPath();
          g.moveTo(px - s * 0.23, qy);
          g.quadraticCurveTo(px - s * 0.21, py + s * 0.17, px, py + s * 0.17);
          g.quadraticCurveTo(px + s * 0.21, py + s * 0.17, px + s * 0.23, qy);
          g.fill();
        };
        people.sort((a, b) => b[1] - a[1]);
        people.filter((p) => p[1] > 0).forEach(person);
        g.fillStyle = ink.brass;
        g.beginPath();
        [
          [-1.75, 0.72, 0.62],
          [1.75, 0.72, 0.62],
          [1.75, 0.72, -0.62],
          [-1.75, 0.72, -0.62],
        ].forEach((p) => g.lineTo(...at(...p)));
        g.fill();
        people.filter((p) => p[1] <= 0).forEach(person);
      });
      const { row } = slider(figure, "Lens length in millimetres", 28, 100, 28, (v) => {
        mm = v;
        out.textContent = `${Math.round(mm)} mm`;
        show.kick();
      });
      const out = document.createElement("output");
      out.textContent = "28 mm";
      row.append(out);
      return show;
    },

    // One word, three directions, one letter at a time.
    scripts(figure) {
      return stage(figure, 0.62, (g, w, h, t) => {
        const k = still.matches ? 1 : Math.min(1, (t % 8) / 3.5);
        const size = w * 0.2;
        g.fillStyle = ink.ink;
        g.textBaseline = "alphabetic";
        g.font = `${size}px Lalezar, sans-serif`;
        g.direction = "ltr";
        g.textAlign = "left";
        const reveal = (x, y, rw, rh, text) => {
          g.save();
          g.beginPath();
          g.rect(x, y, rw, rh);
          g.clip();
          text();
          g.restore();
        };
        const en = g.measureText("setar").width;
        reveal(0, 0, en * k, h, () => g.fillText("setar", 0, h * 0.36));
        g.direction = "rtl";
        g.textAlign = "right";
        const fa = "سه‌تار";
        const right = w * 0.7;
        const fw = g.measureText(fa).width * 1.05;
        reveal(right - fw * k, 0, fw * k + 6, h, () => g.fillText(fa, right, h * 0.82));
        g.direction = "ltr";
        g.textAlign = "center";
        g.font = `600 ${size * 0.66}px "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", "Noto Sans JP", sans-serif`;
        reveal(w * 0.8, 0, w * 0.2, h * k, () =>
          [..."セタール"].forEach((c, i) => g.fillText(c === "ー" ? "｜" : c, w * 0.9, h * (0.2 + i * 0.235)))
        );
      });
    },

    // One dot for every goal, dropped into its season.
    goals(figure) {
      const seasons = [33, 53, 60, 55, 51, 61, 51, 42, 44];
      return stage(figure, 0.42, (g, w, h, t) => {
        const step = w / seasons.length;
        const dot = step / 6.2;
        const floor = h - 24;
        g.font = "14px Vazirmatn, sans-serif";
        g.textAlign = "center";
        const roomy = step > 48; // on a phone, name the season by the year it ended
        let n = 0;
        seasons.forEach((goals, c) => {
          const left = c * step + step * 0.1;
          for (let i = 0; i < goals; i++, n++) {
            const age = still.matches ? 9 : t * 1.6 - n / 75;
            if (age <= 0) continue;
            const y = floor - (Math.floor(i / 5) + 0.6) * dot;
            const fall = Math.min(1, age / 0.45);
            g.fillStyle = goals === 61 ? ink.brass : ink.picked;
            g.beginPath();
            g.arc(left + ((i % 5) + 0.5) * dot, y * fall * fall, dot * 0.4, 0, 7);
            g.fill();
          }
          g.fillStyle = ink.quiet;
          g.fillText(roomy ? `${String(9 + c).padStart(2, "0")}/${10 + c}` : `${10 + c}`, left + dot * 2.5, h - 4);
        });
      });
    },
  };

  /* ---------- taking one thing off the shelf ---------- */

  const running = new Map();
  const start = (thing) => {
    const figure = $("[data-live]", thing);
    if (!figure) return;
    if (!running.has(thing)) running.set(thing, pieces[figure.dataset.live](figure));
    running.get(thing).open();
  };
  $$(".thing.laid").forEach(start);

  const things = $$(".thing:not(.laid)");
  let current = null;
  const put = () => {
    if (!current) return;
    current.classList.remove("open");
    const object = objectFor(current);
    if (object) object.removeAttribute("aria-current");
    if (running.has(current)) running.get(current).close();
    current = null;
  };
  const take = (id, moved) => {
    const thing = things.find((x) => x.id === id);
    if (thing && thing === current) return;
    put();
    if (!thing) return;
    current = thing;
    thing.classList.add("open");
    objectFor(thing).setAttribute("aria-current", "true");
    start(thing);
    if (moved) thing.focus({ preventScroll: true });
    // Show the thing without losing sight of the shelf it came from, when both fit.
    thing.scrollIntoView({ block: "nearest", behavior: moved && !still.matches ? "smooth" : "auto" });
  };
  const idFromUrl = () => decodeURIComponent(location.hash.slice(1));
  const putBack = () => {
    const object = current && objectFor(current);
    history.pushState(null, "", location.pathname);
    put();
    if (object) object.focus({ preventScroll: true });
  };
  objects.forEach((a) =>
    a.addEventListener("click", (e) => {
      if (!current || a.hash !== `#${current.id}`) return;
      e.preventDefault();
      putBack();
    })
  );
  addEventListener("hashchange", () => take(idFromUrl(), true));
  addEventListener("popstate", () => take(idFromUrl(), false));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && current) putBack();
  });
  const redraw = () => running.forEach((piece) => piece.kick());
  addEventListener("resize", redraw);
  new MutationObserver(() => {
    readInk();
    redraw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  document.documentElement.classList.add("js");
  take(idFromUrl(), false);
})();
