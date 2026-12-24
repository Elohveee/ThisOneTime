/**
 * existing.ts: finds releases that are already in the backup folder.
 *
 * Purpose:  Skip music saved by an earlier install or copied in by hand.
 * Looks in: The same paths ThisOneTime saves to, described in filenames.ts.
 * Caution:  A wrong match would silently leave music out of the backup, so
 *           anything uncertain stays queued:
 *           - Albums need as many audio files, in one format, as Bandcamp lists.
 *           - Empty files never count. Chrome creates them before writing.
 *           - A leftover temporary ZIP means unzipping may have been cut off.
 *           - Two purchases sharing a name cannot be told apart.
 * Safety:   Only reads file names and sizes. Never creates or changes a file.
 */
import { albumZipName, releaseFolders, tempZipName } from "./filenames.js";
import { TEMP_FOLDER } from "./files.js";
import { settlePhase } from "./release-actions.js";
import type { FormatKey, Library, Release } from "./types.js";

/** Audio extensions, with the format when the extension alone proves it. */
const AUDIO_EXTENSIONS: ReadonlyMap<string, FormatKey | null> = new Map([
  ["flac", "flac"],
  ["wav", "wav"],
  ["aiff", "aiff-lossless"],
  ["aif", "aiff-lossless"],
  ["ogg", "vorbis"],
  // MP3 320 and V0 share an extension, as do ALAC and AAC.
  ["mp3", null],
  ["m4a", null],
]);

/** What was found on disk for one release. */
interface DiskCheck {
  /** How a complete copy is stored, or null when there is none. */
  savedAs: "files" | "zip" | null;
  format: FormatKey | null;
  /** Audio files found, counting only the most complete format. */
  tracks: number;
}

/** Turns "no such file or folder" into null, and rethrows everything else. */
async function orNull<T>(lookup: Promise<T>): Promise<T | null> {
  try {
    return await lookup;
  } catch (error) {
    const name = (error as Error | null)?.name;
    // A type mismatch means a file sits where a folder was expected, or vice versa.
    if (name === "NotFoundError" || name === "TypeMismatchError") return null;
    throw error;
  }
}

/** True when a file exists and has content. */
async function hasContent(folder: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  const handle = await orNull(folder.getFileHandle(name));
  const file = handle && (await orNull(handle.getFile()));
  return Boolean(file?.size);
}

/** Counts the audio files in a folder, using its most complete format. */
async function countAudio(folder: FileSystemDirectoryHandle): Promise<Pick<DiskCheck, "tracks" | "format">> {
  const counts = new Map<string, number>();
  for await (const [name, handle] of folder.entries()) {
    // Names starting with a dot include macOS "._" companion files.
    if (handle.kind !== "file" || name.startsWith(".")) continue;
    const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
    if (!AUDIO_EXTENSIONS.has(extension) || !(await hasContent(folder, name))) continue;
    counts.set(extension, (counts.get(extension) ?? 0) + 1);
  }
  let best: Pick<DiskCheck, "tracks" | "format"> = { tracks: 0, format: null };
  for (const [extension, format] of AUDIO_EXTENSIONS) {
    const tracks = counts.get(extension) ?? 0;
    if (tracks > best.tracks) best = { tracks, format };
  }
  return best;
}

/** Looks for one release at the paths ThisOneTime would save it to. */
async function checkDisk(root: FileSystemDirectoryHandle, release: Release): Promise<DiskCheck> {
  const nothing: DiskCheck = { savedAs: null, format: null, tracks: 0 };
  const [artistName, titleName] = releaseFolders(release);
  const artist = await orNull(root.getDirectoryHandle(artistName));
  if (!artist) return nothing;

  const needed = release.kind === "track" ? 1 : release.trackCount;
  const folder = needed ? await orNull(artist.getDirectoryHandle(titleName)) : null;
  const audio = folder ? await countAudio(folder) : nothing;
  if (needed && audio.tracks >= needed) return { ...audio, savedAs: "files" };

  const zipped = release.kind === "album" && (await hasContent(artist, albumZipName(release)));
  return zipped ? { ...nothing, savedAs: "zip" } : { ...audio, savedAs: null };
}

/**
 * Marks unfinished releases as done when a complete copy is on disk, and notes
 * how many tracks exist when only part of one is. Partial copies stay queued.
 *
 * Queued redownloads are skipped, because the user asked for a fresh copy.
 *
 * @returns How many releases were found.
 */
export async function markExisting(
  root: FileSystemDirectoryHandle,
  library: Library,
  autoUnzip: boolean,
): Promise<number> {
  const pathKey = (release: Release): string => releaseFolders(release).join("/").toLowerCase();
  const baseKey = (release: Release): string => pathKey({ ...release, folderSuffix: "" });
  const sharing = new Map<string, number>();
  for (const release of library.releases) {
    sharing.set(baseKey(release), (sharing.get(baseKey(release)) ?? 0) + 1);
  }

  const temp = await orNull(root.getDirectoryHandle(TEMP_FOLDER));
  let found = 0;
  for (const release of library.releases) {
    delete release.tracksOnDisk;
    if (release.redownload || !["pending", "failed", "attention"].includes(release.status)) continue;
    // A suffix contains the release's own key, so a suffixed path is never shared.
    if (!release.folderSuffix && (sharing.get(baseKey(release)) ?? 0) > 1) continue;

    const copy = await checkDisk(root, release);
    const cutOff = temp && (await orNull(temp.getFileHandle(tempZipName(release))));
    if (!copy.savedAs || cutOff) {
      if (copy.tracks) release.tracksOnDisk = copy.tracks;
      continue;
    }
    release.status = "done";
    release.note = copy.savedAs === "zip" && autoUnzip ? "kept_zip" : null;
    release.format = copy.format;
    release.usedFallback = false;
    release.attempts = 0;
    release.foundOnDisk = true;
    found += 1;
  }
  if (found) settlePhase(library);
  return found;
}
