import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import worker, { parseContributions } from "../worker.js";
import { copy } from "../assets/js/craft/copy.js";
import { flapsBetween } from "../assets/js/craft/flap-number.js";
import { penDuration } from "../assets/js/craft/marker.js";
import { nextRow } from "../assets/js/craft/project-rows.js";
import { partOfDay, zoneOffset } from "../assets/js/craft/local-time.js";
import { buildCells, rubber } from "../assets/js/craft/terrain.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(ROOT, "index.html"), "utf8");

test("section numbers flip forward from 00 to their own digit", () => {
  assert.equal(flapsBetween("0", "0"), 0);
  assert.equal(flapsBetween("0", "5"), 5);
  assert.equal(flapsBetween("9", "0"), 1);
  for (const n of ["01", "02", "03", "04", "05"]) assert.match(html, new RegExp(`aria-hidden="true" data-flap>${n}<`));
});

test("pen marks take longer on longer strokes, within limits", () => {
  assert.equal(penDuration(10, false), 260);
  assert.equal(penDuration(10000, true), 820);
  assert.ok(penDuration(400, false) > penDuration(300, false));
});

test("arrow keys walk the project rows and stop at the ends", () => {
  assert.equal(nextRow(0, "ArrowDown", 3), 1);
  assert.equal(nextRow(2, "ArrowDown", 3), 2);
  assert.equal(nextRow(0, "ArrowUp", 3), 0);
  assert.equal(nextRow(1, "End", 3), 2);
  assert.equal(nextRow(2, "Home", 3), 0);
});

test("the local time line reads the part of day from the hour", () => {
  assert.equal(partOfDay(3), "night");
  assert.equal(partOfDay(9), "morning");
  assert.equal(partOfDay(14), "afternoon");
  assert.equal(partOfDay(19), "evening");
  assert.equal(zoneOffset("America/Los_Angeles", new Date("2026-01-15T12:00:00Z")), -8);
  assert.equal(zoneOffset("America/Los_Angeles", new Date("2026-07-15T12:00:00Z")), -7);
  assert.equal(copy.home.localTime("9:05 AM", "morning"), "Right now it is 9:05 AM in Seattle, in the morning.");
});

test("terrain cells keep real counts and put Monday on top", () => {
  assert.deepEqual(buildCells([], 26), []);
  const cells = buildCells(
    [
      { date: "2026-11-14", count: 0 },
      { date: "2026-11-15", count: 4 },
      { date: "2026-11-16", count: 2 },
    ],
    26,
  );
  assert.deepEqual(cells.map((c) => c.count), [0, 4, 2]);
  assert.deepEqual(cells.map((c) => [c.col, c.row]), [[0, 5], [0, 6], [1, 0]]);
  assert.deepEqual(cells.map((c) => c.level), [0, 4, 2]);
  assert.equal(rubber(0.5, 0, 1), 0.5);
  assert.ok(rubber(2, 0, 1) < 1.2);
});

test("new copy uses no long dashes", () => {
  const strings = JSON.stringify(copy.home) + copy.home.terrain.total(1000, 26) + copy.home.terrain.day("Mon, Nov 16", 2);
  assert.doesNotMatch(strings, /[\u2013\u2014]/);
  assert.equal(copy.home.terrain.total(1000, 26), "1,000 contributions on GitHub in the last 26 weeks");
});

const CALENDAR = `
<td tabindex="0" data-ix="0" aria-selected="false" style="width: 10px" data-date="2026-11-14" id="contribution-day-component-6-0" data-level="0" role="gridcell" class="ContributionCalendar-day"></td>
<tool-tip id="tooltip-a" for="contribution-day-component-6-0" popover="manual" class="sr-only position-absolute">No contributions on November 14th.</tool-tip>
<td tabindex="0" data-ix="1" data-date="2026-11-13" id="contribution-day-component-5-0" data-level="3" role="gridcell" class="ContributionCalendar-day"></td>
<tool-tip id="tooltip-b" for="contribution-day-component-5-0" class="sr-only position-absolute">1,203 contributions on November 13th.</tool-tip>
<td data-date="2026-11-15" id="contribution-day-component-0-1" data-level="1" class="ContributionCalendar-day"></td>
<tool-tip for="contribution-day-component-0-1">1 contribution on November 15th.</tool-tip>`;

test("GitHub's calendar markup becomes days in date order", () => {
  assert.deepEqual(parseContributions(CALENDAR), [
    { date: "2026-11-13", count: 1203 },
    { date: "2026-11-14", count: 0 },
    { date: "2026-11-15", count: 1 },
  ]);
  assert.deepEqual(parseContributions("<html></html>"), []);
});

async function contributions(fetchImpl) {
  const original = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    return await worker.fetch(new Request("https://shyamalankannan.com/api/github/contributions"), {
      ASSETS: { fetch: () => new Response("", { status: 404 }) },
    });
  } finally {
    globalThis.fetch = original;
  }
}

test("the contributions route returns real totals and fails loudly, never with made-up days", async () => {
  const ok = await contributions(async () => new Response(CALENDAR));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("X-Robots-Tag"), "noindex");
  assert.match(ok.headers.get("Content-Security-Policy"), /default-src 'self'/);
  const body = await ok.json();
  assert.equal(body.total, 1204);
  assert.equal(body.days.length, 3);

  const down = await contributions(async () => new Response("busy", { status: 503 }));
  assert.equal(down.status, 502);
  assert.ok((await down.json()).error);

  const blank = await contributions(async () => new Response("<html></html>"));
  assert.equal(blank.status, 502);
});

test("the home page carries the markup each piece looks for, and no new section", () => {
  for (const hook of ["data-marker", 'data-mark="underline"', 'data-mark="highlight"', "data-project-rows", "data-terrain", 'data-local-time="America/Los_Angeles"']) {
    assert.ok(html.includes(hook), hook);
  }
  assert.equal(html.match(/data-agent-icon/g).length, 3);
  assert.equal(html.match(/<section /g).length, 5);
});
