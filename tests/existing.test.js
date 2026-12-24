/**
 * existing.test.js: tests for finding music already in the backup folder.
 *
 * Run with: pnpm test
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createBandcampClient } from "../dist/bandcamp.js";
import { markExisting } from "../dist/existing.js";
import { defaultPreferences } from "../dist/formats.js";
import { createLibrary, mergeScan, summarize } from "../dist/library.js";
import { createQueue } from "../dist/queue.js";
import { queueRedownload } from "../dist/release-actions.js";
import { metaText } from "../dist/view-releases.js";
import { fakeBandcamp, makeRelease, MemoryFolder, noWait, parseHtml } from "./helpers.js";

const libraryWith = (...releases) => ({ ...createLibrary(1), releases });
const album = (overrides = {}) => makeRelease("a1", { title: "Album", trackCount: 2, ...overrides });

/** Creates a folder from paths. Files hold "audio" unless content is given. */
async function folderWith(files) {
  const root = new MemoryFolder();
  for (const entry of files) {
    const [path, content] = Array.isArray(entry) ? entry : [entry, "audio"];
    const parts = path.split("/");
    const name = parts.pop();
    let folder = root;
    for (const part of parts) folder = await folder.getDirectoryHandle(part, { create: true });
    folder.files.set(name, new Blob([content]));
  }
  return root;
}

/** Checks one release against a folder and returns it. */
async function check(release, files, autoUnzip = true) {
  await markExisting(await folderWith(files), libraryWith(release), autoUnzip);
  return release;
}

test("a reinstalled extension finds its earlier backup and downloads only what is missing", async () => {
  const server = fakeBandcamp({ count: 3 });
  const client = createBandcampClient({ fetchImpl: server.fetch, parseHtml, wait: noWait });
  const settings = { formats: defaultPreferences(), autoUnzip: true, includeHidden: false };
  const root = new MemoryFolder();
  const scanned = async () => {
    const library = createLibrary(42);
    mergeScan(library, await client.scanLibrary(42, false, () => undefined));
    return library;
  };
  const run = (library) =>
    createQueue({ client, root, library, settings, save: async () => undefined, onChange: () => undefined, wait: noWait }).start();

  await run(await scanned());
  await (await root.getDirectoryHandle("Test Artist")).removeEntry("Album 2", { recursive: true });

  const library = await scanned();
  assert.equal(await markExisting(root, library, true), 2);
  assert.deepEqual(library.releases.map((release) => release.status), ["done", "pending", "done"]);
  assert.equal(summarize(library).foundOnDisk, 2);
  await run(library);
  assert.deepEqual([1, 2, 3].map((id) => server.fileRequests.get(id)), [1, 2, 1]);
  assert.equal(library.releases[1].foundOnDisk, undefined);
});

test("a complete album is found and its format reported when certain", async () => {
  const flac = await check(album(), ["Test Artist/Album/1.flac", "Test Artist/Album/2.FLAC", "Test Artist/Album/cover.jpg"]);
  assert.deepEqual([flac.status, flac.format, flac.foundOnDisk], ["done", "flac", true]);
  const mp3 = await check(album({ status: "failed", note: "download_failed", attempts: 3 }), ["Test Artist/Album/1.mp3", "Test Artist/Album/2.mp3"]);
  assert.deepEqual([mp3.status, mp3.note, mp3.format, mp3.attempts], ["done", null, null, 0]);
});

test("incomplete albums stay queued", async () => {
  const one = "Test Artist/Album/1.flac";
  const cases = [
    [],
    [one],
    [one, "Test Artist/Album/cover.jpg"],
    [one, ["Test Artist/Album/2.flac", ""]],
    [one, "Test Artist/Album/2.mp3"],
    [one, "Test Artist/Album/._1.flac"],
    // An unzip cut off by a closed tab leaves its temporary ZIP behind.
    [one, "Test Artist/Album/2.flac", ".thisonetime-tmp/a1.zip"],
  ];
  for (const files of cases) assert.equal((await check(album(), files)).status, "pending", JSON.stringify(files));
});

