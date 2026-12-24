# Mission Brief: Library Download View

**Category:** `Feature` | **Status:** `v1 built, full real-library run passed` | **Product:** `ThisOneTime`

---

## 1. Objective & Context

| Field | Details |
| :--- | :--- |
| **Mission Goal** | Let a logged-in Bandcamp fan back up their whole purchased library in their preferred available format, ready to play, in one click. |
| **User Story** | As a Bandcamp fan, I want to download everything I own and pick back up later so my music stays with me even if a release disappears. |
| **Why build it** | Batchcamp already does this well. ThisOneTime exists for people who want a small, heavily commented, telemetry-free codebase they can actually read in one sitting. |

**References:** [Bandcamp Terms of Use](https://bandcamp.com/terms_of_use)

### 1.1 Audit of existing tools (2026-11-22)

| Tool | Type | License | Last push | Take | Avoid |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [Batchcamp](https://github.com/hyphmongo/batchcamp) | MV3 extension, TypeScript | MIT | 2026-09 | Extension-tab runner, `autoDiscardable: false`, expired-link detection | DOM injection on Bandcamp pages, Sentry and analytics, broad UI surface |
| [bandcampsync](https://github.com/meeb/bandcampsync) | Python CLI | BSD-3 | 2026-11 | Pagination stop rules, per-item matching, HTML-response and expiry checks | Browser fingerprint impersonation to get past client challenges |
| [bandsnatch](https://github.com/Ovyerus/bandsnatch) | Rust CLI | MIT | 2026-11 | Login detection from homepage, 3 req/s limit, 429 retry, filtering undownloadable items | Exported cookies |
| [bandcamp-downloader](https://github.com/easlice/bandcamp-downloader) | Python CLI | MIT | 2025-08 | Hidden-item support, format-to-extension map, end-of-run summary | Exported cookies, single 29 KB file |
| [bandcamp-dl](https://github.com/iliana/bandcamp-dl) | Python script | MIT-0 | 2024-04 | Clearest minimal flow (about 280 lines) | Assumes one digital item per page |
| [bandcamp-collection-downloader](https://github.com/Ezwen/bandcamp-collection-downloader) | Kotlin CLI | AGPL-3.0 | 2024-10 | Concept only | **Do not copy code**, its license would bind this project |

**Takeaways:**

1. All of these tools follow the same four steps: find the fan, page through the collection, read each download page, and fetch the file.
2. Most of the complexity in the CLIs comes from cookie handling and anti-bot workarounds—neither of which a browser extension needs.
3. Most of the complexity in Batchcamp comes from injected page UI and telemetry. Keeping everything on a single extension page drops both.

---

## 2. Functional Requirements

- **Connect:** Clicking the toolbar icon opens the ThisOneTime tab and checks for an active Bandcamp session. If you're logged out, it gives you a link to Bandcamp's login page. ThisOneTime never reads, stores, or asks for your credentials or cookies.
- **Scan:** Loads your full collection with a live count. Hidden items stay excluded unless you opt in.
- **Format preferences:** A saved, ordered list picks the format. For each release, ThisOneTime downloads **exactly one** format—the first enabled one Bandcamp offers.
- **Default order:** FLAC, ALAC, WAV, AIFF, MP3 320, MP3 V0, AAC, Ogg Vorbis. You can reorder them or turn off any you don't want.
- **Choose folder:** You pick a backup folder like `Music/Bandcamp`. Chrome restricts top-level Downloads and Documents folders, so the UI suggests a subfolder. Before opening Chrome's picker, it reminds you to pick **Allow on every visit** so future runs don't keep prompting.
- **Auto-unzip:** On by default. Albums extract to `<Artist>/<Title>/`, ready to play or upload. Turn it off to keep them as `<Artist>/<Artist> - <Title>.zip`.
- **Download:** One **Download library** button runs the queue with 3 concurrent downloads. Only one album unzips at a time to keep disk usage reasonable.
- **Control:** Pause, Resume, and Retry failed.
- **Resume:** Progress persists across closed tabs and Chrome restarts. Once a release is saved and verified it's done, no matter which format it used—changing preferences later won't redownload it.
- **Save:** Single tracks go into `<Artist>/<Title>/<Track>.<ext>`, giving albums and singles the same predictable layout.
- **Summarize:** When finished, shows counts per format, releases that fell back to a lower-priority format, and anything that needs attention.

### Edge cases

| Case | Behavior |
| :--- | :--- |
| Subscription, physical-only, or no redownload URL | Listed as `Not downloadable`, never fails the run |
| Pre-order | Listed as `Pre-order`, picked up on a later run once available |
| First-choice format missing | Use the next enabled format and show which one was used |
| No enabled format available | Marked `No preferred format`, listing what Bandcamp offers. Nothing is downloaded |
| All formats disabled | Download button disabled with an inline explanation |
| Folder permission needs renewing after a restart | Show **Reconnect folder**. One click asks Chrome to restore the same folder, then the queue resumes |
| Folder permission denied | Stay paused and keep all progress. **Reconnect folder** can be tried again |
| Saved folder moved or deleted | Stay paused and ask the user to choose the folder again |
| Disk full | Pause, remove that item's temporary file, and show `Disk full` |
| ZIP damaged or checksum mismatch | Discard partial output and retry the download. After retries, mark it failed |
| ZIP uses an unsupported feature (for example ZIP64 or encryption) | Keep the original ZIP, mark `Kept as ZIP`, and count it as saved |
| ZIP entry has an unsafe path (`../`, absolute path) | Refuse the extraction and keep the ZIP. Never write outside the release folder |
| Files moved or deleted after backup | Still counts as finished, so uploading then clearing local copies does not trigger re-downloads |
| HTTP 429 | Honor `Retry-After`, otherwise wait 10 s. Maximum 5 attempts |
| **Bandcamp client challenge** | **Pause the queue and ask the user to open Bandcamp and continue normally. Never solve, bypass, or spoof it** |
| Expired link needing email confirmation | Detect it only when the file request returns HTML, then mark `Needs confirmation` with a link to the item. The user completes it. Never trust the page's `.email-reauth-error` element alone |
| Sale type looks physical (`p`) | Do not skip by sale type. Use the redownload URL and download page to decide |
| HTML or empty file returned instead of music | Stop before saving it and mark it failed |
| Same artist and title twice | Append the item ID to the filename |
| Illegal filename characters, long names | Sanitized and truncated in one tested function |
| Session expires mid-run | Pause and ask the user to log in, then resume |
| Extension opened in a second tab | A Web Lock gives one tab control. The other tab says the app is already open |

---

## 3. Visual & Logic Specifications

One screen, one primary action. No popup, options page, or injected Bandcamp UI.

| Property | Value / Behavior |
| :--- | :--- |
| Layout | Centered column, `720px` max width, `16px` gap |
| Header | Name, logged-in fan, theme follows the system |
| Controls | Backup folder, format preferences, auto-unzip switch, hidden-items checkbox, primary action |
| Format preferences | Ordered rows with rank, enable checkbox, and Move up / Move down buttons. No drag-only interaction |
| Progress | Overall bar, then `done / total` and active items |
| Results | Compact list filtered by All, Pending, Active, Needs attention |
| Colors | `--at-bg-main`, `--at-bg-surface`, `--at-text-main`, `--at-text-muted`, `--at-accent`, `--at-border` |
| Shape | `8px` radius, `1px` borders, `14px` base font |

| State | Primary action | Behavior |
| :--- | :--- | :--- |
| Logged out | Log in to Bandcamp | Opens Bandcamp |
| Scanning | Disabled | Live item count |
| No folder | Choose backup folder | Opens the folder picker |
| Ready | Download library | Shows item count |
| Running | Pause | Shows downloading or unzipping per item, announced politely to screen readers |
| Paused | Resume | Shows the reason |
| Needs folder access | Reconnect folder | Shown only when Chrome needs permission again. Explains that it takes one click |
| Finished | Retry failed, if any | Summary |
| Transitions | | Color shifts `150ms ease-in-out` |

---

## 4. Technical Constraints

### Architecture

```text
Toolbar click → background.ts → opens app.html
                                    │
                                    ├─ bandcamp.ts   talks to Bandcamp
                                    ├─ library.ts    merges scans and progress
                                    ├─ queue.ts      decides what runs next
                                    ├─ formats.ts    picks the best format
                                    ├─ files.ts      streams to the chosen folder
                                    ├─ zip.ts        extracts and verifies albums
                                    ├─ storage.ts    saves settings and progress
                                    ├─ view.ts       draws the interface
                                    └─ filenames.ts  builds safe paths
```

**Why run in an extension tab instead of the service worker?** Service workers go to sleep when idle and don't have `DOMParser`. A tab that stays open avoids both issues, so the background worker stays just a few lines long.

**Why use the File System Access API instead of `chrome.downloads`?** Chrome's downloads API can't read a finished file back from disk, which makes unzipping impossible. Writing straight to a folder you pick gives albums and tracks the same save path, drops the `downloads` permission, and gives us byte-level progress. Spike S4 confirmed that the saved folder handle survives restarts and that "Allow on every visit" skips the permission prompt.

### Format selection

`chooseFormat(preferences, availableFormats)` is a small pure function. It returns the first enabled preference that exists in the release's `downloads` object, or `null`. Bandcamp keys confirmed by Spike S1: `flac`, `alac`, `wav`, `aiff-lossless`, `mp3-320`, `mp3-v0`, `aac-hi`, `vorbis`.

### Auto-unzip pipeline

1. Stream the ZIP to a temporary file in `<backup folder>/.thisonetime-tmp/`.
2. Read the ZIP's central directory from the end of the file and validate every entry path.
3. Extract each entry. Stored entries copy directly, and Deflate entries use Chrome's native `DecompressionStream("deflate-raw")`.
4. Check each file's size and CRC-32 against the ZIP.
5. Mark the release finished, then delete the temporary ZIP. **The ZIP is never deleted before every file verifies.**

Extraction temporarily needs about twice the album's size in free disk space.

### Repository

```text
manifest.json
icons/               Toolbar icons and page logo
scripts/              Build helpers
src/app.html          Page markup
src/app.css           Tokens and styles
src/app.ts            Controller for clicks and startup
src/background.ts     Opens or focuses the app tab
src/bandcamp.ts       Requests to Bandcamp
src/bandcamp-data.ts  Validates untrusted Bandcamp data
src/crc32.ts          ZIP checksum
src/dom.ts            Finds page elements
src/files.ts          Folder access and streaming writes
src/existing.ts       Finds releases already in the backup folder
src/filenames.ts      Pure path helpers
src/formats.ts        Format list, defaults, and chooseFormat
src/library.ts        Pure scan, recovery, and summary rules
src/list-controls.ts  Filter, search, page, and row action events
src/pagination.ts     Pure page calculation
src/queue.ts          Concurrency, pause, retry
src/release-actions.ts  Ignore, redownload, and search rules
src/storage.ts        Typed IndexedDB access
src/tab.ts            Single-tab lock and discard protection
src/timer.ts          Cancellable background-safe delay
src/timer-worker.ts   Timer that keeps running in hidden tabs
src/types.ts          Shared interfaces
src/view.ts           Main interface rendering
src/view-lists.ts     Format rows
src/view-releases.ts  Release rows, search results, and pages
src/zip.ts            Dependency-free ZIP reader
src/zip-errors.ts     ZIP failure categories
tests/                Unit and end-to-end tests with synthetic data
docs/mission.md       This brief
docs/mission-library-controls.md  Ignore, search, pagination, redownload
docs/how-it-works.md  Plain-language walkthrough
```

### Bandcamp flow (undocumented, confirmed by Spike S1 on 2026-11-22)

1. `GET https://bandcamp.com/`, read `#HomepageApp[data-blob]` for `pageContext.identity`.
2. `POST /api/fancollection/1/collection_items` with `fan_id`, `count: 100`, and `older_than_token`. Stop on an empty page, `more_available: false`, or a repeated token.
3. Join each item to `redownload_urls` using `sale_item_type + sale_item_id`.
4. Just before downloading, fetch the redownload page, read `#pagedata[data-blob]`, match `digital_items[].item_id`, run `chooseFormat`, and take that format's URL.
5. Do not call `statdownload` by default. S1 reached the file directly. Add it only if real runs show direct links failing.
6. Stream the final URL with `fetch` into the chosen folder.

### Permissions

Host access to `https://bandcamp.com/*`, `https://*.bandcamp.com/*`, and `https://*.bcbits.com/*`. Folder access is granted by the user through Chrome's picker. No `storage`, `downloads`, `cookies`, `tabs`, `scripting`, or content scripts.

### Code standards

- **Stack:** Strict TypeScript compiled with `tsc`. No bundler and **zero runtime dependencies**. pnpm for dev tools.
- **Size budget:** About 1,650 lines of code, excluding comments and tests. No source file over 200.
- **Comments:** Every file opens with a structured header covering purpose, inputs and outputs, interactions, and failure modes. Every exported function has TSDoc. Every Bandcamp quirk gets a comment explaining **why** and naming the assumption.
- **Isolation:** Only `bandcamp.ts` knows Bandcamp's data shapes, so a site change has one place to fix.
- **Parsing:** Validate untrusted JSON before use. Render with `textContent`, never `innerHTML`.
- **Privacy:** No analytics, crash reporting, remote code, or external servers. Signed URLs are never logged. Bandcamp's page data includes payment and gift fields, so `bandcamp.ts` copies only an explicit allowlist of fields and never stores or logs raw blobs.
- **Public repo safety:** Fixtures are hand-written. Never commit real account data, cookies, or signed URLs.

### UI approach

For a single-screen app, a UI framework would add more code than it saves. We use plain HTML and CSS with semantic `--at-*` color tokens.

### Spikes before feature work

The spike code was cleaned up after v1 shipped, though it's still in git history at commit `59491d6` under `spikes/`.

| ID | Question | Pass condition |
| :--- | :--- | :--- |
| S1 ✓ | Does the flow work from an extension page with the user's session? | **Passed 2026-11-22.** Read the fan, two collection pages with no overlap, and the first bytes of one real ZIP |
| S2 ✓ | Can an extension page stream Bandcamp files into a chosen folder? | **Passed 2026-11-22.** One album and one track saved at the right paths, verified on disk, and played |
| S3 ✓ | Does a long run stay healthy? | **Passed 2026-11-22.** 50 albums and 333 files verified at 3 concurrent, through 4 pauses, a tab close, and 5 resumes |
| S4 ✓ | Does folder access survive a browser restart? | **Passed 2026-11-22.** The saved folder worked after three restarts, with no prompt after choosing "Allow on every visit" |
| S5 ✓ | Do real Bandcamp ZIPs extract correctly? | **Passed 2026-11-22.** Three FLAC albums up to 2.8 GB (56 files) passed CRC-32 on write and read-back, and played normally |

---

## 5. Definition of Done

- [x] **Code Quality:** Strict TypeScript, no `any`, no hardcoded colors outside the token definitions.
- [x] **Simplicity:** Meets the size budget with zero runtime dependencies.
- [x] **Documentation:** Every file and export is commented to the standard above.
- [x] **Tests:** Parsing, pagination, queue, format fallback, ZIP extraction, unsafe ZIP paths, and filenames covered with synthetic fixtures.
- [x] **Theming:** Verified in Light and Dark.
- [ ] **Accessibility:** Keyboard navigable, labeled controls, progress announced.
- [x] **Real run:** A full real library downloaded successfully, as reported by the owner on 2026-11-23. Fallback formats were verified against a simulated Bandcamp.
- [x] **Security:** Permissions match this brief. No secrets or personal data in git history.
- [ ] **Policy gate:** Bandcamp's Acceptable Use Policy reviewed before any store listing.
- [x] **Agent Verification:** Screenshots and terminal output recorded.

---

## 6. Development Notes

- **Terms:** Bandcamp's Terms of Use (effective 2026-05-07) limit content to personal, non-commercial use and encourage fans to download what they buy. The linked Acceptable Use Policy still needs a proper read, and the last third of the Terms was only reviewed via summary.
- **Fragility:** Since this relies on undocumented endpoints, a Bandcamp change could break it without warning.
- **Already downloaded:** Releases recorded by ThisOneTime are skipped. Since 2026-12-24, `existing.ts` also finds unrecorded copies saved at ThisOneTime's own paths by matching track counts. **Known limit:** other folder layouts aren't detected, and existing files aren't checked for damage.
- **S1 findings:** Tested against one real account and one file. All 8 formats were offered, the file host returned `206` for a byte-range request, and the page's email-confirmation check falsely flagged a working download. Byte-range resume would be nice to add later, but v1 keeps things simpler by restarting interrupted files.
- **S2 findings:** A 60.2 MB album ZIP and a 12.8 MB track streamed at 26.1 and 16.7 MB/s, with exact size matches, no save dialogs, and no leftover swap files. The ZIP passed `unzip -t` with 3 flat entries (including cover art). Both came from `popplers5.bandcamp.com`, so we might be able to drop `*.bcbits.com` after broader testing.
- **v1 verification:** 40 automated tests pass. The built UI also ran in a real browser against a simulated Bandcamp, covering file writes, pause, resume, a closed tab, the single-tab lock, fallback formats, and both themes. The owner then downloaded their full real Bandcamp library successfully on 2026-11-23.
- **Hidden tabs:** A worker timer, held Web Lock, and disabled auto-discard are there to keep long runs moving while the tab is hidden, though hidden-tab behavior wasn't measured separately during the full run.
- **Unverified on real data:** Hidden-item scanning, real rate-limit responses, real expired links, and ZIP64 albums.
- **S3 findings:** All 50 albums finished with zero retries, rate limits, challenges, duplicate completions, or leftover temp files. Throughput averaged 29.2 MB/s at 3 concurrent—roughly matching single downloads (26–30 MB/s)—so bumping concurrency probably won't help on this connection. Restarted transfers re-downloaded 445.5 MB across 5 interruptions (~10% overhead), making byte-range resume a solid future upgrade. Peak sampled heap was 193.6 MB.
- **S5 findings:** All 56 real ZIP entries were flat, UTF-8 named, and stored uncompressed. Verified extraction ran at 130–146 MB/s, far faster than the 26–30 MB/s download speed. Deflate is currently only tested against generated ZIPs. We didn't hit any album over 4 GB, so real ZIP64 behavior is still unknown and those albums stay as ZIPs in v1. The test library had over 945 eligible albums, so queue state needs to scale comfortably past 1,000 releases.
- **Tab must stay open:** Everything runs in the extension tab. Closing it pauses the run, and anything in progress restarts when you resume.
- **S4 findings:** The folder handle lasted across three restarts. A one-time grant reset to `prompt` after restart, while "Allow on every visit" stayed `granted` automatically. **Reconnect folder** covers one-time grants or revoked access. Tested on one Mac and Chrome profile.
- **Naming:** "ThisOneTime" is a nod to the "this one time, at band camp" line from *American Pie*. Not affiliated with Bandcamp or the movie.

---

## 7. Implementation Tracker

### Status Legend

| Symbol | Meaning |
| :--- | :--- |
| `✓` | Implemented and verified |
| `○` | Specified, not yet started |
| `◐` | Partially implemented |
| `✗` | Intentionally deferred or descoped |

### Foundation

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| F-01 | Public repository, MIT license, README | `✓` | |
| F-02 | MV3 manifest, TypeScript build, tests | `✓` | |
| F-03 | Spikes S1 to S5 | `✓` | All passed on 2026-11-22 |

### Library

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| L-01 | Login detection | `✓` | |
| L-02 | Collection scan and pagination | `✓` | |
| L-03 | Hidden items opt-in | `◐` | Built and tested with synthetic data |
| L-04 | Download-page lookup | `✓` | |

### Queue

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| Q-01 | Concurrent queue, pause, resume | `✓` | |
| Q-02 | Persistent progress | `✓` | |
| Q-03 | Rate limit and retry handling | `◐` | Real rate limits not yet observed |
| Q-04 | Challenge, expiry, and bad-file handling | `◐` | Real challenges and expired links not yet observed |
| Q-05 | Safe filenames | `✓` | |

### Format Preferences

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| P-01 | Saved ordered format list | `✓` | |
| P-02 | Reorder and enable controls | `✓` | Keyboard accessible |
| P-03 | `chooseFormat` fallback | `✓` | Exactly one format per release |
| P-04 | Fallback reporting | `✓` | |

### Files & Unzip

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| Z-01 | Backup folder picker and saved access | `✓` | Includes Reconnect folder when permission is needed |
| Z-02 | Streaming file writer | `✓` | |
| Z-03 | ZIP reader with path validation | `✓` | No dependencies |
| Z-04 | CRC-32 verification | `✓` | |
| Z-05 | Auto-unzip setting | `✓` | On by default |
| Z-06 | Temporary file cleanup | `✓` | ZIP removed only after verification |

### Interface

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| U-01 | Single-page states | `✓` | |
| U-02 | Progress and results list | `✓` | |
| U-03 | Light, Dark, and accessibility pass | `◐` | Themes verified. Full keyboard and screen reader audit pending |

### Deferred

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| D-01 | ZIP64 extraction | `✗` | Oversized albums are kept as ZIPs in v1 |
| D-02 | Cover art, filename templates | `✗` | Bandcamp ZIPs generally suffice for v1 |
| D-06 | Byte-range resume | `✗` | Would avoid re-downloading interrupted files |
| D-03 | Firefox support | `✗` | Needs a different folder-writing approach |
| D-04 | Scheduled background sync | `✗` | Conflicts with the simple tab model |
| D-05 | Direct upload to remote storage | `✗` | v1 writes to a folder that backup tools can watch |
