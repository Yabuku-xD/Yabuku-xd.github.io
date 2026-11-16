// My GitHub days as a calendar of blocks that can stand up into hills, each
// as tall as its day. Ported from KokonutUI's Activity Terrain (MIT,
// kokonut-labs/kokonutui) without React: the same projection, wave rise and
// rubber-band edges on canvas 2D, one requestAnimationFrame loop that stops
// when everything is still. The numbers come from the worker's
// /api/github/contributions, which reads my public GitHub page.

const SOURCE = "/api/github/contributions";
const WEEKS = 26;
const DAYS = 7;
const GAP = 0.18;
const MAX_HEIGHT = 4.2;
const DEG = Math.PI / 180;
const PITCH_HILLS = 56 * DEG;
const YAW_HILLS = 18 * DEG;
const YAW_LIMIT = 38 * DEG;
const DRAG_YAW = 0.32 * DEG;
const STIFFNESS = 140;
const DAMPING = 2 * Math.sqrt(STIFFNESS);
const WAVE = 0.7;
const PADDING = 14;
const REST = 0.0005;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** A gentle overshoot, so each column pops as it lands. */
export function easeOutBack(t) {
  const c = 1.4;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

/** Resistance past an edge: the further out, the less it moves. */
export function rubber(value, min, max) {
  if (value < min) return min - 0.18 * (1 - Math.exp((value - min) / 0.18));
  if (value > max) return max + 0.18 * (1 - Math.exp((max - value) / 0.18));
  return value;
}

/** The last `weeks` weeks of days as cells: a column per week, Monday on top. */
export function buildCells(days, weeks) {
  const recent = days.slice(-weeks * DAYS);
  if (!recent.length) return [];
  const first = new Date(`${recent[0].date}T00:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const max = Math.max(1, ...recent.map((d) => d.count));
  return recent.map((day, index) => {
    const slot = index + offset;
    const norm = day.count / max;
    return {
      index,
      col: Math.floor(slot / DAYS),
      row: slot % DAYS,
      count: day.count,
      date: day.date,
      level: day.count === 0 ? 0 : Math.ceil(norm * 4),
      height: 0.06 + norm ** 0.85 * MAX_HEIGHT,
    };
  });
}

function project(pose, x, y, z) {
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const xr = x * cos - z * sin;
  const zr = x * sin + z * cos;
  return [pose.cx + xr * pose.scale, pose.cy + (zr * Math.cos(pose.pitch) - y * Math.sin(pose.pitch)) * pose.scale];
}

function faces(pose, x0, z0, h) {
  const x1 = x0 + 1 - GAP;
  const z1 = z0 + 1 - GAP;
  const p = (x, y, z) => project(pose, x, y, z);
  const out = [];
  const sin = Math.sin(pose.yaw);
  if (h > 0.02 && pose.pitch > 0.01) {
    out.push({ points: [p(x0, 0, z1), p(x1, 0, z1), p(x1, h, z1), p(x0, h, z1)], tone: 0.22 });
    if (sin > 0.001) out.push({ points: [p(x1, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x1, h, z0)], tone: 0.38 });
    else if (sin < -0.001) out.push({ points: [p(x0, 0, z0), p(x0, 0, z1), p(x0, h, z1), p(x0, h, z0)], tone: 0.38 });
  }
  out.push({ points: [p(x0, h, z0), p(x1, h, z0), p(x1, h, z1), p(x0, h, z1)], tone: 0 });
  return out;
}

function inside(points, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const hexRgb = (value) => {
  const n = parseInt(value.trim().replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = ([r, g, b], k) => `rgb(${Math.round(r * (1 - k))},${Math.round(g * (1 - k))},${Math.round(b * (1 - k))})`;
const formatDay = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

export function mountTerrain(stage, toy, { live, fetchJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status))) }) {
  const body = document.createElement("div");
  body.className = "terrain-body";
  const wrap = document.createElement("div");
  wrap.className = "terrain";
  const top = document.createElement("div");
  top.className = "terrain-top";
  const total = document.createElement("span");
  total.className = "terrain-total";
  const seg = document.createElement("div");
  seg.className = "seg";
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", toy.switchLabel);
  const buttons = Object.entries(toy.views).map(([key, text]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.dataset.view = key;
    seg.append(b);
    return b;
  });
  top.append(total, seg);
  const canvas = document.createElement("canvas");
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", toy.label);
  const line = document.createElement("p");
  line.className = "terrain-line";
  line.setAttribute("aria-live", "polite");
  line.textContent = toy.loading;
  wrap.append(top, canvas, line);
  body.append(wrap);
  stage.append(body);
  top.hidden = true;
  canvas.hidden = true;

  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cells = [];
  let weeks = 0;
  let palette = null;
  let raf = 0;
  let last = 0;
  let visible = false;
  let loaded = false;
  const s = { yaw: 0, yawV: 0, yawTarget: 0, pitch: 0, pitchV: 0, pitchTarget: 0, w: 0, h: 0, dpr: 1, active: -1, drag: null };

  const pose = () => {
    const lift = clamp(s.pitch / PITCH_HILLS, 0, 1.2);
    const probe = { yaw: s.yaw, pitch: s.pitch, scale: 1, cx: 0, cy: 0 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, z] of [[0, 0], [weeks, 0], [0, DAYS], [weeks, DAYS]]) {
      for (const y of [0, MAX_HEIGHT * Math.min(lift, 1)]) {
        const [px, py] = project(probe, x - weeks / 2, y, z - DAYS / 2);
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
    }
    const scale = Math.min((s.w - PADDING * 2) / (maxX - minX), (s.h - PADDING * 2) / (maxY - minY));
    return { yaw: s.yaw, pitch: s.pitch, scale, cx: s.w / 2 - ((minX + maxX) / 2) * scale, cy: s.h / 2 - ((minY + maxY) / 2) * scale, lift };
  };

  const heightOf = (cell, lift) => {
    const span = Math.hypot(weeks, DAYS) || 1;
    const d = Math.hypot(cell.col - (weeks - 1), cell.row - 3) / span;
    return cell.height * easeOutBack(clamp(lift * (1 + WAVE) - d * WAVE, 0, 1));
  };

  const ordered = (p) => {
    const sin = Math.sin(p.yaw);
    const cos = Math.cos(p.yaw);
    const depth = (c) => (c.col + 0.5 - weeks / 2) * sin + (c.row + 0.5 - DAYS / 2) * cos;
    return [...cells].sort((a, b) => depth(a) - depth(b));
  };

  let drawn = [];
  const draw = () => {
    if (!s.w || !cells.length) return;
    palette ??= (() => {
      const style = getComputedStyle(wrap);
      return {
        levels: [0, 1, 2, 3, 4].map((l) => hexRgb(style.getPropertyValue(`--terrain-${l}`) || "#888888")),
        accent: style.getPropertyValue("--terrain-accent").trim() || "#b8860b",
      };
    })();
    const p = pose();
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);
    ctx.lineJoin = "round";
    drawn = [];
    for (const cell of ordered(p)) {
      const h = heightOf(cell, p.lift);
      const list = faces(p, cell.col - weeks / 2, cell.row - DAYS / 2, h);
      const color = palette.levels[cell.level];
      for (const face of list) {
        ctx.beginPath();
        ctx.moveTo(face.points[0][0], face.points[0][1]);
        for (const pt of face.points.slice(1)) ctx.lineTo(pt[0], pt[1]);
        ctx.closePath();
        ctx.fillStyle = shade(color, face.tone);
        ctx.fill();
      }
      if (cell.index === s.active) {
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      drawn.push({ cell, list });
    }
  };

  const loop = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!s.drag) {
      s.yawV += (STIFFNESS * (s.yawTarget - s.yaw) - DAMPING * s.yawV) * dt;
      s.yaw += s.yawV * dt;
    }
    s.pitchV += (STIFFNESS * (s.pitchTarget - s.pitch) - DAMPING * s.pitchV) * dt;
    s.pitch += s.pitchV * dt;
    draw();
    const still =
      !s.drag &&
      Math.abs(s.pitch - s.pitchTarget) < REST &&
      Math.abs(s.pitchV) < REST &&
      Math.abs(s.yaw - s.yawTarget) < REST &&
      Math.abs(s.yawV) < REST;
    if (still) {
      s.pitch = s.pitchTarget;
      s.yaw = s.yawTarget;
      draw();
    } else if (visible) raf = requestAnimationFrame(loop);
  };

  const kick = () => {
    if (reduced) {
      s.pitch = s.pitchTarget;
      s.yaw = s.yawTarget;
      draw();
      return;
    }
    if (!raf && visible) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };

  const choose = (view, announce) => {
    for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.view === view));
    s.pitchTarget = view === "hills" ? PITCH_HILLS : 0;
    s.yawTarget = view === "hills" ? YAW_HILLS : 0;
    kick();
    if (announce) live(view === "hills" ? toy.views.hills : toy.views.flat);
  };
  for (const b of buttons) b.addEventListener("click", () => choose(b.dataset.view, true));

  const readDay = (index) => {
    s.active = index;
    const cell = cells[index];
    line.textContent = cell ? toy.day(formatDay(cell.date), cell.count) : toy.hint;
    draw();
  };

  const resize = () => {
    s.w = canvas.clientWidth;
    s.h = canvas.clientHeight;
    s.dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(s.w * s.dpr);
    canvas.height = Math.round(s.h * s.dpr);
    draw();
  };

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (s.drag) {
      s.yaw = rubber(s.drag.yaw + (event.clientX - s.drag.x) * DRAG_YAW, -YAW_LIMIT, YAW_LIMIT);
      draw();
      return;
    }
    if (event.pointerType !== "mouse") return;
    for (let i = drawn.length - 1; i >= 0; i--) {
      if (drawn[i].list.some((f) => inside(f.points, x, y))) {
        if (drawn[i].cell.index !== s.active) readDay(drawn[i].cell.index);
        return;
      }
    }
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (s.pitchTarget === 0) return;
    canvas.setPointerCapture(event.pointerId);
    s.drag = { x: event.clientX, yaw: s.yaw };
  });
  const release = () => {
    if (!s.drag) return;
    s.drag = null;
    s.yawTarget = clamp(s.yaw, -YAW_LIMIT, YAW_LIMIT);
    s.yawV = 0;
    kick();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("keydown", (event) => {
    const rtl = getComputedStyle(canvas).direction === "rtl" ? -1 : 1;
    const steps = { ArrowLeft: -DAYS * rtl, ArrowRight: DAYS * rtl, ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity };
    const step = steps[event.key];
    if (step === undefined || !cells.length) return;
    event.preventDefault();
    const from = s.active < 0 ? cells.length - 1 : s.active;
    readDay(clamp(from + (Number.isFinite(step) ? step : step < 0 ? -cells.length : cells.length), 0, cells.length - 1));
  });
  canvas.addEventListener("blur", () => readDay(-1));

  const load = () => {
    loaded = true;
    fetchJson(SOURCE)
      .then((data) => {
        cells = buildCells(data.days ?? [], WEEKS);
        if (!cells.length) {
          line.textContent = toy.empty;
          return;
        }
        weeks = cells.at(-1).col + 1;
        total.textContent = toy.total(cells.reduce((sum, c) => sum + c.count, 0), WEEKS);
        top.hidden = false;
        canvas.hidden = false;
        line.textContent = toy.hint;
        resize();
        choose("hills", false);
      })
      .catch(() => {
        line.textContent = toy.error;
      });
  };
  new ResizeObserver(resize).observe(canvas);

  return {
    resume() {
      visible = true;
      if (!loaded) load();
      kick();
    },
    pause() {
      visible = false;
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}

/** Mounts the terrain into [data-terrain], running only while it is near the screen. */
export function initTerrain(toy, live) {
  const stage = document.querySelector("[data-terrain]");
  if (!stage) return;
  const handle = mountTerrain(stage, toy, { live });
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? handle.resume() : handle.pause()), {
    rootMargin: "200px 0px",
  }).observe(stage);
}
