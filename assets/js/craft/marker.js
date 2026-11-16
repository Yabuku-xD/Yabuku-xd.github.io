// Pen marks drawn over chosen words, in reading order, the first time the
// text is mostly on screen. Ported from KokonutUI's Marker Text (MIT,
// kokonut-labs/kokonutui) without React or lucide: each mark is a filled ink
// outline, uncovered by a mask whose pen path travels along it on a CSS
// transition. Highlights sit under the text, underlines over it. Pointing at
// the text draws the marks again. Readers who ask for less motion get the
// marks already drawn.

const SVG = "http://www.w3.org/2000/svg";
const PEN_SPEED = 0.9; // px per ms
const HIGHLIGHT_SPEED = 1.15;
const MIN_MS = 260;
const MAX_MS = 820;
const LINE_GAP = 60;
const GAP = 140;
const PEN_EASE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
const MASK_SPAN = 20000;

/** Deterministic noise, so a resize redraws the same wobble. */
export function random(seed) {
  let n = seed;
  return () => {
    n += 1;
    const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
}

function hash(text) {
  let h = 7;
  for (const char of text) h = (h * 31 + (char.codePointAt(0) ?? 0)) % 1000003;
  return h;
}

const r1 = (n) => Math.round(n * 10) / 10;
const polyline = (points) => points.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");

export function lengthOf(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return total;
}

/** How long the pen takes over a stroke: a hand slows on long ones. */
export function penDuration(length, highlight) {
  return Math.min(MAX_MS, Math.max(MIN_MS, length / (highlight ? HIGHLIGHT_SPEED : PEN_SPEED)));
}

/** A stroke as a filled shape whose width changes along the way. */
function outline(points, widths) {
  const left = [];
  const right = [];
  const last = points.length - 1;
  for (let i = 0; i <= last; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(last, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    const half = widths[i] / 2;
    left.push([points[i][0] + (-dy / len) * half, points[i][1] + (dx / len) * half]);
    right.push([points[i][0] - (-dy / len) * half, points[i][1] - (dx / len) * half]);
  }
  const back = right.reverse();
  const end = r1(widths[last] / 2);
  const start = r1(widths[0] / 2);
  return `${polyline(left)}A${end} ${end} 0 0 0 ${r1(back[0][0])} ${r1(back[0][1])}${polyline(back).replace("M", "L")}A${start} ${start} 0 0 0 ${r1(left[0][0])} ${r1(left[0][1])}Z`;
}

/** The pen lands, presses, then lifts off. */
function pressure(t, base) {
  const land = Math.min(1, t / 0.1);
  const lift = Math.min(1, (1 - t) / 0.18);
  return base * (0.45 + 0.55 * Math.sin((land * Math.PI) / 2)) * (0.55 + 0.45 * lift);
}

function wobble(rand, amp) {
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const f1 = 1 + rand() * 1.5;
  const f2 = 3 + rand() * 3;
  return (t) => amp * (0.7 * Math.sin(t * f1 * Math.PI + p1) + 0.3 * Math.sin(t * f2 * Math.PI + p2));
}

function sample(count, at) {
  const points = [];
  for (let i = 0; i <= count; i++) points.push(at(i / count));
  return points;
}

/** Strokes for one marked phrase, one per line box it wraps across. */
export function strokesFor(type, lines, seed) {
  const rand = random(seed);
  const lineHeight = lines[0].bottom - lines[0].top;
  const width = Math.min(4.5, Math.max(1.6, lineHeight * 0.085));
  return lines.map((line) => {
    const h = line.bottom - line.top;
    if (type === "highlight") {
      const top = wobble(rand, 0.9);
      const bottom = wobble(rand, 0.9);
      const chisel = h * 0.2;
      const tilt = (rand() - 0.5) * Math.min(3, h * 0.08);
      const x0 = line.left - 3 - rand() * 2;
      const x1 = line.right + 3 + rand() * 3;
      const y0 = line.top + h * 0.08;
      const y1 = line.bottom - h * 0.02;
      const steps = Math.max(6, Math.round((x1 - x0) / 14));
      const edge = (y, wave, dx) => sample(steps, (t) => [x0 + dx + (x1 - x0) * t, y + wave(t) + tilt * (t - 0.5)]);
      const mid = (y0 + y1) / 2;
      const pen = [[x0 - chisel, mid], [x1 + chisel, mid + tilt * 0.5]];
      return {
        shape: `${polyline(edge(y0, top, chisel * 0.5))}${polyline(edge(y1, bottom, -chisel * 0.5).reverse()).replace("M", "L")}Z`,
        pen: polyline(pen),
        penWidth: h * 1.8,
        length: lengthOf(pen),
        under: true,
        highlight: true,
      };
    }
    const bow = (rand() - 0.5) * 3;
    const slope = (rand() - 0.5) * 2.4;
    const wave = wobble(rand, 0.5);
    const x0 = line.left - 2 - rand() * 3;
    const x1 = line.right + 2 + rand() * 4;
    const y = line.bottom + Math.max(1, h * 0.04);
    const steps = Math.max(8, Math.round((x1 - x0) / 6));
    const points = sample(steps, (t) => [x0 + (x1 - x0) * t, y + Math.sin(t * Math.PI) * bow + slope * (t - 0.5) + wave(t)]);
    const widths = points.map((_, i) => pressure(i / (points.length - 1), width));
    return {
      shape: outline(points, widths),
      pen: polyline(points),
      penWidth: width * 4,
      length: lengthOf(points),
      under: false,
      highlight: false,
    };
  });
}

const el = (name, attrs = {}) => {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

export function mountMarker(root) {
  const marks = [...root.querySelectorAll("[data-mark]")];
  if (!marks.length) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const under = el("svg", { class: "marker-layer under", "aria-hidden": "true", width: 1, height: 1 });
  const over = el("svg", { class: "marker-layer over", "aria-hidden": "true", width: 1, height: 1 });
  root.prepend(under);
  root.append(over);
  const id = `mk${Math.random().toString(36).slice(2, 8)}`;
  let drawn = false;
  let pens = [];
  let busyUntil = 0;
  let total = 0;

  const measure = () => {
    under.replaceChildren();
    over.replaceChildren();
    pens = [];
    const origin = root.getBoundingClientRect();
    let clock = 0;
    marks.forEach((mark, index) => {
      const lines = [...mark.getClientRects()]
        .filter((r) => r.width > 1)
        .map((r) => ({ left: r.left - origin.left, top: r.top - origin.top, right: r.right - origin.left, bottom: r.bottom - origin.top }));
      if (!lines.length) return;
      const type = mark.dataset.mark;
      const strokes = strokesFor(type, lines, hash(`${mark.textContent}${index}`));
      strokes.forEach((s, i) => {
        const duration = penDuration(s.length, s.highlight);
        const maskId = `${id}-${index}-${i}`;
        const mask = el("mask", { id: maskId, maskUnits: "userSpaceOnUse", x: -MASK_SPAN / 2, y: -MASK_SPAN / 2, width: MASK_SPAN, height: MASK_SPAN });
        const pen = el("path", {
          d: s.pen,
          fill: "none",
          stroke: "white",
          "stroke-width": s.penWidth,
          "stroke-linecap": s.under ? "butt" : "round",
          "stroke-linejoin": "round",
          "stroke-dasharray": s.length + 1,
          "stroke-dashoffset": drawn ? 0 : s.length + 1,
        });
        pen.dataset.timing = `stroke-dashoffset ${duration}ms ${PEN_EASE} ${clock}ms`;
        mask.append(pen);
        const ink = el("path", {
          d: s.shape,
          fill: s.highlight ? "var(--mark-highlight)" : "var(--mark-ink)",
          "fill-opacity": s.highlight ? 0.55 : 0.85,
          mask: `url(#${maskId})`,
        });
        const group = el("g");
        group.append(mask, ink);
        (s.under ? under : over).append(group);
        pens.push(pen);
        clock += duration + (i < strokes.length - 1 ? LINE_GAP : 0);
      });
      clock += GAP;
    });
    total = clock;
  };

  const draw = () => {
    drawn = true;
    busyUntil = performance.now() + total;
    for (const pen of pens) {
      pen.style.transition = reduced ? "none" : pen.dataset.timing;
      pen.setAttribute("stroke-dashoffset", "0");
    }
  };

  const replay = () => {
    if (!drawn || reduced || performance.now() < busyUntil) return;
    for (const pen of pens) {
      pen.style.transition = "none";
      pen.setAttribute("stroke-dashoffset", pen.getAttribute("stroke-dasharray"));
    }
    under.getBoundingClientRect();
    draw();
  };
  for (const mark of marks) {
    mark.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") replay();
    });
  }

  measure();
  // Fonts can swap in after the first measure and move every line; a resize
  // redraws the marks finished, never replays them.
  new ResizeObserver(() => measure()).observe(root);
  document.fonts?.ready.then(measure);
  const view = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      view.disconnect();
      // Two frames, so the hidden state paints before the transition runs.
      requestAnimationFrame(() => requestAnimationFrame(draw));
    },
    { threshold: 0.6 },
  );
  view.observe(root);
}
