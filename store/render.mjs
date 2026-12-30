/**
 * render.mjs: captures the Web Store screenshots and promo tile.
 *
 * Purpose: Draw the real extension screen with blank release names, framed with a
 *          headline, and save exact-size PNGs into store/images/.
 * How:     Copies dist/ and this folder's pages into store/.build/, serves it
 *          on 127.0.0.1, and screenshots each page with headless Chrome.
 * Usage:   pnpm store:images (builds first). Set CHROME to override the browser path.
 */
import { execFile } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const store = new URL("./", import.meta.url);
const build = new URL(".build/", store);
const images = new URL("images/", store);
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const shots = [
  {
    file: "screenshot-1-backup.png",
    scene: "running",
    title: "Your whole Bandcamp library, *backed up*.",
    body: "One click downloads everything you bought. Pause, close the tab, or restart Chrome, and pick up where you left off.",
  },
  {
    file: "screenshot-2-formats.png",
    scene: "formats",
    title: "Your format, *every time*.",
    body: "Rank FLAC, ALAC, MP3, and more. Each release downloads once, in the best format it offers.",
  },
  {
    file: "screenshot-3-releases.png",
    scene: "releases",
    title: "Search, ignore, *redownload*.",
    body: "Find any release in seconds. Leave out what you don't want, and grab a fresh copy of what you do.",
  },
  {
    file: "screenshot-4-done.png",
    scene: "done",
    dark: true,
    title: "Unzipped, verified, *ready to play*.",
    body: "Albums land in Artist/Title folders, checked with CRC-32. No analytics, no servers, nothing collected.",
  },
];

// 1. Stage the shipped build plus the screenshot pages.
await rm(build, { recursive: true, force: true });
await cp(new URL("../dist/", store), build, { recursive: true });
for (const name of ["shot.js", "frame.html", "promo.html"]) await cp(new URL(name, store), new URL(name, build));
const appHtml = await readFile(new URL("app.html", build), "utf8");
await writeFile(new URL("app-shot.html", build), appHtml.replace('src="app.js"', 'src="shot.js"'));

// 2. Serve it, since module scripts do not load from file:// URLs.
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname).replace(/^\/+/, "");
  try {
    const body = await readFile(new URL(path, build));
    response.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}/`;

// 3. Capture. Chrome runs asynchronously so this process can keep serving it.
try {
  await mkdir(images, { recursive: true });
  const run = (url, file, width, height) =>
    new Promise((resolve, reject) => {
      execFile(chrome, [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=1",
        `--window-size=${width},${height}`,
        "--virtual-time-budget=4000",
        `--screenshot=${fileURLToPath(new URL(file, images))}`,
        url,
      ], (error) => (error ? reject(error) : resolve(console.log(`Saved store/images/${file}`))));
    });
  for (const shot of shots) {
    const query = new URLSearchParams({ scene: shot.scene, title: shot.title, body: shot.body });
    if (shot.dark) query.set("dark", "1");
    await run(`${origin}frame.html?${query}`, shot.file, 1280, 800);
  }
  await run(`${origin}promo.html`, "promo-small-440x280.png", 440, 280);
} finally {
  server.close();
}
