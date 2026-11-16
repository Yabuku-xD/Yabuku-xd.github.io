// Section numbers as split-flap tiles: each starts at 00 and flips digit by
// digit to its own number the first time its section scrolls into view.
// Ported from KokonutUI's Split Flap Text (MIT, kokonut-labs/kokonutui)
// without React or motion: real top and bottom halves, a falling flap and a
// landing flap per step, one requestAnimationFrame loop for every tile and
// Web Animations for the turn. The number stays plain text for anyone who
// asks for less motion or runs no JavaScript.

export const DIGITS = "0123456789";
const FLIP = 90; // ms for one flap
const STAGGER = 70; // ms between neighbouring tiles

/** Flaps a tile falls through to get from one digit to the next. */
export function flapsBetween(from, to) {
  const a = DIGITS.indexOf(from);
  const b = DIGITS.indexOf(to);
  return (b - a + DIGITS.length) % DIGITS.length;
}

function half(kind) {
  const node = document.createElement("span");
  node.className = `flap-half ${kind}`;
  node.append(document.createElement("span"));
  return node;
}

function tile(char) {
  const root = document.createElement("span");
  root.className = "flap";
  const top = half("top");
  const bottom = half("bottom");
  const shade = document.createElement("span");
  shade.className = "flap-shade";
  const falling = half("top falling");
  const landing = half("bottom landing");
  falling.hidden = true;
  landing.hidden = true;
  root.append(top, bottom, shade, falling, landing);
  const set = (node, value) => (node.firstChild.textContent = value);
  set(top, char);
  set(bottom, char);
  return { root, top, bottom, shade, falling, landing, set, shown: char, target: char, at: 0 };
}

function flipTo(tiles, text) {
  let raf = 0;
  const frame = (now) => {
    raf = 0;
    let busy = false;
    for (const t of tiles) {
      if (t.shown === t.target) {
        if (t.falling.hidden) continue;
        if (now < t.at) {
          busy = true;
          continue;
        }
        t.falling.hidden = true;
        t.landing.hidden = true;
        t.set(t.top, t.shown);
        t.set(t.bottom, t.shown);
        continue;
      }
      busy = true;
      if (now < t.at) continue;
      const from = t.shown;
      const to = DIGITS[(DIGITS.indexOf(from) + 1) % DIGITS.length];
      t.set(t.top, to);
      t.set(t.bottom, from);
      t.set(t.falling, from);
      t.set(t.landing, to);
      t.falling.hidden = false;
      t.landing.hidden = false;
      t.falling.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-90deg)" }], {
        duration: FLIP / 2,
        easing: "cubic-bezier(0.5, 0, 0.9, 0.6)",
        fill: "forwards",
      });
      t.landing.animate([{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], {
        duration: FLIP / 2,
        delay: FLIP / 2,
        easing: "cubic-bezier(0.2, 0.6, 0.3, 1)",
        fill: "both",
      });
      t.shade.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: FLIP, easing: "linear" });
      t.shown = to;
      t.at = now + FLIP;
    }
    if (busy) raf = requestAnimationFrame(frame);
  };
  const start = performance.now();
  tiles.forEach((t, i) => {
    t.target = text[i];
    t.at = start + i * STAGGER;
  });
  raf = requestAnimationFrame(frame);
}

export function initFlapNumbers() {
  const numbers = [...document.querySelectorAll("[data-flap]")];
  if (!numbers.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const view = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        view.unobserve(entry.target);
        const { tiles, text } = entry.target.flap;
        flipTo(tiles, text);
      }
    },
    { threshold: 1 },
  );
  for (const node of numbers) {
    const text = node.textContent.trim();
    if (![...text].every((c) => DIGITS.includes(c))) continue;
    const tiles = [...text].map(() => tile("0"));
    const board = document.createElement("span");
    board.className = "flap-board";
    board.append(...tiles.map((t) => t.root));
    node.replaceChildren(board);
    node.flap = { tiles, text };
    view.observe(node);
  }
}
