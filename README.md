# UsrHelper

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/hmmlhdogplekofonkkmhacfolcfgejic?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Chrome extension that makes software-deployment feedback effortless. Testers and end users capture **annotated screenshots** or record **screencasts with voice narration**, and the report is saved locally with a timestamp and/or handed off to email — no backend, no accounts.

## See it in action

[![Watch the UsrHelper demo on YouTube](https://img.youtube.com/vi/UESEtxdViBM/maxresdefault.jpg)](https://youtu.be/UESEtxdViBM)

▶️ **[Watch the demo](https://youtu.be/UESEtxdViBM)** — GitHub cannot embed a player in a README, so the picture above opens the video on YouTube.

## Install

**➡️ [Add to Chrome — Chrome Web Store](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic)**

One click, nothing to configure, no account to create. It works offline; if you want to build it yourself instead, see [Build from source](#build-from-source-development).

## Release notes

[English and Polish store changelog](public/CHANGELOG.txt) · [Full changelog](CHANGELOG.md)

## Features

- Reopen linked tickets and prepare retest updates.
- Prepare a Freshdesk support email.
- Map reviewed values to Jira Service Management Cloud forms.
- Prepare a ticket from a reviewed report.
- Add optional project questions to reports.
- Compare a retest with its original report.
- Keep ticket references in local history.
- Find saved reports by affected build.
- Choose which details to copy or print.
- Keep local playback details out of printouts.
- Exclude covered sticky notes from shared reports.
- Print a reviewed report or save it as PDF.
- Finish a report for completed recording clips.
- Annotate a paused video frame.
- Play clips without recording markers.
- Check attachment sizes before sharing.
- Warn when full-page capture stops early.
- Check report compatibility before downloading.
- Open an original screenshot ZIP locally, compare two images with a slider, or select a WebM for a recording marker.
- Set project privacy defaults and override them in Preview. Use separate fields for steps and results with the built-in template.

- Preview a screenshot report and save one ZIP with rendered PNGs, reviewed JSON and a Markdown summary, or keep separate files.
- Read a local report JSON from history without uploading it. Verify changed recipients before opening a message.
- Assign optional Chrome shortcuts for visible and region captures. Zoom and pan while placing masks.
- Label local drafts by project. Save conflicting edits as separate drafts.

- Save a local screenshot draft for 24 hours or seven days. Editable drafts retain original pixels beneath masks.
- Open or paste a PNG or JPEG. Add a second image, redact each separately and order them with captions.
- Mark moments during recording and add labels afterwards. Reports identify the clip and offset.
- Enable severity, reproducibility and affected build fields for individual projects.


### Screenshots
- **Delayed screenshots** let you open a menu during a 3 or 5 second delay. Reopen the popup to cancel. Changing tabs or navigating cancels capture.
- **Edit a label or note** with Select and a double-click or Enter. Escape cancels and Undo restores the previous text.
- **Three capture modes:** visible area, full page (auto-scroll & stitch), selected region.
- **Annotation editor:** freehand marker, rectangle/ellipse, arrow, text, numbered step markers (1-2-3…), crop, full undo/redo. Set text size and step diameter independently, choose a local font and contrast outline, and distinguish shapes and arrows with solid, dashed or dotted lines.
- **Even row and column** space three or more selected step markers without changing their numbers.
- **Group alignment** under Select. Use Ctrl+click or ⌘+click to select multiple annotations, move them together and align edges or centers.
- **Alignment guides** are an opt-in prototype under Select. Align edges and centers while dragging, or hold Shift to bypass snapping. Redaction and mosaic tools always move freely.
- **Yellow sticky notes** for a reviewer's comment: numbered on the image, sized to stay readable on anything from a small region crop to a retina capture, and repeated as text in the companion `.json` so the developer can quote them.
- **Redact** covers sensitive pixels with a solid black rectangle. The mosaic brush can leave recognizable details.
- **Preview export** shows the final PNG and companion JSON together. Optionally omit queries and fragments from page and error source URLs. Check text fields separately.
- **Copy image** puts the saved PNG on your clipboard. Use **Save + Copy** for the Markdown report.
- **Discard screenshot** closes an unsaved editor after confirmation. Optional cleanup of abandoned local originals starts off. Choose 24 hours, 7 days or 30 days in Settings. Open screenshots, downloads and report history are excluded.
- **Click path:** the last clicks on the page can be stamped onto the screenshot as numbered markers.
- Timestamp in the file name, stamped in the image corner, and stored in a companion `.json`.

### Screencasts
- Source picker on start (tab / window / entire screen) with microphone narration.
- **Optional tab audio.** Select **Include shared tab audio** before starting, then choose a Chrome tab and share its audio in the picker. Leave **Use microphone** on for narration or turn it off to record the tab alone. Use headphones to avoid echo. Tab audio starts off in each new recorder. Window and system audio are excluded.
- Mic level indicator, 3-2-1 countdown (also shown on the recorded tab or window), pause/resume, elapsed-time counter.
- Blinking red **REC** badge on the toolbar icon while recording; pause, resume and stop also from the popup.
- Optional **live camera bubble** on the recorded page: drag it anywhere, before or during the recording, or pick a corner in Settings; it remembers its place and is removed, with the camera off, when the recording ends. On pages that cannot show it (sites such as Facebook that forbid cameras in embedded frames, browser pages, the recorder panel), the camera is burned into the video at the same place instead.
- **Clips without a report** lists completed downloads after the recorder closes unexpectedly. Find each file in Downloads or dismiss the session without deleting files.
- **Automatic clip splitting:** long recordings are split into standalone clips (default 5 min, total cap 30 min — configurable).
- Click ripples and pressed-key captions visible on the recording.

### Reporting
- Files saved to a configurable subfolder of `Downloads/` with a timestamp in the name.
- Companion `.json` with the description, exact time, page URL/title, environment info (browser, OS, resolution), recent console errors, and click path.
- **Email hand-off:** one click opens a pre-filled email (`mailto:`) with To/CC recipients from settings; the extension reminds you which file to attach.
- **Markdown hand-off:** one click copies the same report as Markdown — heading, metadata table, sticky notes, console errors, file names — ready to paste into Jira, GitHub/GitLab issues or Teams instead of retyping it.
- **Attachments** lists each file with its download status. Show file reveals an available download.
- **Report history** shows five recent entries. View all reports searches up to 20 locally by text, project, type and date. Removing an entry keeps the files.
- **Report privacy** lets you exclude reporter details, page title and URL, clicks or errors in Preview export. Review free text and media separately.
- **Microphone mute** in the popup and recorder keeps shared tab audio playing.
- **Settings conflicts** prompt you to review changes when another tab saves a newer copy.
- **Settings** have Save buttons at the top and bottom. Chrome warns before you leave with unsaved changes. Each project has a tab and can override your general customer number.
- **Guided reports** are optional. In a project tab, click **Add bug report template** and save settings. New screenshots and recordings start with Steps, Expected and Actual. Edit the wording or use free text for one report.
- **Project profiles** control recipients, folder, template and recording limits. The popup suggests the first profile matching the page domain or the starred default. Your choice applies to one capture or recording. Export shares the open project, including its project customer number and optional annotation defaults. Review imported settings and click **Save settings** to keep them.
- UI in **English** (default) and **Polish**.

## Documentation

- 📖 **[User Guide (English)](docs/manual/USER_GUIDE.en.md)** · **[Instrukcja użytkownika (polski)](docs/manual/USER_GUIDE.pl.md)** — with screenshots
- 🌐 Online version with a language toggle: **[amigouk.github.io/UsrHelper](https://amigouk.github.io/UsrHelper/)**
- 📄 Printable PDFs: [EN](docs/manual/pdf/UsrHelper_User_Guide_EN.pdf) · [PL](docs/manual/pdf/UsrHelper_Instrukcja_PL.pdf) (also attached to each release)

Screenshots are generated from the real extension (`scripts/make-docs-shots.mjs`); the HTML page is built from the Markdown guides (`scripts/make-docs-html.mjs`).

Hand-made screenshots and video live in [`docs/media/`](docs/media/) — note that everything under `docs/` is published by GitHub Pages, so anything placed there is public.

## Feedback & roadmap

Missing a feature, or hit a bug? The project page has a public roadmap you can vote on, plus a short form for problem reports where you can attach screenshots (paste straight from the clipboard):

**➡️ [attv.uk/projects/usrhelper.html](https://attv.uk/projects/usrhelper.html)**

No account needed, and an email address is optional. If you would rather stay on GitHub, [open an issue](https://github.com/AmigoUK/UsrHelper/issues) instead.

See the [roadmap](docs/ROADMAP.md) for research and release criteria. The [backlog](docs/BACKLOG.md) separates approved work from ideas under review.

## Build from source (development)

```bash
npm install
npm run build
```

Then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `.output/chrome-mv3/`.

For development with hot reload:

```bash
npm run dev
```

## Testing

```bash
npm run test      # unit tests (Vitest)
npm run compile   # type check
npm run test:release  # full Linux release checks, see docs/TESTING.md for prerequisites
```

Manual E2E checklist: see [docs/TESTING.md](docs/TESTING.md).

## Privacy

Everything stays on your machine: captures are saved to your local Downloads folder, settings live in your Chrome profile, and there is no backend, tracking, or analytics. See [PRIVACY.md](PRIVACY.md). Chrome Web Store compliance notes live in [docs/STORE_LISTING.md](docs/STORE_LISTING.md).

## Tech stack

TypeScript · [WXT](https://wxt.dev) (Manifest V3) · Preact · Vitest. The annotation editor is a hand-rolled `<canvas>` object layer — no heavy canvas libraries.

## License & credits

[MIT](LICENSE) © 2026 Tomasz 'Amigo' Lewandowski. Use it, change it, ship it — commercially too — as long as the copyright notice travels with the code.

Project & Development: Tomasz 'Amigo' Lewandowski · [dev@attv.uk](mailto:dev@attv.uk) · [www.attv.uk](https://www.attv.uk)
