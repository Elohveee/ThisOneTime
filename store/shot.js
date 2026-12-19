/**
 * shot.js: draws the real ThisOneTime screen with a made-up library.
 *
 * Purpose: Feed Web Store screenshots. Runs the shipped view code with no
 *          Bandcamp, Chrome APIs, or storage. Every artist and title is fictional.
 * Usage:   app-shot.html?scene=running|formats|releases|done[&dark=1]
 *          render.mjs serves and captures it; see store/README.md.
 */
import { getElements } from "./dom.js";
import { defaultPreferences } from "./formats.js";
import { renderApp, renderFormats } from "./view.js";

const params = new URLSearchParams(location.search);
const scene = params.get("scene") ?? "running";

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

const featured = [
  ["Marrow Coast", "Low Tide Hymnal"],
  ["The Velvet Understudy", "Paper Lanterns"],
  ["Juniper Static", "Glasshouse"],
  ["Hollis & the Weathervanes", "Northbound Again"],
  ["Kettle Moon", "Sleepwalk Season"],
  ["Dovetail Choir", "Small Hours"],
  ["Ana Lirio", "Casa de Vidrio"],
  ["Brass Petal", "Undertow EP"],
  ["The Quiet Commons", "Signal Fires"],
  ["Pale Harbour Ensemble", "Drift Studies"],
  ["Moth Radio", "Late Transmissions"],
  ["Tin Orchard", "Rooms Without Doors"],
];
const firstWords = ["Amber", "Hollow", "Lantern", "Cedar", "Velvet", "Static", "Paper", "Copper", "Saltwater", "Midnight", "Glass", "Orchard"];
const secondWords = ["Arcade", "Choir", "Signals", "Parade", "Machines", "Gardens", "Radio", "Harbour", "Theory", "Club"];
const titleWords = ["Afterglow", "Long Weekend", "Blue Hours", "Tidelines", "Second Light", "Weather Report", "Slow Motion", "Kites", "Open Country", "Night Swim", "Postcards", "Room Tone"];

const release = (index, artist, title, extra = {}) => ({
  key: `a${1000 + index}`,
  itemId: String(1000 + index),
  redownloadUrl: "https://example.invalid/download",
  artist,
  title,
  kind: "album",
  hidden: false,
  status: "done",
  note: null,
  format: "flac",
  usedFallback: false,
  attempts: 1,
  folderSuffix: "",
  ...extra,
});

/** 186 releases: the featured twelve first, then generated filler. */
function makeReleases() {
  const list = featured.map(([artist, title], index) => release(index, artist, title));
  for (let index = featured.length; index < 186; index += 1) {
    const artist = `${firstWords[index % firstWords.length]} ${secondWords[(index * 7) % secondWords.length]}`;
    list.push(release(index, artist, titleWords[(index * 5) % titleWords.length]));
  }
  return list;
}

const releases = makeReleases();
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
  username: "vinylmoth",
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

// Scroll this page only; scrollIntoView would also scroll the framing page.
const card = anchor ? document.getElementById(anchor)?.closest(".card") : null;
if (card) document.scrollingElement.scrollTop = card.getBoundingClientRect().top - 24;
document.documentElement.dataset.ready = "1";
