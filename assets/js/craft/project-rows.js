// The project rows on the home page. Pointing at a row (or reaching it with
// the keyboard) swaps its GitHub mark for nine pixels with a trail running
// round the edge, the "agent at work" signal from Bencho's Loading state,
// rebuilt from its public stills since the block's source is paid. Up and
// down arrows move between rows; two keycaps (KokonutUI's Command Button)
// show up while a row has keyboard focus and sink when an arrow is pressed.

// Clockwise round the edge from the top left; the centre (-1) stays dim.
const ORDER = [0, 1, 2, 7, -1, 3, 6, 5, 4];

const ARROW = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10V2M2.5 5.5 6 2l3.5 3.5"/></svg>';

/** Which row an arrow key lands on, staying inside the list. */
export function nextRow(index, key, count) {
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
  return Math.max(0, Math.min(count - 1, index + step));
}

export function initProjectRows() {
  const list = document.querySelector("[data-project-rows]");
  if (!list) return;
  const rows = [...list.querySelectorAll(".row-link")];

  for (const icon of list.querySelectorAll("[data-agent-icon]")) {
    const pixels = document.createElement("span");
    pixels.className = "agent-pixels";
    pixels.setAttribute("aria-hidden", "true");
    for (const o of ORDER) {
      const px = document.createElement("i");
      if (o >= 0) {
        px.dataset.o = String(o);
        px.style.setProperty("--o", String(o));
      }
      pixels.append(px);
    }
    icon.append(pixels);
  }

  const keys = document.createElement("div");
  keys.className = "row-keys";
  keys.setAttribute("aria-hidden", "true");
  const caps = {};
  for (const key of ["ArrowUp", "ArrowDown"]) {
    const cap = document.createElement("span");
    cap.className = "keycap";
    cap.dataset.key = key;
    cap.innerHTML = ARROW;
    caps[key] = cap;
    keys.append(cap);
  }
  list.append(keys);

  list.addEventListener("keydown", (event) => {
    const at = rows.indexOf(event.target);
    if (at < 0 || !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    caps[event.key]?.toggleAttribute("data-pressed", true);
    rows[nextRow(at, event.key, rows.length)].focus();
  });
  const release = (key) => caps[key]?.removeAttribute("data-pressed");
  list.addEventListener("keyup", (event) => release(event.key));
  list.addEventListener("focusout", (event) => {
    if (!list.contains(event.relatedTarget)) Object.keys(caps).forEach(release);
  });
}
