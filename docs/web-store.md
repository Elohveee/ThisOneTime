# Chrome Web Store Release

[Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## 1. Build the upload

```bash
pnpm package
```

This builds the extension, runs the tests, checks the manifest, and writes `release/thisonetime-<version>.zip`. If you're cutting a new release, bump `version` in **both** `manifest.json` and `package.json` first—the script will stop if they don't match.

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

ThisOneTime works with your browser's existing Bandcamp session without ever seeing your login credentials. Click the toolbar icon, pick a backup folder, and hit Download library. Albums land in Artist/Title folders, and every file is checked with CRC-32 as it's written and again after saving.

Features
• Format preference list: rank your formats, and each release downloads once in the best one available.
• Auto-unzip into Artist/Title folders.
• Verified files with CRC-32 checks.
• Finds what you already have: complete albums in your backup folder are skipped, and partial ones are labeled.
• Search, filters, ignore, and redownload for each release.
• Resumable: pause, close the tab, or restart Chrome and pick up where you left off. Run it again later to grab new purchases.
• Private: no analytics, no servers, and no access to your password or cookies.
• Open source and dependency-free: https://github.com/Elohveee/ThisOneTime

Want somewhere to play your backup? SpinAgain (https://spinagain.org/welcome), from the same developer, plays a local music folder in your browser with no account.

For backing up music you own, for personal use. ThisOneTime relies on undocumented Bandcamp endpoints, so a site change may break it.

ThisOneTime is an independent project, not affiliated with or endorsed by Bandcamp.
```

**Graphics:** all in `store/images/`. After any UI changes, run `pnpm store:images` to regenerate them—it renders the real extension screen with blank bars for release names (`store/shot.js`) in headless Chrome.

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

**Data usage:** Leave all data-collected boxes unchecked. ThisOneTime only reads your purchase data locally to run the backup, and never sends it anywhere other than Bandcamp. Check all three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:**

```text
https://github.com/Elohveee/ThisOneTime/blob/main/PRIVACY.md
```

## 5. Distribution tab

- **Visibility:** Public (or Unlisted for a soft launch).
- **Regions:** All regions.
- **Pricing:** Free.

## Before you submit

- Push to `main` first, since the listing links to the privacy policy there.
- The store has no release notes field. Mention notable new features in the description instead.
- Make sure your developer account has the one-time registration fee paid and a verified contact email.
- Review usually takes a few days. Host permissions for a third-party site can add a bit of extra time.
