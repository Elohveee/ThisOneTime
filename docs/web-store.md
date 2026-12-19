# Chrome Web Store Release

Everything needed to submit ThisOneTime in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). Copy the fields below as-is.

## 1. Build the upload

```bash
pnpm package
```

This builds, runs the tests, checks the manifest, and writes `release/thisonetime-<version>.zip`. For a new release, bump `version` in **both** `manifest.json` and `package.json` first; the script refuses a mismatch.

## 2. Package tab

Upload the zip.

## 3. Store listing tab

| Field | Value |
| :--- | :--- |
| **Name** | ThisOneTime (from the manifest) |
| **Summary** | From the manifest description |
| **Category** | Tools |
| **Language** | English |
| **Homepage URL** | https://github.com/Elohveee/ThisOneTime |
| **Support URL** | https://github.com/Elohveee/ThisOneTime/issues |

**Description:**

```text
Back up the music you bought on Bandcamp, in your best available format, unzipped and ready to play.

ThisOneTime uses your normal Bandcamp login. Click the toolbar icon, choose a backup folder, and click Download library. Albums land in Artist/Title folders, and every file is checked with CRC-32 as it's written and again after saving.

Features
• Format preference list: rank your formats, and each release downloads once in the best one available.
• Auto-unzip into Artist/Title folders.
• Verified files with CRC-32 checks.
• Search, pagination, ignore, and redownload for each release.
• Resumable: pause, close the tab, or restart Chrome and pick up where you left off. Run it again later to grab new purchases.
• Private: no analytics, no servers, and no access to your password or cookies.
• Open source and dependency-free: https://github.com/Elohveee/ThisOneTime

For backing up music you own, for personal use. ThisOneTime relies on undocumented Bandcamp endpoints, so a site change may break it.

ThisOneTime is an independent project, not affiliated with or endorsed by Bandcamp.
```

**Graphics:** all in `store/images/`. Regenerate after UI changes with `pnpm store:images`, which draws the real screen with a fictional library (`store/shot.js`) and captures it with headless Chrome.

| Asset | Size | File |
| :--- | :--- | :--- |
| Store icon | 128×128 | `icons/icon-128.png` |
| Screenshots, in this order | 1280×800 | `screenshot-1-backup.png` … `screenshot-4-done.png` |
| Small promo tile | 440×280 | `promo-small-440x280.png` |
| Marquee promo tile | 1400×560 | Optional, not made |

## 4. Privacy tab

**Single purpose:**

```text
ThisOneTime backs up the user's purchased Bandcamp music library to a folder they choose on their computer.
```

**Host permission justification** (`bandcamp.com`, `*.bandcamp.com`, `*.bcbits.com`):

```text
ThisOneTime reads the signed-in user's own Bandcamp collection and download pages on bandcamp.com and its artist subdomains, and downloads the purchased files from Bandcamp's file servers on bcbits.com. It makes no requests to any other site.
```

**Remote code:** No, I am not using remote code.

**Data usage:** Check nothing under data collected. ThisOneTime reads purchase data only to perform the backup, on the user's device, and never transmits it anywhere but back to Bandcamp. Tick all three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:**

```text
https://github.com/Elohveee/ThisOneTime/blob/main/PRIVACY.md
```

## 5. Distribution tab

- **Visibility:** Public (or Unlisted for a soft launch).
- **Regions:** All regions.
- **Pricing:** Free.

## Before you submit

- The developer account needs the one-time registration fee and a verified contact email.
- Review usually takes a few days. Host permissions on a third-party site can add time.
