/**
 * package.mjs: zips `dist/` into a Chrome Web Store upload.
 *
 * Purpose: Produce `release/thisonetime-<version>.zip` with `manifest.json`
 *          at the zip's root, as the Web Store requires.
 * Checks:  The manifest and package.json versions match, and every file the
 *          manifest names exists in `dist/`. Fails before zipping otherwise.
 * Usage:   pnpm package (builds and tests first)
 * Needs:   The `zip` command, which ships with macOS and most Linux systems.
 */
import { execFileSync } from "node:child_process";
import { access, mkdir, readFile, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);

const manifest = JSON.parse(await readFile(new URL("manifest.json", dist), "utf8"));
const pkg = JSON.parse(await readFile(new URL("package.json", root), "utf8"));

if (manifest.version !== pkg.version) {
  throw new Error(`Version mismatch: manifest.json is ${manifest.version}, package.json is ${pkg.version}.`);
}

// Every path the manifest points at must be in the build, or Chrome rejects the upload.
const referenced = [
  manifest.background?.service_worker,
  ...Object.values(manifest.icons ?? {}),
  ...Object.values(manifest.action?.default_icon ?? {}),
].filter(Boolean);

for (const path of new Set(referenced)) {
  await access(new URL(path, dist)).catch(() => {
    throw new Error(`manifest.json names ${path}, but dist/${path} is missing.`);
  });
}

const releaseDir = new URL("release/", root);
const zipFile = new URL(`thisonetime-${manifest.version}.zip`, releaseDir);
await mkdir(releaseDir, { recursive: true });
await rm(zipFile, { force: true });

// -r recurse, -X drop macOS extra attributes, -q quiet. Run inside dist/ so paths start at its root.
execFileSync("zip", ["-r", "-X", "-q", fileURLToPath(zipFile), ".", "-x", "*.DS_Store"], {
  cwd: fileURLToPath(dist),
  stdio: "inherit",
});

console.log(`Packaged ${fileURLToPath(zipFile)}`);
