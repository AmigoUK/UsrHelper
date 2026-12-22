# UsrHelper — User Guide

> Extension version: 0.59.0 · [Wersja polska](USER_GUIDE.pl.md)

**UsrHelper** is a Chrome extension that makes reporting issues during software deployments effortless. Take an annotated screenshot or record a screencast with voice narration — the finished report is saved on your disk and handed to email in one click. Everything stays on your machine; the extension sends no data to any server.

---

## Table of contents

1. [Installation](#1-installation)
2. [First-time setup](#2-first-time-setup)
3. [Screenshots](#3-screenshots)
4. [Annotation editor](#4-annotation-editor)
5. [Recording screencasts](#5-recording-screencasts)
6. [History and project profiles](#6-history-and-project-profiles)
7. [What a report contains](#7-what-a-report-contains)
8. [Troubleshooting (FAQ)](#8-troubleshooting-faq)

---

## 1. Installation

**The easy way — [install from the Chrome Web Store](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic).** One click, automatic updates, nothing else to do. Then skip to [First-time setup](#2-first-time-setup).

The rest of this section covers the manual install, which you only need if your organisation blocks the Web Store or you want to run a specific build.

1. Download the latest `usrhelper-X.Y.Z-chrome.zip` from [GitHub Releases](https://github.com/AmigoUK/UsrHelper/releases/latest).
2. Unpack the archive into a permanent folder (e.g. `C:\UsrHelper` or `~/UsrHelper`). **The folder must stay on disk** — Chrome loads the extension from there.
3. Open `chrome://extensions` and enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the unpacked folder (the one containing `manifest.json`).
5. Pin the **U** icon to the toolbar: puzzle-piece icon → pin next to "UsrHelper".

![chrome://extensions page with the extension loaded](images/install-extensions-page.png)

**Updating:** download the new zip, replace the folder contents, and click ⟳ (Reload) next to the extension on `chrome://extensions`.

## 2. First-time setup

Save the confirmed ticket number in full history, then paste its HTTPS link from the same portal. The link stays on this device. Changing the number unlinks it. For a saved retest, review and copy the comparison and open the original ticket to paste your update. Nothing is submitted automatically.

Optionally save one Freshdesk support mailbox with the project portal. In the reader edit the subject, review the recipient and check files before opening your email app. Add files manually. Nothing is attached or sent automatically. Copy the full text if the draft is too long or no mail app opens. Record a ticket number only after confirmation.

Save a Jira request form URL and the matching field names in each project. In Prepare ticket copy the summary, reviewed description and build separately. Project answers are part of the description. Select each answer manually for its mapped field. Complete missing or mandatory values in the portal. No Jira email or API submission is attempted.

In project settings select a help desk and save its HTTPS form address on this device. Open a saved JSON or ZIP in the reader, exclude sensitive fields, choose Prepare ticket and select the project. Review the text and host. Copying writes to your clipboard. Opening the portal visits that address without sending the report. Paste and submit manually.

Set up to three optional questions in project settings and save. Labels follow Chrome settings sync and stay out of shared profile files. Answers stay separate while you edit free text or guided sections. Only nonblank answers matching the current project, position and wording enter the description. Earlier answers remain visible in the local draft for manual reuse or removal.

With the built-in bug report template choose Use separate fields for steps, expected and actual results. Empty sections are optional. Return to free text to edit the combined description. Custom templates stay unchanged.

Select fields to exclude in project settings. Review each report before sharing and adjust the exclusions as needed. Reopened drafts keep earlier exclusions. Shared project files omit these settings.

Clean settings tabs refresh automatically. If another tab changes settings while you edit, review the saved values and choose whether to load them or keep your draft. Saving your draft after review replaces those saved settings. Oversized drafts remain editable.

Open the settings: click the **U** icon → **⚙ Settings** (or `chrome://extensions` → UsrHelper → Details → Extension options).

![Settings page](images/settings.png)

Configure top to bottom:

| Section | What to enter |
|---|---|
| **Language** | English (default) or Polski. |
| **Reporter details** | Customer no., company, first and last name, AnyDesk number — included in every report and email so the developer knows who is reporting and how to connect. |
| **Project profiles** | Recipient addresses (**Email to**) and carbon copy (**CC**), comma-separated; email subject prefix (e.g. `[Project X]`); the **subfolder in Downloads** where files land; an optional description template; and recording limits (clip length / maximum total). |
| **Toggles** | Click/keystroke visualization on recordings, timestamp overlay, camera bubble, click-path tracking, console error capture. |
| **Camera bubble position** | The corner the camera bubble starts in. Dragging the bubble on a page also moves it; the setting then shows "Where you last dragged it". |

![Recording settings — toggles and the camera bubble's corner](images/settings-recording.png)

Click **Save settings** at the top or bottom of the page. Both buttons become available when a value changes. Chrome warns before closing or reloading with unsaved changes. Language switches immediately.

Use **+** to add a project tab. **Set as default** moves the ★ to that project. The project customer number replaces your general number in reports, emails and copied text. Leave it blank to keep the general number. List project domains separated by commas, for example `app.example.com, *.staging.example.com`. With error capture enabled, the extension captures `console.error` on domains listed in any profile. Disabled click paths and errors stay out of temporary captures. Closing the last editor discards the unsaved capture. All lists start empty.

### Temporary screenshots

Click **Discard screenshot** and confirm to close an unsaved editor. Cancel to keep working. Saving or closing the last editor normally removes the temporary original. Reloading an unsaved editor restores the original image and loses edits. A second open tab keeps the original available.

![Screenshot settings and cleanup](images/capture-retention.png)

**Clean up abandoned screenshot originals** is off by default. To remove copies left behind after a crash, choose 24 hours, 7 days or 30 days and click **Save settings**. The interval starts at capture time. Cleanup runs when you save a new interval or open the extension popup. It skips open editors, downloaded files and history.

### Optional bug report template

Open a project tab and click **Add bug report template** under **Description template**. Steps, Expected and Actual appear below any existing text. Edit the wording as needed and click **Save settings**. To undo the insertion, click **Remove bug report template** while the added sections are unchanged. Leaving the field empty keeps free text as the default.

![Project with the bug report template](images/project-template.png)

New screenshots and recordings use the saved wording, even after you change the interface language. The project export includes it. To start one report from scratch, choose **Use free text for this report** before editing. Once you edit the description, you can still change or delete any text manually.

## 3. Screenshots

In Settings open Assign shortcuts in Chrome and find UsrHelper. Assign a free combination to capture the visible area or start region selection. Both start unassigned. Esc cancels selection. Check the suggested project in the editor.

Select Open or paste an image in the popup. Pick a project, then choose a PNG or JPEG or paste it. Imported reports omit page context, device information and capture time.

Choose Now, 3 s or 5 s above the visible screenshot button, then open a menu or tooltip. Reopen the extension to cancel during the delay. Changing tabs or navigating cancels the screenshot.

Switching tabs or navigating during capture cancels the screenshot. Return to the intended page and choose a capture mode again. Full-page capture restores the starting scroll position.

Click the **U** icon in the toolbar:

![Extension popup](images/popup.png)

If you have several projects, check the profile above the capture buttons. The first matching domain wins. If none matches, the popup selects the ★ default. You can change the selection for this screenshot or recording only.

Three capture modes are available:

- **📷 Capture visible area** — instant capture of what you see in the window.
- **📜 Capture full page** — the extension scrolls up to 16,000 CSS pixels from the top and stitches one tall image (sticky headers appear only once).
- **✂ Capture selected region** — the cursor becomes a crosshair; drag a rectangle over the page. `Esc` cancels.

Each capture opens the **annotation editor** in a new tab.

> Note: browser-internal pages (`chrome://…`, Chrome Web Store) cannot be captured — the buttons will be greyed out there.

## 4. Annotation editor

Solid redaction over any part of a sticky note omits its text from new exports. Undoing the mask restores it. Drafts keep the text. Mosaic, descriptions and older files still need separate review.

Pages taller than 16,000 CSS pixels show the captured and original height. The warning stays in drafts, Preview and the report. Confirm before saving or scroll to the missing section and capture that region separately.

Preview and the local ZIP reader show a pair side by side with captions. For matching dimensions choose Compare with slider. Drag the divider or use arrow keys. Comparing leaves the exported images unchanged.

After saving a ZIP, choose Save another ZIP to repeat the reviewed package. Separate files switches to PNG and JSON. Copy and email reuse the saved attachment.

Choose Fit, 100% or 200% in the editor. Turn Pan on and drag, or hold the middle mouse button. Each image keeps its own view. Zoom leaves the exported pixels unchanged.

Use Copy report or Email report after saving. Save new copy deliberately creates another set. Editing the report or losing a download requires a new export.

If another tab changed your draft, load the latest version, keep editing or save a separate draft. A stale tab cannot replace or remove the newer saved revision.

Add a second local image in the editor. Select each image to annotate and redact it separately. Add captions, reverse the order or remove the active image. Review both in Preview export. The pair shares one project and one JSON report.

In Local drafts select 24 hours or seven days and choose Save draft. Resume or delete in the popup. Editable drafts keep original pixels under masks on this device. Opening the popup removes expired drafts except open editors. Export removes the draft unless another editor is open or the saved revision changed.

If the companion file or history fails, use Retry in the same editor. The extension reuses available files for unchanged content. Editing creates a new export. Earlier downloads stay on disk.

Chrome asks before closing or reloading a changed report. Stay to finish editing. Reverting changes or saving the report clears the warning. This cannot recover a browser crash.

Use Select and double-click a label or note, or select one and press Enter. Confirm text with Enter and notes with Ctrl/Cmd+Enter. Escape cancels. Undo reverses the entire edit.

![Annotation editor with sample markup](images/editor.png)

Tools (right-hand panel):

| Tool | What it does |
|---|---|
| **Select** | Click an annotation to select; drag to move; `Delete` removes it. |
| **Marker** | Freehand drawing. |
| **Rectangle / Ellipse** | Frame the relevant element. |
| **Arrow** | Point at the problem. |
| **Text** | Click on the image, type, confirm with `Enter` (`Esc` cancels). |
| **Sticky note** | A yellow note for a comment of a sentence or two. `Enter` breaks the line, `Ctrl+Enter` adds the note (`Esc` cancels). Notes are numbered on the image, and their number and text also go into the `.json` and the email, so the developer can quote them instead of retyping from the screenshot. |
| **Step marker** | Each click drops a numbered circle (1, 2, 3…) — perfect for step-by-step instructions. |
| **Redact** | Drag a black rectangle over sensitive pixels. Leave a small margin. The rectangle covers all layers in the PNG and its history thumbnail. |
| **Anonymize (mosaic)** | Pixelate a region for visual emphasis. Some details may still be recognizable. |
| **Crop** | Drag a rectangle and click "Apply crop". |

### Aligning annotations

In **Select**, click an annotation, then use **Ctrl+click** or **⌘+click** to add or remove others. Align their left, center or right positions, or their top, middle or bottom positions within the selection. Drag any selected item to move the group. Delete removes the selection and Esc clears it. Each action takes one undo. Redactions and mosaics stay separate.

Select at least three numbered step markers without other shapes. **Even row** places their centers at equal intervals from left to right. **Even column** works from top to bottom. The line passes through the middle of the selected center positions on the other axis. The outer positions along the chosen axis and the marker numbers are preserved. Undo restores the previous arrangement.

![Three selected step markers and the alignment controls](images/group-alignment.png)

Choose **Select** and enable **Snap to alignment guides**. Drag a marker, label or shape close to another annotation or the image boundary. Pink lines show matching edges and centers. Hold **Shift** to move freely and release the mouse before releasing Shift to keep that position.

![Two step markers aligned while dragging](images/alignment-guides.png)

Guides start off on each new screenshot and never appear in the PNG. Redaction rectangles and mosaic strokes always move freely.

### Styling and sharing

Choose **Text** or **Step marker** to set the text size or circle diameter in image pixels. Both tools share a local font and an optional contrast outline. Rectangles, ellipses and arrows offer solid, dashed and dotted lines. Changes apply to the next annotation on this screenshot.

To reuse a style, open the project tab in Settings, enable **Use custom annotation defaults for this project** and click **Save settings** after choosing the defaults. Profile exports include these choices.

Use **Undo / Redo** (`Ctrl+Z` / `Ctrl+Y`) to restore previous annotations. **Add click path** stamps orange numbered markers at your clicks before capture.

Use **Preview export** to inspect the PNG and JSON. Click the image to see it at full size. Choose **Back to editing** to make changes. A black rectangle covers only the image. A covered sticky note still appears in the report. Review the title, notes, description and errors.

To leave out the parts starting with `?` and `#`, tick **Remove queries and fragments from page and error URLs** before previewing. This applies to the current screenshot report, Markdown, email and history. Text fields and the visible page remain unchanged.

![Preview of the screenshot and report](images/export-preview.png)

Choose a save action in the preview or directly in the editor.

- **💾 Save** — a PNG plus a `.json` metadata file land in `Downloads/<subfolder>/` with a timestamp in the name (e.g. `UsrHelper_2026-07-17_14-32-05.png`);
- **✉ Save + Email** — additionally opens a new message in your mail client with recipients, subject, and description pre-filled. **You attach the file manually** — the extension shows the exact path of the saved file.
- **📋 Save + Copy** copies the report as Markdown. Paste the text first. Then click **Copy image** in the save confirmation to copy the saved PNG. If Chrome refuses, attach the downloaded PNG manually. After editing, save again to copy the new image.

![Save confirmation with the attach reminder](images/editor-saved.png)

## 5. Recording screencasts

In Clips without a report choose Create report. Select a project and check the original part numbers and recipients. Describe what happened and confirm any missing parts. Save creates a JSON report for available clips only. Lost video and previous answers cannot be restored.

Pause a local WebM, optionally include the clip time and choose Annotate paused frame. Select a project. The editor starts without reporter details in the export. Redact visible personal information, including the camera image. The video stays separate.

Open a recording JSON and select any part, including recordings without markers. Check the expected name, choose the local WebM and press Play. Switching clips closes the previous file.

Open a recording JSON, select a marker and choose its WebM clip. Check the filename before confirming any renamed file. Jump to marker keeps playback paused. If seeking is unavailable, use the displayed offset with the player controls.

Choose Mark moment in the recorder or popup while recording. After Stop, label or remove markers. The report lists elapsed time, clip and offset for each marker. Pauses are excluded.

While a report is being saved, all three save actions are locked. Reusing an unchanged report for sharing uses its existing JSON. Change the description to create a revision.

Mute or unmute the microphone from the recorder or the extension popup, even while paused. Shared tab audio continues during microphone mute. A skipped or disconnected microphone cannot be enabled with this control.

Click **🎥 Record screencast** in the popup. The recording panel opens:

![Panel before recording — mic level meter and camera bubble toggle](images/recorder-setup.png)

1. **Check the microphone.** Speak and watch the green bar. Turn off **Use microphone** to exclude narration. If access is pending, choose **Continue without microphone**.

   Select **Include shared tab audio** before starting, then choose a Chrome tab and share its audio in the picker. Leave **Use microphone** on for narration or turn it off to record the tab alone. Use headphones to avoid echo. Tab audio starts off in each new recorder. Window and system audio are excluded.
2. Optionally enable the **camera bubble** (your face in a circle, Loom-style). Chrome asks for camera access once.
3. Click **Start recording**. For tab audio, choose a **Chrome tab** and share its audio. Otherwise select a tab, window or entire screen.
4. A **3-2-1** countdown runs in the recorder panel; when you share a tab (or a Chrome window), it also appears on that page. It is never part of the video. Then the recording starts — switch freely between tabs and applications.

![The countdown on the page being recorded, with the live camera bubble](images/recording-countdown.png)

**The camera bubble** is live on the page itself: it appears with the countdown on the page you record (sharing a tab — that tab; a window — the active tab in it; the entire screen — whichever tab you are looking at) and ends up in the video exactly where you see it. Drag it anywhere, before the recording starts and while it runs; it remembers its place for the next recording and keeps it when the page reloads. When the recording ends, the bubble disappears and the camera turns off.

Some pages cannot show the bubble: browser-internal pages (`chrome://…`, Chrome Web Store), the recorder panel, and sites that forbid cameras in embedded frames, such as Facebook and Instagram (the bubble says "This site blocks the camera here" and then hides). There, the camera is **burned into the video** instead, at the bubble's place, and the recorder panel shows a note. You do not see yourself on those pages, but you are in the recording. Back on an ordinary page, the live bubble returns.

![Panel while recording — elapsed timer and clip number](images/recorder-recording.png)

While recording, pages show: **yellow ripples** on clicks (blue for right-click), **key captions** (e.g. `Ctrl + S` — plain typing is never shown, for privacy), and the camera bubble, if you turned it on. The recorded video also carries a **clock** in the corner (burned into the frames, not drawn on the page):

![A page during recording — camera bubble, click ripple and key caption](images/recording-overlay.png)

While recording, the extension icon in the toolbar shows a blinking red **REC** badge (grey and steady while paused). Click the icon to see the elapsed time and to **Pause / Resume** (stops the clock and the recording) or **Stop recording** right from the popup — no need to go back to the recorder tab; when the recording ends, the recorder tab comes to the front.

![The popup while recording — elapsed time, Pause and Stop recording](images/popup-recording.png)

**⏹ Stop & save** ends the session. The recording splits automatically into **standalone clips** (default: 5 minutes each, 30-minute total cap — configurable per profile). Each clip is a separate `.webm` file (`…_part-01.webm`, `…_part-02.webm`).

![Panel after recording — clip list and description](images/recorder-done.png)

Keep the recorder open until every clip finishes saving. Report actions become available once all clips are on disk. If a write fails, choose **Retry** to save only the missing clips.

After stopping, add a description and click **💾 Save** (writes the `.json` metadata), **✉ Save + Email**, or **📋 Save + Copy** to put the report in the clipboard as Markdown.

If the recorder closes before you save a report, open **Clips without a report** in the popup. Expand a session and choose **Show file** to locate a completed clip. Chrome may take a few seconds to mark a deleted file as unavailable. Clearing the download history also disables **Show file**. **Remove from list** keeps your files. The list covers up to 20 sessions. It cannot restore an unfinished clip or resume recording.

## 6. History and project profiles

Open Retest on the follow-up report. Choose an original from the same project, check both dates, builds and filenames, then save an outcome. Unlink to reverse the roles. Copy comparison includes the displayed details and outcome. Removing either report clears the link.

In full history enter a ticket reference such as QA-217, then save it. Search by reference and filter by project. Clear and save to unlink. References stay on this device and disappear with their history entry. They never change emails or attachments.

The popup lists the five latest reports. Full history holds up to twenty. Search by affected build on new reports. Only the reviewed value is kept locally. Text, project, type and date filters work together. Check the result count or choose Clear filters to start again.

When resuming a changed or older draft, check the customer and fields before selecting the project. Disabled answers stay in that draft and return when the field is enabled again. Exports omit them.

Add an optional label when saving a draft. The popup shows up to three drafts. All drafts opens the full list with projects, edit times, expiry and open editors. Labels stay on this device.

Check the current project and addresses when prompted. Cancel to keep the exported files without opening email. Resuming the same project retains enabled answers.

Enable severity, reproducibility or affected build in a project and save settings. Fill in the fields you need in screenshots and recording reports. Blank fields are omitted. Shared profiles include the field choices without the answers.

Open View all reports in the popup to search up to 20 local entries by text, file name, project, type or local date. Older reports without a matching project are grouped separately. Removing an entry leaves your downloads untouched.

After saving, check the file names and sizes. In history, expand Attachments to reveal each PNG, recording part and JSON file. Show file opens its location. If Chrome loses track of a download, look for the listed name manually.

The popup lists your **recent reports** with thumbnails:

- **Show file** — opens the file manager with the file selected;
- **Email again (summary)** opens an email with the saved summary.

**Email again** uses the report’s project. If the project is missing, choose a project explicitly. For older reports or changes to To or CC, check the recipients and click **Open draft**. You still send the message yourself.

**Sharing profiles.** **Export** saves the open tab to JSON, including unsaved edits and the project customer number. It excludes general reporter details and report history. Choose **Import profile…**, check the recipients, number and domains, then click **Add this profile** and **Save settings**. Import leaves the default unchanged.

## 7. What a report contains

In the reader, exclude the reporter, page, device and browser, notes or console errors. Inspect the summary before copying or printing. Original files, captions and image pixels remain unchanged. Opening another report resets the selection.

Choose Print preview in the reader before printing. Direct printing outside preview shows instructions only, protecting the local clip filename, player controls and clipboard fallback.

Open an original screenshot ZIP in the reader and choose Print preview. Check the text and each image, then choose Print or save as PDF. Tall images span several pages. JSON alone lists filenames. Recordings remain separate. Check Chrome headers and footers before sharing.

In project settings enter an optional per-file or total limit in decimal MB. Review final filenames, byte counts and warnings before email or copy. Cancel keeps saved files. Limits stay out of shared profile files and do not guarantee delivery.

Large images show their pixel limits before packaging. Crop or save separate PNGs. If report data exceeds the reader limits, shorten the description or keep the reviewed data as a separate text file.

From history choose Open report JSON or ZIP. Select an original UsrHelper screenshot ZIP up to 40 MiB to see the report, ordered PNGs and captions together. For repacked files extract report.json first.

Long email drafts keep the build, customer number when included and the final attachment names. A ZIP reminder points to report.json inside the archive. If essential details exceed the link limit, copy the message manually.

The reader checks the report format separately from the extension version. An unsupported format now has its own warning. Older readers may still need updating.

In Preview export check the report and exclusions, then choose Prepare ZIP. Check filenames, size and JSON before Save ZIP. Extract the PNG images, report.json and report.md offline. Use separate files for recordings or when images exceed 32 MiB combined. If JSON exceeds 2 MiB, shorten the report or save a plain text copy.

Email again uses a history summary. Choose Open report JSON to read the companion file up to 2 MiB, including fields, captions, notes and recording markers. Copy as Markdown keeps the text inside a code block.

Choose Preview export to exclude reporter details, title and page URL, clicks or console errors when available. These choices also apply after closing the preview for this report. Check media, free text and other fields separately.

Every report is a set of files in `Downloads/<subfolder>/`:

| File | Contents |
|---|---|
| `UsrHelper_<date>_<time>.png` | The annotated screenshot with a timestamp in the corner. |
| `UsrHelper_<date>_<time>_part-NN.webm` | Recording clips (with the burned-in clock; the camera bubble appears where it was on the page). |
| `UsrHelper_<date>_<time>.json` | Description, reporter details, exact time, page URL and title, environment (browser, OS, CPU architecture, resolution), recent JavaScript errors, sticky notes with their numbers, click path, file list. |

The timestamp lives in three places: the file name, visibly on the image/recording, and in the `.json` — easy to correlate with server logs.

## 8. Troubleshooting (FAQ)

**The capture buttons are greyed out.** You are on a browser-internal page (`chrome://…`) or the Chrome Web Store — these cannot be captured. Switch to a regular page.

**The recording has no audio.** Check the recorder or popup for source status. Check microphone permission and hardware mute. If tab audio was requested but unavailable, click Retry, pick a Chrome tab and share its audio, or clear the tab audio option. Restart to reconnect a lost source.

**The recording stopped by itself.** You hit the maximum length (default 30 min). All clips up to that point are saved. Change the limit in the profile settings.

**Where are my files?** In `Downloads/<subfolder>/` (set the subfolder in the profile; default `UsrHelper`). Fastest route: popup → **Show file**.

**The email opens without the attachment.** That is a `mailto:` limitation — no mail client lets an extension attach files automatically. The extension shows the exact path; drag the file into the message.

**I pasted the copied report and the screenshot is missing.** Only the text is copied. The Markdown names the saved file — attach or drag it into the ticket, and the tracker will upload it.

**The pasted report shows raw `|` characters instead of a table.** The target does not render Markdown (some chat boxes and plain-text fields do not). The report is still complete and readable; a Jira, GitHub or GitLab description field renders it properly.

**Nothing was copied.** Chrome refuses a clipboard write when the tab lost focus. The extension then shows the report in a text box with everything selected — press `Ctrl+C` (`Cmd+C`) to copy it by hand. Your files are already saved either way.

**Can I rely on the mosaic to hide secrets?** Pixelation can leave recognizable clues. Use Redact or crop sensitive information out before sharing. Check the image and report details separately.

---

*UsrHelper · [github.com/AmigoUK/UsrHelper](https://github.com/AmigoUK/UsrHelper) · Project & Development: Tomasz 'Amigo' Lewandowski · [dev@attv.uk](mailto:dev@attv.uk) · [www.attv.uk](https://www.attv.uk)*
