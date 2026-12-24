# Mission Brief: Library Controls

**ID:** `TOT-02` | **Category:** `Feature` | **Status:** `Built, awaiting a real album redownload` | **Product:** `ThisOneTime`

---

## 1. Objective & Context

| Field | Details |
| :--- | :--- |
| **Mission Goal** | Let users browse and find any release, leave specific ones out of backups, and redownload releases on demand. |
| **User Story** | As a Bandcamp collector, I want control over individual releases so my backup only has what I want and I can easily replace a lost or damaged copy. |

**References:**
- Original brief: [mission.md](mission.md)
- Code tour: [how-it-works.md](how-it-works.md)

---

## 2. Functional Requirements

### Ignore

- Each release row has an **Ignore** button. Ignored rows stay in the list, muted, with an `Ignored` label.
- Ignored releases are skipped during downloads and retries, and they don't count toward progress or status totals.
- Ignoring never deletes or moves anything on disk.
- Clicking **Stop ignoring** puts the release back where it was: finished releases stay finished (no redownload), and unfinished ones rejoin the queue.
- The ignored choice sticks across reloads, rescans, Chrome restarts, and toggling hidden items.
- An **Ignored** filter shows just those releases.

### Search

- A search box above the release list filters as you type.
- It does a trimmed, case-insensitive substring match against `<artist> <title>`, so both `kid a` and `radiohead kid` match *Radiohead, Kid A*.
- Search stacks with the active filter, covers the whole library, and runs before pagination.
- The list shows how many releases matched, or a clear message if nothing did.
- Search text resets between visits.

### Pagination

- Pagination replaces the old 200-row cap so every release is reachable, with 50 releases per page.
- Below the list: **Previous** and **Next** buttons alongside `Page 2 of 19` and `Showing 51–100 of 945`. These hide automatically when everything fits on one page.
- Items are filtered, then searched, then paginated, without changing release order.
- Changing the search text or filter jumps back to page 1.
- Progress updates and row actions keep you on the current page. If the list shrinks past your current page, it snaps back to the last valid one.
- The current page resets between visits.

### Redownload

- Finished releases have a **Redownload** button. You can queue several and kick them off with the main button (e.g., `Redownload 3`).
- A queued or failed redownload shows **Cancel**, which restores its earlier finished state.
- Redownloads use your current format preferences, so this also doubles as a way to upgrade or switch a release's format.
- Files go to the current backup folder at the release's usual path.
- A failed or paused redownload never removes an existing good copy.
- If the new format differs from the old one, the old files stay put—ThisOneTime only deletes files it wrote during the current attempt.
- **Redownload** is disabled (with a short explanation) if a release didn't show up in the latest scan, since its saved link may no longer work.

### Edge cases

| Case | Behavior |
| :--- | :--- |
| Queue is running | Row actions are disabled. Pause first |
| Queue is paused | Row actions work, then **Resume** continues |
| Ignoring a queued redownload | The redownload is canceled and the release stays finished |
| Redownload fails | Shown under Needs attention. **Retry failed** or **Cancel** both work |
| Tab closes during a redownload | Returns to the queue, and its finished record is preserved |
| Latest scan failed | Saved links are used. An expired link shows `Needs confirmation` |
| Existing saved library | Loads without migration steps. Missing new fields mean "not ignored" and "not redownloading" |

---

## 3. Visual & Logic Specifications

### Layout

| Property | Value / Behavior |
| :--- | :--- |
| Search | Full-width `type="search"` input between the Releases heading and list, labeled `Search releases` |
| Filters | All, Pending, Active, Needs attention, Ignored |
| Pagination | Below the list: Previous, page and range text, Next. The range text is announced politely to screen readers |
| Row | Name, status, then one or two compact text buttons |
| Ignored row | Muted using existing `--at-*` tokens, without relying on color alone |
| Narrow screens | Row actions wrap below the name |

### Row actions

| Release state | Actions |
| :--- | :--- |
| Done | Redownload, Ignore |
| Queued for redownload, or failed redownload | Cancel, Ignore |
| Pending, attention, failed, pre-order, or unavailable | Ignore |
| Ignored | Stop ignoring |
| Any row while running | Disabled |

---

## 4. Technical Constraints

### Data model

```ts
interface Library {
  // ...existing fields
  /** Release keys the user chose to leave out. */
  ignoredKeys?: string[];
}

interface Release {
  // ...existing fields
  /** Present while replacing a finished copy. Holds the earlier note. */
  redownload?: { note: ReleaseNote | null };
  /** A finished release that was absent from the latest scan. */
  missingFromScan?: boolean;
}
```

- **Ignored keys live on the library** rather than on each release, so `mergeScan` can't accidentally drop them if a release disappears and later comes back.
- **`redownload` holds the earlier note while `format` and `usedFallback` stay untouched until the new download succeeds.** That makes **Cancel** a clean, exact restore.

