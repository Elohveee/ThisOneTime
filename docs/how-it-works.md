# How ThisOneTime Works

A quick walkthrough of how the code fits together. Every source file also starts with a comment explaining what it does.

## The big picture

ThisOneTime is a single extension page. Clicking the toolbar icon opens it in a tab, and that tab handles everything directly—using your existing Bandcamp session without ever seeing your password or cookies.

```text
Find you → Scan your purchases → Pick a format → Download → Unzip → Verify → Remember
```

## 1. Find you

`bandcamp.ts` loads the Bandcamp homepage and pulls your fan ID out of the page data. Your browser handles the logged-in session automatically, so the extension never sees your password or reads your cookies.

## 2. Scan your purchases

`bandcamp.ts` pages through your collection, and `bandcamp-data.ts` validates each item and copies only the fields ThisOneTime needs. Bandcamp's raw data includes payment and gift details that get left behind on purpose.

`library.ts` merges each scan with your saved progress, so releases you've already backed up stay marked done and new purchases get queued.

`existing.ts` then looks in your backup folder for releases with no saved progress, such as after a reinstall. It compares the number of audio files with the track count Bandcamp lists, and leaves anything uncertain in the queue. Albums with only some of their tracks are labeled incomplete and downloaded again in full. It only reads names and sizes, so it can't tell whether an existing file is damaged.

## 3. Pick a format

`formats.ts` walks your preference list and picks the first enabled format Bandcamp offers for that release. Each release downloads in one format only.

## 4. Download

`queue.ts` runs three workers at a time. Each one grabs the next pending release, while `bandcamp.ts` spaces out requests so we don't hammer Bandcamp's servers.

If Bandcamp asks us to slow down, puts up a security check, or logs you out, the queue pauses and tells you what to do. It never tries to work around a security check.

## 5. Save and unzip

`files.ts` streams each download straight into the folder you picked. Chrome only marks a file as finished once its stream closes cleanly, so an interrupted transfer won't look complete.

For albums, `zip.ts` reads the ZIP's table of contents and rejects anything unsafe—like a path trying to escape its folder.

## 6. Verify

Every unzipped file gets checked twice with a CRC-32 checksum: once while it's being written, and again by reading it back from disk. The temporary ZIP is only deleted after every file passes.

| Problem | What happens |
| :--- | :--- |
| Damaged download | Partial files are cleaned up and the download retries |
| Unsupported or suspicious ZIP | The original ZIP stays on disk and gets flagged |
| Expired link | The release is flagged with a link so you can confirm it |
| No enabled format available | The release is flagged and skipped |

## 7. Remember

`storage.ts` keeps your settings, progress, and chosen folder in this Chrome profile using IndexedDB. If you close the tab mid-run, `library.ts` puts any unfinished releases back in the queue next time you open it.

## Managing individual releases

`release-actions.ts` handles the rules for ignoring and redownloading. `view-releases.ts` filters, searches, and paginates the list (in that order) using `pagination.ts`, and `list-controls.ts` wires those controls up to the page.

- **Ignore** saves the release's key on the library so the choice sticks across rescans. Your files aren't touched.
- **Redownload** puts a finished release back in the queue while holding onto its earlier result, so **Cancel** can put it right back.
- **File safety:** if an attempt fails, `files.ts` only removes files it created during that attempt. Anything that was already there stays put.

## Keeping long backups alive

- `timer-worker.ts` keeps request pacing running even when the tab is in the background.
- `tab.ts` makes sure only one ThisOneTime tab runs the queue at a time, and asks Chrome not to discard it.

## Where to start reading

1. `types.ts` for the data shapes and naming.
2. `formats.ts` and `library.ts` for the straightforward, pure logic.
3. `queue.ts` for the main download loop.
4. `bandcamp.ts`, `files.ts`, and `zip.ts` for the heavy lifting.
5. `app.ts` and `view.ts` for the UI.