test("partial albums are labeled incomplete, and empty ones are not", async () => {
  const one = "Test Artist/Album/1.flac";
  const label = async (files) => metaText(await check(album(), files), false);
  assert.equal(await label([one]), "Incomplete · 1 of 2 tracks");
  assert.equal(await label([one, ["Test Artist/Album/2.flac", ""]]), "Incomplete · 1 of 2 tracks");
  assert.equal(await label([one, "Test Artist/Album/2.flac", ".thisonetime-tmp/a1.zip"]), "Incomplete");
  assert.equal(await label(["Test Artist/Album/cover.jpg"]), "Queued");
});

test("the incomplete label clears once the tracks are gone or the album is whole", async () => {
  const release = await check(album(), ["Test Artist/Album/1.flac"]);
  const library = libraryWith(release);
  assert.equal(summarize(library).incomplete, 1);
  await markExisting(await folderWith([]), library, true);
  assert.equal(release.tracksOnDisk, undefined);
  await markExisting(await folderWith(["Test Artist/Album/1.flac"]), library, true);
  await markExisting(await folderWith(["Test Artist/Album/1.flac", "Test Artist/Album/2.flac"]), library, true);
  assert.deepEqual([release.status, release.tracksOnDisk, summarize(library).incomplete], ["done", undefined, 0]);
});

test("downloading an incomplete album fills it in and clears the label", async () => {
  const server = fakeBandcamp({ count: 1, trackCounts: { 1: 2 } });
  const client = createBandcampClient({ fetchImpl: server.fetch, parseHtml, wait: noWait });
  const library = createLibrary(42);
  mergeScan(library, await client.scanLibrary(42, false, () => undefined));
  const root = await folderWith(["Test Artist/Album 1/02 Other.flac"]);
  await markExisting(root, library, true);
  assert.equal(library.releases[0].tracksOnDisk, 1);
  const settings = { formats: defaultPreferences(), autoUnzip: true, includeHidden: false };
  await createQueue({ client, root, library, settings, save: async () => undefined, onChange: () => undefined, wait: noWait }).start();
  assert.deepEqual([library.releases[0].status, library.releases[0].tracksOnDisk], ["done", undefined]);
  assert.ok(root.paths().includes("Test Artist/Album 1/01 Song 1.flac"));
});

test("an album with an unknown track count stays queued", async () => {
  const release = await check(album({ trackCount: undefined }), ["Test Artist/Album/1.flac"]);
  assert.equal(release.status, "pending");
});

test("single tracks and kept ZIPs are found", async () => {
  const track = await check(album({ kind: "track", trackCount: undefined }), ["Test Artist/Album/Album.flac"]);
  assert.equal(track.status, "done");
  const zip = ["Test Artist/Test Artist - Album.zip"];
  assert.deepEqual([(await check(album(), zip)).status, (await check(album(), zip)).note], ["done", "kept_zip"]);
  assert.equal((await check(album(), zip, false)).note, null);
  assert.equal((await check(album(), [[zip[0], ""]])).status, "pending");
});

test("purchases sharing a name are not guessed at", async () => {
  const library = libraryWith(album(), makeRelease("a2", { title: "Album", trackCount: 2, folderSuffix: " [a2]" }));
  const root = await folderWith([
    "Test Artist/Album/1.flac",
    "Test Artist/Album/2.flac",
    "Test Artist/Album [a2]/1.flac",
    "Test Artist/Album [a2]/2.flac",
  ]);
  await markExisting(root, library, true);
  assert.deepEqual(library.releases.map((release) => release.status), ["pending", "done"]);
});

test("a queued redownload is not canceled by its existing files", async () => {
  const release = album({ status: "done", format: "flac" });
  const library = libraryWith(release);
  queueRedownload(library, release);
  await markExisting(await folderWith(["Test Artist/Album/1.flac", "Test Artist/Album/2.flac"]), library, true);
  assert.equal(release.status, "pending");
});

test("checking never creates folders, and lost access is reported", async () => {
  const root = new MemoryFolder();
  await markExisting(root, libraryWith(album()), true);
  assert.equal(root.folders.size, 0);
  root.getDirectoryHandle = async () => {
    throw new DOMException("denied", "NotAllowedError");
  };
  await assert.rejects(markExisting(root, libraryWith(album()), true), { name: "NotAllowedError" });
});
