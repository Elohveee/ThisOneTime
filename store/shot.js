/**
 * shot.js: draws the real ThisOneTime screen with an example library.
 *
 * Purpose: Feed Web Store screenshots. Runs the shipped view code with no
 *          Bandcamp, Chrome APIs, or storage. Release names are drawn as blank
 *          bars, so no artist, title or account is made up.
 * Usage:   app-shot.html?scene=running|formats|releases|done[&dark=1]
 *          render.mjs serves and captures it; see store/README.md.
 */
import { getElements } from "./dom.js";
import { defaultPreferences } from "./formats.js";
import { renderApp, renderFormats } from "./view.js";

const params = new URLSearchParams(location.search);
const scene = params.get("scene") ?? "running";

// No transitions: Chrome can capture the page partway through one, half dark and half light.
const still = document.createElement("style");
still.textContent = "* { transition: none !important; }";
document.head.append(still);

// Pick the theme regardless of the system: apply the dark block's rules
// unconditionally for dark, or drop the block for light.
const dark = Boolean(params.get("dark"));
for (const sheet of document.styleSheets) {
  [...sheet.cssRules].forEach((rule, index) => {
    if (!(rule instanceof CSSMediaRule) || !rule.conditionText.includes("dark")) return;
    if (dark) for (const inner of [...rule.cssRules]) sheet.insertRule(inner.cssText, sheet.cssRules.length);
    else sheet.deleteRule(index);
  });
}

const release = (index) => ({
  key: `a${1000 + index}`,
  itemId: String(1000 + index),
  redownloadUrl: "https://example.invalid/download",
  artist: "Artist",
  title: "Title",
  kind: "album",
  hidden: false,
  status: "done",
  note: null,
  format: "flac",
  usedFallback: false,
  attempts: 1,
  folderSuffix: "",
});

const releases = Array.from({ length: 186 }, (_, index) => release(index));
const activity = new Map();
const library = { fanId: 1, phase: "finished", pauseReason: null, releases, ignoredKeys: [] };
let anchor = null;

if (scene === "running" || scene === "formats") {
  library.phase = "running";
  // 74 finished, three working, the rest queued.
  releases.forEach((entry, index) => {
    if (index >= 77) entry.status = "pending";
    if (index % 9 === 4) entry.format = "mp3-320";
    if (index % 9 === 4) entry.usedFallback = true;
  });
  for (const [index, stage, done, total] of [
    [74, "downloading", 64, 100],
    [75, "unzipping", 6, 11],
    [76, "downloading", 18, 100],
  ]) {
    releases[index].status = "active";
    activity.set(releases[index].key, { stage, done, total });
  }
  // Show the working releases at the top of the list.
  releases.unshift(...releases.splice(74, 3));
  anchor = scene === "formats" ? "settings" : null;
  // Settings lock during a run, so the formats shot shows a library between runs.
  if (scene === "formats") {
    library.phase = "idle";
    for (const entry of releases) if (entry.status === "active") entry.status = "pending";
    activity.clear();
  }
}

if (scene === "releases" || scene === "done") {
  releases[1].format = "mp3-320";
  releases[1].usedFallback = true;
  releases[3].note = "kept_zip";
  releases[4].status = "preorder";
  releases[4].format = null;
  releases[6].format = "alac";
  releases[7].status = "pending";
  releases[7].redownload = { note: null };
  releases[10].status = "unavailable";
  releases[10].format = null;
  library.ignoredKeys = [releases[8].key];
  if (scene === "releases") anchor = "releases-title";
  if (scene === "done") {
    releases[7].status = "done";
    delete releases[7].redownload;
  }
}

const settings = { formats: defaultPreferences(), autoUnzip: true, includeHidden: false };
// Turn off the two formats most people skip, so the list looks personal.
for (const format of settings.formats) if (format.key === "wav" || format.key === "aiff-lossless") format.enabled = false;

const state = {
  stage: "ready",
  username: "",
  settings,
  library,
  folder: { name: "Bandcamp" },
  folderAccess: "granted",
  scanCount: releases.length,
  filter: "all",
  search: "",
  page: 1,
  activity,
  notice: null,
};

const elements = getElements();
renderFormats(elements, settings);
renderApp(elements, state);

// Names become blank bars of different lengths.
const barWidths = [52, 64, 44, 70, 48, 40, 58, 46, 55, 67, 50, 61];
document.querySelectorAll(".release-name").forEach((name, index) => {
  const bar = document.createElement("i");
  bar.style.cssText = `display: block; width: ${barWidths[index % barWidths.length]}%; height: 10px; border-radius: 5px; background: color-mix(in srgb, var(--at-text-muted) 38%, transparent);`;
  name.replaceChildren(bar);
  name.removeAttribute("title");
});

// Scroll this page only; scrollIntoView would also scroll the framing page.
const card = anchor ? document.getElementById(anchor)?.closest(".card") : null;
if (card) document.scrollingElement.scrollTop = card.getBoundingClientRect().top - 24;
document.documentElement.dataset.ready = "1";
