<p align="center">
  <img src="store/images/promo-small-440x280.png" alt="ThisOneTime — Back up the music you bought on Bandcamp. Unzipped and ready to play." width="440" height="280">
</p>

# ThisOneTime

*This one time, at Bandcamp, I backed up my whole library.*

ThisOneTime is a Chrome extension that backs up the music you bought on Bandcamp, in your preferred available format, unzipped and ready to play—without ever seeing your login credentials.

> **Note:** ThisOneTime relies on undocumented Bandcamp endpoints, so a site change may break it.

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="store/images/screenshot-1-backup.png" alt="Your whole Bandcamp library, backed up"><br>
      <strong>Your whole Bandcamp library, backed up.</strong><br>
      One click downloads everything you bought. Pause, close the tab, or restart Chrome, and pick up where you left off.
    </td>
    <td align="center" width="50%">
      <img src="store/images/screenshot-2-formats.png" alt="Your format, every time"><br>
      <strong>Your format, every time.</strong><br>
      Rank FLAC, ALAC, MP3, and more. Each release downloads once, in the best format it offers.
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="store/images/screenshot-3-releases.png" alt="Search, ignore, redownload"><br>
      <strong>Search, ignore, redownload.</strong><br>
      Find any release in seconds. Leave out what you don't want, and grab a fresh copy of what you do.
    </td>
    <td align="center" width="50%">
      <img src="store/images/screenshot-4-done.png" alt="Unzipped, verified, ready to play"><br>
      <strong>Unzipped, verified, ready to play.</strong><br>
      Albums land in <code>Artist/Title</code> folders, checked with CRC-32. No analytics, no servers, nothing collected.
    </td>
  </tr>
</table>

## Features

- **One-click backup** of your purchased library — run it again later to grab new purchases.
- **Format preference list:** rank FLAC, ALAC, WAV, AIFF, MP3, AAC, and Ogg Vorbis, and each release downloads once in the best one available.
- **Auto-unzip:** albums land in `<Artist>/<Title>/`, ready to play or sync to a remote backup (with an option to keep ZIPs or include hidden items).
- **Verified files:** every unzipped file is checked with CRC-32 while writing and again after saving.
- **Library controls:** search your releases, filter by status, browse by page, ignore what you don't want, and redownload specific albums.
- **Resumable:** pause, close the tab, or restart Chrome, and pick up where you left off.
- **Private:** no analytics, no external servers, no access to your password or cookies, and nothing collected.
- **Readable:** a small, open-source, dependency-free codebase with detailed comments throughout.

## Install from source

You need Node.js 20 or newer, pnpm, and Chrome 122 or newer.

```bash
pnpm install
```

```bash
pnpm build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this project's `dist` folder.
3. Log in to Bandcamp in Chrome.
4. Click the ThisOneTime toolbar icon.

## Using it

1. Click **Choose backup folder** and pick a subfolder such as `Music/Bandcamp`.
2. Choose **Allow on every visit** when Chrome asks, so future runs need no extra click.
3. Adjust your format order if you like.
4. Click **Download library** and keep the ThisOneTime tab open.

Run it again later to pick up new purchases. Releases already backed up are skipped, even if you've since moved their files.

ThisOneTime also checks your backup folder for music it has no record of, such as after reinstalling the extension. A release counts as already downloaded when its `<Artist>/<Title>/` folder holds every track Bandcamp lists, or its `<Artist>/<Artist> - <Title>.zip` is there. Anything incomplete or uncertain is downloaded, and partial albums are labeled, such as "Incomplete · 5 of 12 tracks". If a match is wrong, use **Redownload**.

**Somewhere to play it:** [SpinAgain](https://spinagain.org/welcome), from the same developer, plays a local music folder in your browser with no account. Point it at your backup folder.

### Managing releases

- **Search** filters by artist or title.
- **Ignore** leaves a release out of backups without touching its files. **Stop ignoring** undoes it.
- **Redownload** queues a finished release using your current format order. Start it with the main button. If it fails, your existing files stay in place.

Pause a running backup before using row actions.

## Development

```bash
pnpm test
```

Read [How it works](docs/how-it-works.md) for a tour of the code, or the [mission brief](docs/mission.md) for design decisions and test results.

To build a Chrome Web Store upload, run `pnpm package` and follow [Web Store release](docs/web-store.md).

## Responsible use

ThisOneTime is for backing up music you bought, for your own personal use. It uses your normal logged-in browser session, limits its request rate, and never bypasses Bandcamp's security checks.

## Disclaimer

ThisOneTime is an independent project. It is not affiliated with or endorsed by Bandcamp.

## Privacy

ThisOneTime collects no data. See the [privacy policy](PRIVACY.md).

## License

[MIT](LICENSE)
