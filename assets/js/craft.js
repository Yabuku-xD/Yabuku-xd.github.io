// Shared page craft, loaded as a module on every page: titles that settle out
// of ascii glyphs, the margin ruler on long pages, pixel loaders for anything
// waiting on Spotify, section rules you can pluck, the email pull cord and
// the bouncing 404. On the home page: section numbers that flip, pen marks
// in the intro, project rows that light up and walk with the arrow keys, my
// GitHub days as hills, and the time in Seattle. Each one checks for its
// own markup first.
import { copy } from "./craft/copy.js";
import { initElasticLines } from "./craft/elastic-line.js";
import { initFlapNumbers } from "./craft/flap-number.js";
import { initLocalTime } from "./craft/local-time.js";
import { mountMarker } from "./craft/marker.js";
import { initPixelLoaders } from "./craft/pixel-loader.js";
import { initProjectRows } from "./craft/project-rows.js";
import { initPullCords } from "./craft/pull-cord.js";
import { initRuler } from "./craft/ruler.js";
import { initScramble } from "./craft/scramble.js";
import { initScreensaver } from "./craft/screensaver.js";
import { initTerrain } from "./craft/terrain.js";

// One polite status line for things a screen reader should hear.
let status;
const live = (text) => {
  if (!status) {
    status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("role", "status");
    document.body.append(status);
  }
  status.textContent = "";
  requestAnimationFrame(() => (status.textContent = text));
};

initPixelLoaders(copy.spotify.loading);
initRuler(copy.ruler.label);
initScramble();
initElasticLines();
initPullCords();
initScreensaver(copy.notFound);
initFlapNumbers();
for (const root of document.querySelectorAll("[data-marker]")) mountMarker(root);
initProjectRows();
initTerrain(copy.home.terrain, live);
initLocalTime(copy.home.localTime);
