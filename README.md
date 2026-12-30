# KK Songbook

[Open the songbook](https://krystofkomanec.github.io/zpevnik-kk/) · [Download for offline use](https://github.com/krystofkomanec/zpevnik-kk/releases/latest/download/zpevnik-kk.html)

Search titles, artists and lyrics offline. The gear beside search opens sorting and library tools. Press Down in search to reach results, use arrows to navigate, and press Escape to return. In a song, tab to the first line and use Up and Down to select a line, then Enter to open feedback. You can type Czech without accents. Matches in titles and artists come first, followed by lyric snippets. **Random song** picks from the filtered list. Tap the die next to the song title or at the bottom of Play mode to switch songs. If your search has fewer than two results, the die picks from the current language and My songs filters.

In **Play mode**, tap the left or right third of the score to turn pages, use auto-scroll or follow the visual metronome. Each song remembers your text size, transposition and capo on this device.

A **?** beside a line marks a possible chord, spacing or import issue. Tap it to compare the passage, confirm **Plays correctly as written** or save a correction. New confirmations without comments follow an unchanged line and its context across updates. Personal notes and older confirmations stay with their original revision. Long-press other lines to report them. Under **Backups and reports** you can hide the prompts or export your decisions as JSON. Private notes and confirmations stay on this device.

Repeated passages with identical lyrics and chords can be expanded by tapping the count. **Chorus (2×)** means play it twice in a row. **Chorus (2)** marks its second appearance later in the song. Different endings and passages with notes or review prompts stay visible.

## Local weather

Turn on **Local weather** under **Sky by time of day** in library settings. Pick a town or use the device location once. [Open-Meteo](https://open-meteo.com/) receives the town search and the weather request uses coordinates rounded to 0.1°. The saved place stays fixed. Switch weather off to erase it.

The header shows temperature and sky conditions. Readings are reused for one hour. If they expire offline, the normal sky remains. Weather refresh and animation pause while playing or when the page is hidden.

## Offline use and updates

- **iPhone or iPad:** [Open the songbook in Safari](https://krystofkomanec.github.io/zpevnik-kk/) and choose **Share → Add to Home Screen**. Enable **Open as Web App** if offered. Launch the new icon once while connected and wait for **Offline ready**. Tap **Refresh** to restore the saved copy while online. Library tools can share the web link. Downloaded HTML also includes a basic reader for file previews that disable scripts.
- **Android app:** [Download Zpěvník KK for Android](https://github.com/krystofkomanec/zpevnik-kk/releases/latest/download/zpevnik-kk.apk) for fullscreen offline use. See [installation and startup instructions](android/README.md).
- **Android or computer:** Download the offline file and open it in your browser. The songs are included.
- The public reader checks the version once when opened online. Searches stay on the device. It never polls for updates. For new songs, choose **Library tools → Check for updates**. To update a downloaded copy of the app itself, download the offline file again.

## Add your own songs

1. Choose **Add song** and paste lyrics or use **Import file** for a single TXT, CRD or ChordPro file (.cho, .chopro, .chordpro). Text input supports UTF-8 and older Windows-1250 files. Keep spaces when pasting chords above words. Inline chord notation such as `[Am]Hello` also works.
2. Check title, artist and the Czech or international input convention. Tap a chord in Preview to change it, remove it or move it a character at a time. Use **+ Chord** at the cursor to insert one. Back keeps the draft in this tab.
3. Choose **Save & play**. Tap the outer thirds of the score to turn pages. In Playback, the optional three-second countdown leaves time to pick up the guitar. Scroll speed is saved per song.
4. **My songs** filters the library. **Edit a copy** preserves a built-in arrangement. Personal songs have **Edit** and **Song settings → Move to Trash**. Restore them from Library tools.

Personal songs stay in this browser profile or Android installation, separate from shared catalog updates. Back them up with **Library tools → Back up my songs** before clearing browser data or uninstalling. Restore the JSON file with **Restore my songs**. Existing IDs including those in Trash are skipped. The song backup excludes Trash, song settings and reports. Export settings and reports separately. No account or upload is needed.

## Contribute to the shared catalog or report a correction

Upload one PDF per song to the [song inbox](https://github.com/krystofkomanec/zpevnik-kk/upload/main/inbox), named `Artist - Title.pdf`. Contributors with write access can upload directly. Other GitHub users can add a PDF to their fork and open a pull request. After it is merged and converted, the song appears in the next library update.

Long-press or right-click a line to save a private note. You can export your notes as JSON. When [device approval](reporting/README.md) is enabled, approved friends can also preview and submit a separate public GitHub report. **Suggest a song** in library settings sends only the title and artist for review. Approval of a device never publishes a song automatically.

### Check a catalog change

For chord timing, missing accompaniment, repeat variants and spacing, start with the [reviewer's guide in Czech](REVIEW-AKORDU.md). It documents past attempts, reproducible blind spots and how to record uncertain passages for players.

The [library 25 audit](AUDIT-25.md) records the six PDF corrections, the comparison of 596 endings and the phrasing decisions for 83 songs.

Run `python -m unittest discover -s tools`, then `python tools/build.py`. Run `python tools/check_release.py` against the latest ancestor release tag, or supply `--base <revision>` to choose another Git baseline. After installing Playwright and Chromium, run `node tools/check_layout.cjs` to check every score. Both CI workflows run these checks. The [arrangement report](ARRANGEMENT-CHECKS.md) also lists advisory findings.

- If a score has manual questions, check each numbered row in `tools/review-hints.json` after editing it. Move relevant questions, retire resolved ones and use the SHA-256 of the UTF-8 score returned by `build.read_arrangement` for the updated hash. Keep the ID directive outside the hash.
- Use `missing` for a deliberately unresolved passage, `section` for an ambiguous repeat cue and `placement` or `harmony` for redistributed changes that need checking while playing.
- For an intentional simplification, inspect the source diff and put the reported `transition:` key with a short explanation under the filename in `tools/verified-lines.json`. This applies only to that exact pair of scores. Other checks still run.

## Library

<!-- statistics:start -->
**602 songs**

```mermaid
pie showData
    title Lyrics languages
    "Czech" : 451
    "English" : 139
    "Slovak" : 9
    "Italian" : 1
    "No lyrics" : 1
    "Polish" : 1
```
<!-- statistics:end -->