### Required fixes found during planning

1. **Protect existing files.** When an attempt fails, `extractAlbum` in `files.ts` deletes every file it wrote. On a redownload, those might be the user's good copies—so it needs to track which files were already there and only clean up newly created ones.
2. **Refresh links on finished releases.** `mergeScan` in `library.ts` keeps old signed links for finished releases. It needs to grab the fresh link while keeping the saved artist and title, so a redownload still lands in the same folder even if the release was renamed.
3. **Keep redownload records across scans.** `mergeScan` normally drops unfinished releases that are missing from a scan. Releases with `redownload` set should be kept around just like finished ones.

### Code changes

| File | Change |
| :--- | :--- |
| `src/release-actions.ts` (new) | Pure rules: ignore, restore, queue, cancel, eligibility, search match |
| `src/pagination.ts` (new) | Pure page calculation with clamping |
| `src/types.ts` | New optional fields |
| `src/library.ts` | Scan fixes. `summarize` and `retryProblems` skip ignored releases |
| `src/queue.ts` | Workers skip ignored releases. Success clears `redownload` |
| `src/files.ts` | Existing-file protection |
| `src/view.ts`, `src/view-lists.ts` | Search, Ignored filter, pagination, row actions, button label |
| `src/app.ts`, `src/dom.ts`, `src/app.html`, `src/app.css` | Wiring, search input, styles |
| `tests/` | Coverage for every rule and edge case above |
| `README.md`, `docs/how-it-works.md` | Document the new controls |

### Standards

- No new dependencies or permissions.
- Bandcamp text is rendered with `textContent`.
- Keep files under 200 code lines with detailed comments.
- Keyboard focus stays on the matching row after an action redraws the list.

---

## 5. Definition of Done

- [x] **Code Quality:** Strict TypeScript, no `any`, no hardcoded colors.
- [x] **Tests:** Ignore, search, pagination, redownload, cancel, scan merging, and failed-redownload file safety are covered.
- [x] **Data Safety:** A failed or paused redownload leaves every existing file readable.
- [x] **Compatibility:** A library saved by v1 loads with all progress intact.
- [x] **Theming:** Verified in Light and Dark.
- [x] **Accessibility:** New controls have clear names and work by keyboard.
- [x] **Agent Verification:** Run in a real browser against a simulated Bandcamp.
- [ ] **Real Run:** One real album redownloaded, verified, and played.

---

## 6. Development Notes

- **Verification:** 59 automated tests pass. The built UI also ran in a real browser against a simulated 120-release Bandcamp, covering pagination, search, ignore across a reload, the running lock, redownload, cancel, a corrupted redownload, narrow screens, and both themes.
- **Not yet verified:** A redownload against the real Bandcamp site, and a full screen reader pass.
- **Extra fix:** A failed write to a new file used to leave an empty file sitting in Chrome. Failed new files are now cleaned up.
- **Known limit:** If a file passes the write check but fails the read-back check, that replaced file is already on disk. The release retries automatically and gets flagged if it keeps failing.
- **Temporary files:** Canceling a paused redownload can leave a temporary ZIP in `.thisonetime-tmp` until the next completed run.

---

## 7. Implementation Tracker

| Symbol | Meaning |
| :--- | :--- |
| `✓` | Implemented and verified |
| `○` | Specified, not yet started |
| `◐` | Partially implemented |
| `✗` | Intentionally deferred or descoped |

### Foundation

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| C-01 | Data model and pure action rules | `✓` | |
| C-02 | Protect existing files on failure | `✓` | Must land before redownload |
| C-03 | Scan merge fixes | `✓` | |

### Ignore

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| I-01 | Ignore and restore | `✓` | |
| I-02 | Queue, retry, and totals skip ignored | `✓` | |
| I-03 | Ignored filter and row style | `✓` | |

### Search

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| S-01 | Search input and matching | `✓` | |
| S-02 | Match count and empty state | `✓` | |

### Pagination

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| P-01 | Pure page calculation and clamping | `✓` | |
| P-02 | Previous, Next, and range text | `✓` | Replaces the 200-row limit |
| P-03 | Reset on search or filter change | `✓` | |

### Redownload

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| R-01 | Queue and cancel | `✓` | |
| R-02 | Main button and status text | `✓` | |
| R-03 | Disabled state for missing releases | `✓` | |
| R-04 | Real album verification | `○` | Needs a redownload on the real site |

### Deferred

| ID | Feature | Status | Notes |
| :--- | :--- | :--- | :--- |
| X-01 | Multi-select and bulk actions | `✗` | Search plus row actions covers v1 of this feature |
| X-02 | Removing old files after a format change | `✗` | Deleting user files needs its own design |
| X-03 | Accent-insensitive search | `✗` | Basic string match was requested |
