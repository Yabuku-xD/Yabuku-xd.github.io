// Renders the social preview cards in assets/og-*.png from scripts/og/cards.js.
// Uses the locally installed Chrome in headless mode, so there is nothing to
// install. Run with `npm run og`.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { scenes } from "../ascii/scenes.js";
import { cards } from "./cards.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const WIDTH = 1200;
const HEIGHT = 630;

const chrome =
  process.env.CHROME_PATH ??
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find(existsSync);

if (!chrome) {
  throw new Error("Chrome not found. Set CHROME_PATH to a Chrome or Chromium binary.");
}

const asset = (path) => pathToFileURL(resolve(here, path)).href;

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Each card's backdrop is its page's ascii scene, frozen at `still` seconds.
const asciiScript = (
  await build({ entryPoints: [resolve(root, "scripts/ascii/hero.js")], bundle: true, format: "esm", minify: true, write: false })
).outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

const pin = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>`;

function page(card) {
  const ground = scenes[card.scene](8, 4).meta.ground;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: GeistMono;
    src: url(${asset("../../fonts/66f30814ff6d7cdf.p.woff2")}) format("woff2");
    font-weight: 100 900;
  }
  :root {
    --color-bg: #e2e3d8;
    --color-text: oklch(0.1496 0 0);
    --color-text-muted: oklch(0.5348 0 0 / 0.85);
  }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    position: relative;
    background: var(--color-bg);
    color: var(--color-text);
    font-family: GeistMono, ui-monospace, monospace;
    text-transform: lowercase;
    -webkit-font-smoothing: antialiased;
  }
  .keep-case { text-transform: none; }
  .scene {
    position: absolute;
    inset: auto 0 0 0;
    height: 350px;
    display: flex;
    align-items: flex-end;
    -webkit-mask-image: linear-gradient(to bottom, transparent, rgb(0 0 0 / 0.08) 12%, rgb(0 0 0 / 0.45) 26%, rgb(0 0 0 / 0.85) 40%, #000 52%);
    mask-image: linear-gradient(to bottom, transparent, rgb(0 0 0 / 0.08) 12%, rgb(0 0 0 / 0.45) 26%, rgb(0 0 0 / 0.85) 40%, #000 52%);
  }
  .scene canvas { flex: none; width: 100%; }
  .copy {
    position: absolute;
    inset: 0 0 auto 0;
    height: 400px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 22px;
    padding: 0 64px;
    text-align: center;
  }
  h1 {
    font-size: ${card.title.length > 12 ? 92 : 112}px;
    line-height: 1;
    font-weight: 500;
    letter-spacing: -0.05em;
  }
  p {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 28px;
    color: var(--color-text-muted);
    letter-spacing: -0.01em;
  }
</style>
</head>
<body>
  <div class="scene" style="background:${ground}" data-ascii-scene="${card.scene}" data-ascii-still="${card.still}" data-ascii-cell="4"></div>
  <div class="copy">
    <h1>${escape(card.title)}</h1>
    <p${card.keepCaseSubtitle ? ' class="keep-case"' : ""}>${card.pin ? pin : ""}${escape(card.subtitle)}</p>
  </div>
  <script type="module">${asciiScript}</script>
</body>
</html>`;
}

const work = mkdtempSync(join(tmpdir(), "og-"));
try {
  for (const card of cards) {
    const html = join(work, `${card.slug}.html`);
    const png = join(work, `${card.slug}.png`);
    const out = join(root, "assets", `og-${card.slug}.jpg`);
    writeFileSync(html, page(card));
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        "--allow-file-access-from-files",
        "--virtual-time-budget=8000",
        `--window-size=${WIDTH},${HEIGHT}`,
        `--screenshot=${png}`,
        pathToFileURL(html).href,
      ],
      { stdio: "ignore" },
    );
    // WhatsApp skips preview images over roughly 300 KB. The full-width ascii
    // band lands near 290 KB at JPEG quality 85, so render at 80 for headroom.
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "80", png, "--out", out], {
      stdio: "ignore",
    });
    const kb = Math.round(statSync(out).size / 1024);
    if (kb > 300) throw new Error(`og-${card.slug}.jpg is ${kb} KB, over the 300 KB preview budget`);
    process.stdout.write(`wrote assets/og-${card.slug}.jpg (${kb} KB)\n`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
