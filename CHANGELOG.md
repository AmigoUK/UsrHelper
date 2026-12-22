# Changelog

All notable changes to **UsrHelper** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

_Nothing yet._

## [0.59.0] — 2026-12-22

### Added
- **Reopen linked tickets and prepare retest updates.** Save the confirmed ticket number in full history, then paste its HTTPS link from the same portal. The link stays on this device. Changing the number unlinks it. For a saved retest, review and copy the comparison and open the original ticket to paste your update. Nothing is submitted automatically.

## [0.58.0] — 2026-12-22

### Added
- **Prepare a Freshdesk support email.** Optionally save one Freshdesk support mailbox with the project portal. In the reader edit the subject, review the recipient and check files before opening your email app. Add files manually. Nothing is attached or sent automatically. Copy the full text if the draft is too long or no mail app opens. Record a ticket number only after confirmation.

## [0.57.0] — 2026-12-22

### Added
- **Map reviewed values to Jira Service Management Cloud forms.** Save a Jira request form URL and the matching field names in each project. In Prepare ticket copy the summary, reviewed description and build separately. Project answers are part of the description. Select each answer manually for its mapped field. Complete missing or mandatory values in the portal. No Jira email or API submission is attempted.

## [0.56.0] — 2026-12-22

### Added
- **Prepare a ticket from a reviewed report.** In project settings select a help desk and save its HTTPS form address on this device. Open a saved JSON or ZIP in the reader, exclude sensitive fields, choose Prepare ticket and select the project. Review the text and host. Copying writes to your clipboard. Opening the portal visits that address without sending the report. Paste and submit manually.

## [0.55.0] — 2026-12-22

### Added
- **Add optional project questions to reports.** Set up to three optional questions in project settings and save. Labels follow Chrome settings sync and stay out of shared profile files. Answers stay separate while you edit free text or guided sections. Only nonblank answers matching the current project, position and wording enter the description. Earlier answers remain visible in the local draft for manual reuse or removal.

## [0.54.0] — 2026-12-22

### Added
- **Compare a retest with its original report.** Open Retest on the follow-up report. Choose an original from the same project, check both dates, builds and filenames, then save an outcome. Unlink to reverse the roles. Copy comparison includes the displayed details and outcome. Removing either report clears the link.

## [0.53.0] — 2026-12-22

### Added
- **Keep ticket references in local history.** In full history enter a ticket reference such as QA-217, then save it. Search by reference and filter by project. Clear and save to unlink. References stay on this device and disappear with their history entry. They never change emails or attachments.

## [0.52.0] — 2026-12-22

### Added
- **Find saved reports by affected build.** The popup lists the five latest reports. Full history holds up to twenty. Search by affected build on new reports. Only the reviewed value is kept locally. Text, project, type and date filters work together. Check the result count or choose Clear filters to start again.

## [0.51.0] — 2026-12-22

### Added
- **Choose which details to copy or print.** In the reader, exclude the reporter, page, device and browser, notes or console errors. Inspect the summary before copying or printing. Original files, captions and image pixels remain unchanged. Opening another report resets the selection.

## [0.50.2] — 2026-12-22

### Fixed
- **Keep local playback details out of printouts.** Choose Print preview in the reader before printing. Direct printing outside preview shows instructions only, protecting the local clip filename, player controls and clipboard fallback.

## [0.50.1] — 2026-12-22

### Fixed
- **Exclude covered sticky notes from shared reports.** Solid redaction over any part of a sticky note omits its text from new exports. Undoing the mask restores it. Drafts keep the text. Mosaic, descriptions and older files still need separate review.

## [0.50.0] — 2026-12-21

### Added
- **Print a reviewed report or save it as PDF.** Open an original screenshot ZIP in the reader and choose Print preview. Check the text and each image, then choose Print or save as PDF. Tall images span several pages. JSON alone lists filenames. Recordings remain separate. Check Chrome headers and footers before sharing.

## [0.49.0] — 2026-12-21

### Added
- **Finish a report for completed recording clips.** In Clips without a report choose Create report. Select a project and check the original part numbers and recipients. Describe what happened and confirm any missing parts. Save creates a JSON report for available clips only. Lost video and previous answers cannot be restored.

## [0.48.0] — 2026-12-21

### Added
- **Annotate a paused video frame.** Pause a local WebM, optionally include the clip time and choose Annotate paused frame. Select a project. The editor starts without reporter details in the export. Redact visible personal information, including the camera image. The video stays separate.

## [0.47.0] — 2026-12-21

### Added
- **Play clips without recording markers.** Open a recording JSON and select any part, including recordings without markers. Check the expected name, choose the local WebM and press Play. Switching clips closes the previous file.

## [0.46.0] — 2026-12-21

### Added
- **Check attachment sizes before sharing.** In project settings enter an optional per-file or total limit in decimal MB. Review final filenames, byte counts and warnings before email or copy. Cancel keeps saved files. Limits stay out of shared profile files and do not guarantee delivery.

## [0.45.2] — 2026-12-21

### Fixed
- **Warn when full-page capture stops early.** Pages taller than 16,000 CSS pixels show the captured and original height. The warning stays in drafts, Preview and the report. Confirm before saving or scroll to the missing section and capture that region separately.

## [0.45.1] — 2026-12-21

### Fixed
- **Check report compatibility before downloading.** Large images show their pixel limits before packaging. Crop or save separate PNGs. If report data exceeds the reader limits, shorten the description or keep the reviewed data as a separate text file.

## [0.45.0] — 2026-12-21

### Added
- **Jump to recording markers in a local WebM.** Open a recording JSON, select a marker and choose its WebM clip. Check the filename before confirming any renamed file. Jump to marker keeps playback paused. If seeking is unavailable, use the displayed offset with the player controls.

## [0.44.0] — 2026-12-21

### Added
- **Fill in a guided bug report.** With the built-in bug report template choose Use separate fields for steps, expected and actual results. Empty sections are optional. Return to free text to edit the combined description. Custom templates stay unchanged.

## [0.43.0] — 2026-12-21

### Added
- **Compare two rendered screenshots.** Preview and the local ZIP reader show a pair side by side with captions. For matching dimensions choose Compare with slider. Drag the divider or use arrow keys. Comparing leaves the exported images unchanged.

## [0.42.0] — 2026-12-21

### Added
- **Choose default privacy exclusions per project.** Select fields to exclude in project settings. Review each report before sharing and adjust the exclusions as needed. Reopened drafts keep earlier exclusions. Shared project files omit these settings.

## [0.41.0] — 2026-12-21

### Added
- **Read a screenshot ZIP offline.** From history choose Open report JSON or ZIP. Select an original UsrHelper screenshot ZIP up to 40 MiB to see the report, ordered PNGs and captions together. For repacked files extract report.json first.

## [0.40.4] — 2026-12-21

### Fixed
- **Keep the ZIP format for additional copies.** After saving a ZIP, choose Save another ZIP to repeat the reviewed package. Separate files switches to PNG and JSON. Copy and email reuse the saved attachment.

## [0.40.3] — 2026-12-21

### Fixed
- **Keep attachment names in long emails.** Long email drafts keep the build, customer number when included and the final attachment names. A ZIP reminder points to report.json inside the archive. If essential details exceed the link limit, copy the message manually.

## [0.40.2] — 2026-12-21

### Fixed
- **Read compatible reports across app updates.** The reader checks the report format separately from the extension version. An unsupported format now has its own warning. Older readers may still need updating.

## [0.40.1] — 2026-12-21

### Fixed
- **Keep local answers when a project changes.** When resuming a changed or older draft, check the customer and fields before selecting the project. Disabled answers stay in that draft and return when the field is enabled again. Exports omit them.

## [0.40.0] — 2026-12-21

### Added
- **Package reviewed screenshots in one ZIP.** In Preview export check the report and exclusions, then choose Prepare ZIP. Check filenames, size and JSON before Save ZIP. Extract the PNG images, report.json and report.md offline. For images over 32 MiB combined, JSON over 2 MiB or recordings use separate files.

## [0.39.0] — 2026-12-21

### Added
- **Open a saved report offline.** Email again uses a history summary. Choose Open report JSON to read the companion file up to 2 MiB, including fields, captions, notes and recording markers. Copy as Markdown keeps the text inside a code block.

## [0.38.0] — 2026-12-21

### Added
- **Assign optional capture shortcuts.** In Settings open Assign shortcuts in Chrome and find UsrHelper. Assign a free combination to capture the visible area or start region selection. Both start unassigned. Esc cancels selection. Check the suggested project in the editor.

## [0.37.0] — 2026-12-21

### Added
- **Zoom and pan while editing.** Choose Fit, 100% or 200% in the editor. Turn Pan on and drag, or hold the middle mouse button. Each image keeps its own view. Zoom leaves the exported pixels unchanged.

## [0.36.0] — 2026-12-21

### Added
- **Find local drafts by project and label.** Add an optional label when saving a draft. The popup shows up to three drafts. All drafts opens the full list with projects, edit times, expiry and open editors. Labels stay on this device.

## [0.35.3] — 2026-12-21

### Fixed
- **Share a saved screenshot without duplicate downloads.** Use Copy report or Email report after saving. Save new copy deliberately creates another set. Editing the report or losing a download requires a new export.

## [0.35.2] — 2026-12-21

### Fixed
- **Protect concurrent draft edits.** If another tab changed your draft, load the latest version, keep editing or save a separate draft. A stale tab cannot replace or remove the newer saved revision.

## [0.35.1] — 2026-12-21

### Fixed
- **Verify recipients before opening email.** Check the current project and addresses when prompted. Cancel to keep the exported files without opening email. Resuming the same project retains enabled answers.

## [0.35.0] — 2026-12-21

### Added
- English and Polish Chrome Web Store release notes in the ZIP and a Settings link to read them locally.
- **Optional report fields per project.** Enable severity, reproducibility or affected build in a project and save settings. Fill in the fields you need in screenshots and recording reports. Blank fields are omitted. Shared profiles include the field choices without the answers.

## [0.34.0] — 2026-12-21

### Fixed
- Rename the extension history page to keep Chrome’s own history page available.

### Added
- **Pair before and after screenshots.** Add a second local image in the editor. Select each image to annotate and redact it separately. Add captions, reverse the order or remove the active image. Review both in Preview export. The pair shares one project and one JSON report.

## [0.33.0] — 2026-12-21

### Added
- **Mark moments in a recording.** Choose Mark moment in the recorder or popup while recording. After Stop, label or remove markers. The report lists elapsed time, clip and offset for each marker. Pauses are excluded.

## [0.32.0] — 2026-12-21

### Added
- **Annotate a local or pasted image.** Select Open or paste an image in the popup. Pick a project, then choose a PNG or JPEG or paste it. Imported reports omit page context, device information and capture time.

## [0.31.0] — 2026-12-21

### Added
- **Save editable screenshot drafts locally.** In Local drafts select 24 hours or seven days and choose Save draft. Resume or delete in the popup. Editable drafts keep original pixels under masks on this device. Opening the popup removes expired drafts except open editors. Export removes the draft.

## [0.30.3] — 2026-12-21

### Fixed
- **Prevent overlapping recording saves.** While a report is being saved, all three save actions are locked. Reusing an unchanged report for sharing uses its existing JSON. Change the description to create a revision.

## [0.30.2] — 2026-12-21

### Fixed
- **Retry incomplete screenshot reports without copying the image again.** If the companion file or history fails, use Retry in the same editor. The extension reuses available files for unchanged content. Editing creates a new export. Earlier downloads stay on disk.

## [0.30.1] — 2026-12-21

### Fixed
- **Warn before losing report edits.** Chrome asks before closing or reloading a changed report. Stay to finish editing. Reverting changes or saving the report clears the warning. This cannot recover a browser crash.

## [0.30.0] — 2026-12-21

### Added
- **Search and manage report history.** Open View all reports in the popup to search up to 20 local entries by text, file name, project, type or local date. Older reports without a matching project are grouped separately. Removing an entry leaves your downloads untouched.

## [0.29.0] — 2026-12-21

### Added
- **Mute narration during recording.** Mute or unmute the microphone from the recorder or the extension popup, even while paused. Shared tab audio continues during microphone mute. A skipped or disconnected microphone cannot be enabled with this control.

## [0.28.0] — 2026-12-21

### Added
- **Edit labels and sticky notes in place.** Use Select and double-click a label or note, or select one and press Enter. Confirm text with Enter and notes with Ctrl/Cmd+Enter. Escape cancels. Undo reverses the entire edit.

## [0.27.0] — 2026-12-21

### Added
- **Delayed visible screenshots.** Choose Now, 3 s or 5 s above the visible screenshot button, then open a menu or tooltip. Reopen the extension to cancel during the delay. Changing tabs or navigating cancels the screenshot.

## [0.26.0] — 2026-12-21

### Added
- **Per-report privacy controls.** Choose Preview export to exclude reporter details, title and page URL, clicks or console errors when available. These choices also apply after closing the preview for this report. Check media, free text and other fields separately.

## [0.25.0] — 2026-12-21

### Added
- **Attachment checklist.** After saving, check the file names and sizes. In history, expand Attachments to reveal each PNG, recording part and JSON file. Show file opens its location. If Chrome loses track of a download, look for the listed name manually.

## [0.24.2] — 2026-12-21

### Fixed
- **Protect settings across tabs.** Clean settings tabs refresh automatically. If another tab changes settings while you edit, review the saved values and choose whether to load them or keep your draft. Saving your draft after review replaces those saved settings. Oversized drafts remain editable.

## [0.24.1] — 2026-12-21

### Fixed
- **Keep screenshots on the original page.** Switching tabs or navigating during capture cancels the screenshot. Return to the intended page and choose a capture mode again. Full-page capture restores the starting scroll position.

## [0.24.0] — 2026-12-21

### Added
- **Record shared tab audio.** Select **Include shared tab audio** before starting, then choose a Chrome tab and share its audio in the picker. Leave **Use microphone** on for narration or turn it off to record the tab alone. Use headphones to avoid echo. Tab audio starts off in each new recorder. Window and system audio are excluded.

## [0.23.0] — 2026-12-21

### Added
- **Space numbered markers evenly.** Select at least three numbered step markers without other shapes. **Even row** places their centers at equal intervals from left to right. **Even column** works from top to bottom. The line passes through the middle of the selected center positions on the other axis. The outer positions along the chosen axis and the marker numbers are preserved. Undo restores the previous arrangement.

## [0.22.0] — 2026-12-21

### Added
- **Select and align multiple annotations.** In **Select**, click an annotation, then use **Ctrl+click** or **⌘+click** to add or remove others. Align their left, center or right positions, or their top, middle or bottom positions within the selection. Drag any selected item to move the group. Delete removes the selection and Esc clears it. Each action takes one undo. Redactions and mosaics stay separate.

## [0.21.0] — 2026-12-21

### Added
- The recorder and popup show microphone status. The recorder explains that tab and system audio are excluded and warns when Chrome reports a muted or disconnected microphone.
- Choose **Continue without microphone** while access is pending to record video only. Granting access later does not add audio to that session.

## [0.20.0] — 2026-12-21

### Added
- **Clips without a report** in the popup lists completed clips from up to 20 recording sessions closed before saving a report. Expand a session to locate a file or see when Chrome can no longer find it. Removing a session keeps the files and report history intact.
- The local index survives browser restarts, hides open recorders and clears each session when its report is saved. It stores no media and cannot restore an unfinished clip.

## [0.19.0] — 2026-12-21

### Added
- Discard screenshot asks for confirmation before closing an unsaved editor. Cancelling keeps the current edits.
- Optional cleanup removes abandoned screenshot originals after 24 hours, 7 days or 30 days from capture. It runs when you save a new interval or open the popup. It starts off for new installations and upgrades.

### Fixed
- Saving, closing or discarding a duplicate editor preserves the original for other open tabs. Reopening a missing capture shows an explanation.

## [0.18.0] — 2026-12-21

### Added
- Try optional alignment guides under Select. Drag annotations to align edges and centers with other annotations or the screenshot. Hold Shift for free movement. Each screenshot starts with snapping off. Redaction and mosaic strokes always move freely.

### Fixed
- Selecting an annotation without moving it no longer creates an undo entry or clears the saved image action. Sticky notes use the same measured bounds for selection and rendering.

## [0.17.0] — 2026-12-21

### Added
- Add Steps, Expected and Actual to a project's description template in English or Polish. Existing text stays above the new sections. Save settings to use the template for new screenshots and recordings.
- Choose free text for a single report before editing. The project template stays intact and travels with profile exports.

## [0.16.0] — 2026-12-21

### Added
- Drag an opaque black rectangle with Redact. It covers all layers of the final PNG and its history thumbnail.
- Preview the screenshot and companion JSON together. Optionally remove queries and fragments from page and error source URLs for this export.
- Copy image writes the saved PNG to the clipboard. Save + Copy continues to copy Markdown. Clipboard refusal leaves both downloaded files intact.

## [0.15.0] — 2026-12-21

### Added
- Text size and step diameter have separate controls. Choose a local sans serif, serif or monospace font and toggle the contrast outline.
- Rectangles, ellipses and arrows support solid, dashed and dotted lines. Solid remains the default.
- Project profiles can store and share annotation defaults. Editor changes apply only to new annotations in the open screenshot.

### Fixed
- Text selection uses the same font metrics as PNG export. Applying or cancelling a crop clears the shading immediately.

## [0.14.1] — 2026-12-21

### Fixed
- Recording reports now wait for all video downloads, including a final clip still being written at Stop. Retry saves only failed clips. Completed files stay in recording order.
- Email again asks you to select a project if the original is missing. It shows To and CC before opening a draft when recipients have changed or cannot be verified.
- Disabled click paths and JavaScript errors stay out of temporary screenshot storage. The editor hides disabled click stamps and removes its temporary original on normal tab closure.

## [0.14.0] — 2026-12-21

### Added
- Project tabs with a starred default and an optional customer number included in project exports and import previews.
- Save buttons at both ends of Settings and a browser warning for unsaved changes.

### Changed
- Choose a profile for one screenshot or recording. The popup suggests the first domain match, then the default. Report history remembers the project for repeat emails.
- Edits and imports wait for Save settings. Language still switches immediately.
- Console error capture covers the domains configured in any profile. All lists start empty.

## [0.13.0] — 2026-12-21

### Added
- **The camera stays in the recording on pages that block it.** Facebook, Instagram and other sites forbid cameras in embedded frames, so the live camera bubble could not open there and the recording had no camera. The bubble now says the site blocks the camera, and the recorder burns the camera into the video at the bubble's place until you are back on a page that can show the bubble. The same applies on pages that can never show the bubble: browser pages and the recorder panel itself.
- **Camera bubble position in Settings:** pick the corner the bubble starts in. Dragging the bubble on a page still works and is remembered.

### Fixed
- The camera bubble did not appear in a tab opened during the recording until you switched away and back: a new tab is blank when it becomes active, and the bubble now follows once it loads a page.

## [0.12.2] — 2026-12-21

### Changed
- The extension's short description (shown as the Chrome Web Store summary) now mentions the camera: "Deployment feedback made easy: annotated screenshots and screencasts with voice and camera, saved locally. No accounts, no cloud."

## [0.12.1] — 2026-12-19

### Fixed
- **Saving could stall or leave a file out of the report.** A small file — a short recording clip, the report's details file or an exported profile — can finish downloading before the extension starts listening for the "finished" event. That save then never registered: the recorder could show "Recording saved (0 clip(s))" and leave the clip out of the report's file list and the email reminder, and Save in the editor or the recorder, or a profile export, could stay stuck while the file was already in Downloads. The extension now also checks the download's current state, so a download that has already finished counts. Seen in about one recording in ten in automated runs.

## [0.12.0] — 2026-12-18

### Changed
- **The camera bubble is now live on the page instead of being burned into the video.** It appears with the 3-2-1 countdown on the page being recorded (the shared tab; the active tab of a shared window; under screen capture, the tab you are looking at) and follows tab switches; the recording shows it exactly where the tester sees it. It can be dragged anywhere before the recording starts and while it runs, remembers its place for the next recording (`cameraBubblePosition` in local storage, saved when a drag ends) and comes back at that place after a page reload. Browser-internal pages and the recorder tab cannot host it, so it is hidden there. When the recording ends — normally, by closing the recorder tab, or by an aborted start — the bubble is removed from every tab and the camera turns off.
- Ticking "Camera bubble" asks for the camera once on the recorder page, so the extension holds the grant and the bubble does not prompt on each site. The recorder no longer opens or composites a camera itself; only the timestamp is still drawn into the frames.
- The tab-capture E2E suite now runs with a fake camera and checks the bubble's position in the recorded video, the drag, the reload and its removal after every way a recording ends.

### Security
- `camera.html` is a web-accessible resource with `use_dynamic_url: true`, so pages see a per-session URL rather than the fixed extension id. No new permission: the camera is opened through `getUserMedia` by that extension frame, the page it sits on cannot read the picture, and nothing leaves the machine except inside the recording the tester saves (see `PRIVACY.md` and `docs/STORE_LISTING.md`).
- The camera frame turns the camera on only in the tab that hosts the bubble of a running recording. A page that embeds `camera.html` itself, or a bubble request that arrives after the recording has stopped, leaves the camera off. If the camera stops during a recording, the bubble says so and is removed, instead of showing a frozen picture.

## [0.11.0] — 2026-12-18

### Added
- **When sharing a tab (or a Chrome window), the 3-2-1 countdown now also appears on that page**, so it is visible where the user is looking; the recorder panel keeps its own countdown. Under screen capture only the recorder panel shows it. The countdown is removed before the first frame is captured, so it never ends up in the video.
- **A blinking red `REC` badge on the toolbar icon** while recording (steady grey while paused), so a running recording is visible from any tab. The blink runs from a Web Worker clock, because a hidden recorder tab throttles its own timers.
- **Pause, Resume and Stop recording from the popup.** While a recording runs, the popup shows the elapsed time with a pulsing dot and the controls instead of the Record screencast button; the recorder tab comes to the front when the recording ends.

### Fixed
- Stopping the share during the countdown no longer leaves the recorder stuck: it returns to the setup screen, and the badge and recording state are cleared.

## [0.10.1] — 2026-12-18

### Security
- Cleared all 21 `npm audit` findings in the build toolchain (2 critical, 9 high, 10 moderate; none reached the shipped extension): `npm audit fix` moved vite to 8.4.4, vitest to 4.1.12 and other transitive packages to patched releases.
- Raised the `adm-zip` (`^0.6.1`) and `shell-quote` (`^1.12.0`) overrides to the patched releases.
- New override `node-html-parser` `^9.0.22`: `@preact/preset-vite`'s prerender plugin still pins 6.x, which pulls in a vulnerable `css-what`. Prerendering is not used here; drop the override once the plugin ships the newer parser.

### Changed
- Playwright 1.61 → 1.66 for the E2E suite (run `npx playwright install chromium` after `npm install`).

## [0.10.0] — 2026-07-24

### Added
- **Copy the finished report to the clipboard as Markdown.** A third hand-off next to Save and Save + Email, for teams who take bug reports in Jira, GitHub/GitLab issues or Teams rather than by email. Until now those testers retyped by hand what the extension had already collected — and the fields that go first when retyping are the browser version and the CPU architecture, the very ones `lib/environment.ts` exists to report accurately.
- The copied report carries the same evidence as the email body, laid out for a tracker: a heading, a table with the reporter, page address, capture time, machine and extension version, then the numbered sticky notes, the last ten console errors in a fenced code block, and the names of the saved files. A pipe inside user text is escaped so a description cannot break the table, and the code fence widens when a console message contains backticks of its own.
- No new permission is involved. `navigator.clipboard.writeText()` needs no grant from an extension page that holds focus, so the permission set stays byte-identical to the published v0.9.1 and the store update carries no new consent screen. The clipboard is written on a click and never read.
- When the clipboard refuses the write — a tab that lost focus, an enterprise policy — the report appears in a text box with everything selected, to be copied by hand. The files are already saved by then, so the report itself is never lost.
- MIT licence (`LICENSE`), and `license: MIT` in `package.json`. The repository was public but carried no licence, which legally means "all rights reserved" — nobody could reuse the code, and the store listing could not honestly call it open source.
- `scripts/make-docs-pdf.mjs`, which rebuilds the printable guides from `docs/index.html`. The existing PDFs had been printed from Chrome by hand, leaving no record of how; the recipe now lives in the repository next to the HTML generator.

### Changed
- User-guide screenshots, the online guide and both PDFs regenerated from the current build, so they show the third button rather than a toolbar that no longer exists.

## [0.9.1] — 2026-07-22

### Fixed
- The text and sticky-note box could swallow the first characters typed into it. Focus was applied one tick after the box appeared, so anything typed in that gap went nowhere — it showed up as an annotation reading "ative total?!" instead of "Negative total?!" in a freshly generated screenshot. Focus is now claimed the moment the box enters the document, and the click that opens it no longer lets the browser move focus to the canvas, which would otherwise blur the box in the same frame.
- Documentation and store screenshots regenerated from the current build, so they show sticky notes, the version badge and the current Settings.

## [0.9.0] — 2026-07-22

### Added
- **Export and import a project profile as a file.** A developer prepares one profile — recipients, CC, subject prefix, Downloads subfolder, description template, project domains, recording limits — and sends the JSON to every tester, instead of each tester configuring Settings by hand and getting one field wrong.
- Importing **shows what the file will add** — the recipients above all — and stores nothing until it is confirmed. A profile file sets where finished reports are sent, so a file from an untrusted source could otherwise quietly redirect screenshots of a customer's application to a stranger.
- The exported file carries **project settings only**. Reporter details (name, customer number, AnyDesk) are per-person and never travel in a shared file, report history never leaves the machine, and the profile id is dropped so an import cannot overwrite an existing profile.
- Every field in an imported file is validated and clamped before it reaches storage: path escapes are stripped from the subfolder, recipients that are not addresses are dropped, domain patterns that would match every site are rejected, recording limits are bounded, over-long text is truncated, and unknown keys are discarded.

### Changed
- The import confirmation button reads "Add and select this profile" rather than repeating the existing "Add profile" label, so no two controls in Settings say the same thing. E2E now also asserts that no two Settings labels collide.

## [0.8.0] — 2026-07-22

### Added
- **Yellow sticky notes** — a new annotation tool for a reviewer's comment, as opposed to the one-word label the Text tool draws. The note sizes itself from the image: `max(12px, 1.1% of width)`, so a 240 px region crop stays readable where a plain proportion would collapse to 2.6 px, and a retina capture gets a note that reads the same after the browser scales it down. The shared "Size" slider does not apply.
- Notes are **numbered on the image**, and their number and text go into the companion `.json` and the email body, so the developer can search and quote a comment instead of retyping it from the screenshot. The number is derived from the note's position in the list, so the image and the report cannot disagree about which note is which.
- Inside a note **Enter breaks the line** and **Ctrl/Cmd+Enter** commits — a note is sentences, not a label — with a hint under the field stating so. Escape discards.
- `docs/BACKLOG.md`, recording accepted ideas and the reasoning behind them; linked from the README.

### Fixed
- The `console.error` wrapper sometimes never installed on a configured project domain. The gate and the MAIN-world script are injected independently, so the gate could dispatch its decision before the other script had registered a listener — and nothing re-sent it. The two now shake hands. This surfaced as an intermittently failing E2E check, which was a real product race rather than test flakiness.

## [0.7.0] — 2026-07-22

### Added
- The installed version is shown next to the app name on every surface — popup, settings, annotation view and recorder — so you can name your build when reporting a problem without opening `chrome://extensions`. The badge is selectable as one unit for easy copying.
- A footer in the annotation view, where a report has just been finished: a link to rate the extension in the Chrome Web Store, and a link to request a missing feature on the project page.

### Fixed
- The E2E check for the project-domain gate was flaky: it slept for a fixed time while waiting on an asynchronous `chrome.storage` write and the content script that reads it. It now polls for the actual conditions. A test that only sometimes passes reports nothing.

## [0.6.0] — 2026-07-21

### Fixed
- Reports described the wrong machine (user report). Chrome deliberately misreports the legacy signals: `navigator.platform` returns `MacIntel` even on Apple Silicon, the UA string freezes macOS at `10_15_7`, and the browser version in it is reduced to `<major>.0.0.0`. A report filed from an M4 Mac therefore read "Intel Mac OS X 10_15_7". The environment block is now built from User-Agent Client Hints, so the same machine reports e.g. `macOS 15.3.0 | arm64 | Google Chrome 150.0.7827.55`.

### Added
- `architecture` and `browser` fields in the companion `.json`, and the raw `userAgent` moved to its own line in the email body so the readable summary comes first.
- Windows is named from its Client Hints platform version (`Windows 11` / `Windows 10`) instead of the compatibility number it reports.

### Changed
- `PRIVACY.md` now lists operating system and version, CPU architecture and exact browser version explicitly, replacing the vaguer "browser/OS version".

## [0.5.1] — 2026-07-21

### Fixed
- **"Track click path for screenshots" was a dead switch.** Nothing read the setting: clicks were written into every companion `.json` and email body even with it turned off. Both context toggles now run through one gate (`lib/reportContext.ts`), covered by unit tests.
- Settings showed two different controls under the same label — v0.5.0 reused the console-error toggle's translation key for the new domain list, so the checkbox read "Capture console errors on these domains". The toggle and the domain list now have their own labels, and E2E asserts they stay distinct.

## [0.5.0] — 2026-07-21

### Added
- **Project domains** in each project profile. `console.error` messages are captured only on the domains listed there (comma-separated, `*.staging.example.com` and `localhost` supported).

### Changed
- **BREAKING** `console.error` is no longer captured on every page. The domain list is empty by default, so after this update the extension collects logged console errors nowhere until a domain is filled in. Uncaught errors and rejected promises are unaffected — they are still captured on any page you capture.
- The reason: wrapping `console.error` makes the extension a frame in the call stack of every `console.error` on every page. Sites with client-side error telemetry (observed on facebook.com) ship that frame to their own servers, which tells them the user has UsrHelper installed. The extension itself still transmits nothing; this stops it from making other pages report its presence. See `docs/superpowers/specs/2026-07-21-console-capture-scope-design.md`.
- `PRIVACY.md` and `docs/STORE_LISTING.md` updated to describe the narrowed data flow. The `<all_urls>` justification is unchanged — click path, recording overlays and region capture still require it.

## [0.4.5] — 2026-07-21

### Security
- All 16 open Dependabot alerts (5 critical, 6 high, 5 moderate) are closed — `npm audit` reports zero. Every one of them sat in the build toolchain; the only runtime dependency is Preact, so no vulnerable code was ever shipped to users or to the Chrome Web Store.
- Toolchain upgraded: WXT 0.19 → 0.20.27, Vitest 2.1 → 4.1, Vite 5.4 → 8.1 (the whole tree now shares one Vite; the audit flagged every Vite ≤ 6.4.2).
- Patched transitive build dependencies pinned via `package.json` `overrides` — tar, tmp, adm-zip, shell-quote, uuid, esbuild. Their parents (`giget`, `web-ext-run`, which serve `wxt init` templates and Firefox runs this project never uses) still ship the vulnerable ranges, so no wxt release fixes them.

### Changed
- **BREAKING (build only)** WXT 0.20 removed the `extensionApi` option; it is gone from `wxt.config.ts` and the global `chrome.*` API is now typed through `@types/chrome`. No change to the extension's behaviour, permissions or manifest — verified by the full suite: 35 unit tests and 39/39 E2E checks against the built extension.

## [0.4.4] — 2026-07-21

### Fixed
- A text annotation was added **twice** for a single text box (user report). Chrome fires `blur` on the textarea while it is being removed from the DOM, so pressing Enter ran the commit once for the key and once for that blur — the text was drawn on top of itself and Undo had to be pressed twice to remove it. The commit is now gated by a synchronously cleared anchor, so whichever trigger fires first commits and the rest are no-ops.
- Every text box after the first one opened **unfocused** and swallowed the typing: the `autofocus` attribute is processed only once per document. The editor now focuses the box explicitly when it opens.
- Escape now really discards the draft and closes the box. It used to leave the box behind, and a leftover box blocks `onPointerDown` — which made every drawing tool go dead until the editor was reopened.

### Added
- `scripts/probe-text-dup.mjs` — focused Playwright repro for the text-box commit path; the same assertions run inside the main E2E suite (`scripts/e2e.mjs`).

## [0.4.3] — 2026-07-20

### Fixed
- Long annotation text no longer runs off the image in one endless line: text wraps to ~40% of the image width and the whole block is kept inside the image even when anchored at an edge (user report).
- The text input box is now a fixed-width (320 px), wrapping field that always stays fully on screen, wherever you click.

### Changed
- The Select tool icon is now a classic mouse-pointer arrow (SVG) — users found the previous abstract glyph confusing (user report).

## [0.4.2] — 2026-07-17

### Added
- Complete user guide in English and Polish with screenshots generated from the real extension: Markdown (`docs/manual/`), an online version with a language toggle (GitHub Pages, `docs/index.html`), and printable PDFs attached to releases.
- Documentation tooling: `scripts/make-docs-shots.mjs` (Playwright screenshot generator) and `scripts/make-docs-html.mjs` (Markdown → HTML build).

## [0.4.1] — 2026-07-17

### Fixed
- Settings did not open from `chrome://extensions` — the embedded options modal silently failed to appear. Options now open in a full browser tab (`options_ui.open_in_tab: true`), which also suits the full-width settings layout. Verified against the v0.4.0 artifact (row click → nothing) vs the fix (row click → settings tab).

## [0.4.0] — 2026-07-17

### Fixed
- **Screencasts froze/failed when the recorder tab was hidden** (the normal case — users switch to the app they are demoing). Chrome throttles `requestAnimationFrame` in hidden tabs, which stalled the canvas compositor. Composition now runs in a Web Worker via WebCodecs (`MediaStreamTrackProcessor` → `OffscreenCanvas` → `MediaStreamTrackGenerator`), immune to tab visibility. Verified: 38 frames (frozen) → 252 frames (~20 fps) for a 12.5 s hidden-tab recording. Falls back to the raw display stream (no bubble/timestamp) on browsers without the API.

### Added
- **Reporter details** in settings: customer no., company, first name, last name, AnyDesk no. — included in every report JSON (`reporter` field) and in the email body ("Reporter: Jan Kowalski | ACME | #C-102 | AnyDesk: …").
- Throttling reproduction script (`scripts/repro-throttle.mjs`) that runs the extension under real-Chrome background-throttling conditions; E2E suite extended to 36 checks (reporter details in saved JSON).
- `CLAUDE.md` project memory (stack, conventions, protected files, gotchas).

## [0.3.1] — 2026-07-17

### Fixed
- Console errors from the page are now actually captured: a MAIN-world content script observes uncaught errors, unhandled rejections, and `console.error` calls and relays them to the extension (isolated worlds never receive the page's error events).
- Full-page capture no longer hides the sticky/fixed header on the first (top) segment — it appears exactly once in the stitched image.

### Added
- Automated E2E suite (`scripts/e2e.mjs`, Playwright): 35 checks driving the real extension in Chromium — settings/i18n, all three capture modes, every editor tool including mosaic pixel verification, undo/redo, saves with JSON content validation, recording with clip splitting, overlays, burned-in timestamp frame analysis, and popup history.

## [0.3.0] — 2026-07-17

### Added
- Screencast recorder: source picker (tab/window/screen), microphone narration with live level meter, 3-2-1 countdown, pause/resume, elapsed-time counter.
- Automatic clip splitting: standalone `.webm` clips every N minutes (profile setting, default 5) with a total cap (default 30 min) and auto-stop notice.
- Optional Loom-style camera bubble and burned-in timestamp via canvas compositing.
- Recording overlays on pages: click ripples (left/right differentiated), pressed-key and click-type captions, live timestamp clock; enabled across tabs for the duration of the recording.
- Report history actions in the popup: show saved file, re-open a pre-filled email.
- Chrome Web Store compliance: PRIVACY.md, permission justifications and listing checklist (docs/STORE_LISTING.md), dropped unused `notifications` permission.

## [0.2.0] — 2026-07-17

### Added
- Screenshot capture in three modes: visible area, full page (scroll & stitch with sticky-element hiding), and selected region (drag overlay, Esc cancels).
- Annotation editor: freehand marker, rectangle, ellipse, arrow, text, numbered step markers, crop with apply/cancel, select/move/delete, undo/redo (Ctrl+Z / Ctrl+Y).
- Anonymization brush: paints a pixel mosaic (block-average) that is irreversibly baked into the exported PNG.
- Click-path stamping: recent page clicks can be added to the screenshot as numbered markers.
- Export pipeline: timestamped PNG + companion JSON (description, URL, environment, console errors, click path) saved to the profile subfolder; optional pre-filled email via mailto with attach reminder.
- Popup with capture actions, project profile switcher, and restricted-page detection.
- Console error and click tracking in the content script.

## [0.1.0] — 2026-07-17

### Added
- Settings page: project profiles (email To/CC, subject prefix, Downloads subfolder, description template, clip limits), feature toggles, and EN/PL language switch.
- Core libraries: timestamped file naming, subfolder sanitization, `chrome.downloads` saving, `mailto:` builder with To/CC and body truncation, environment metadata collection, report history storage.
- Credit footer with version display on the settings page.
- Unit tests (Vitest) for file naming and mailto construction.

## [0.0.1] — 2026-07-17

### Added
- Initial project scaffold: WXT (Manifest V3) + TypeScript + Preact + Vitest.
- i18n module with English (default) and Polish dictionaries.
- Extension icons and base entrypoints (background, content script).

[Unreleased]: https://github.com/AmigoUK/UsrHelper/compare/v0.59.0...HEAD
[0.59.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.58.0...v0.59.0
[0.58.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.57.0...v0.58.0
[0.57.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.56.0...v0.57.0
[0.56.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.55.0...v0.56.0
[0.55.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.54.0...v0.55.0
[0.54.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.53.0...v0.54.0
[0.53.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.52.0...v0.53.0
[0.52.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.51.0...v0.52.0
[0.51.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.50.2...v0.51.0
[0.50.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.50.1...v0.50.2
[0.50.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.50.0...v0.50.1
[0.50.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.49.0...v0.50.0
[0.49.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.48.0...v0.49.0
[0.48.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.47.0...v0.48.0
[0.47.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.46.0...v0.47.0
[0.46.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.45.2...v0.46.0
[0.45.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.45.1...v0.45.2
[0.45.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.45.0...v0.45.1
[0.45.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.44.0...v0.45.0
[0.44.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.43.0...v0.44.0
[0.43.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.42.0...v0.43.0
[0.42.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.41.0...v0.42.0
[0.41.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.40.4...v0.41.0
[0.40.4]: https://github.com/AmigoUK/UsrHelper/compare/v0.40.3...v0.40.4
[0.40.3]: https://github.com/AmigoUK/UsrHelper/compare/v0.40.2...v0.40.3
[0.40.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.40.1...v0.40.2
[0.40.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.40.0...v0.40.1
[0.40.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.39.0...v0.40.0
[0.39.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.38.0...v0.39.0
[0.38.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.37.0...v0.38.0
[0.37.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.36.0...v0.37.0
[0.36.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.35.3...v0.36.0
[0.35.3]: https://github.com/AmigoUK/UsrHelper/compare/v0.35.2...v0.35.3
[0.35.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.35.1...v0.35.2
[0.35.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.35.0...v0.35.1
[0.35.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.34.0...v0.35.0
[0.34.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.33.0...v0.34.0
[0.33.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.32.0...v0.33.0
[0.32.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.31.0...v0.32.0
[0.31.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.30.3...v0.31.0
[0.30.3]: https://github.com/AmigoUK/UsrHelper/compare/v0.30.2...v0.30.3
[0.30.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.30.1...v0.30.2
[0.30.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.30.0...v0.30.1
[0.30.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.29.0...v0.30.0
[0.29.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.28.0...v0.29.0
[0.28.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.27.0...v0.28.0
[0.27.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.26.0...v0.27.0
[0.26.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.25.0...v0.26.0
[0.25.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.24.2...v0.25.0
[0.24.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.24.1...v0.24.2
[0.24.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.24.0...v0.24.1
[0.24.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.23.0...v0.24.0
[0.23.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.22.0...v0.23.0
[0.22.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.21.0...v0.22.0
[0.21.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.20.0...v0.21.0
[0.20.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.19.0...v0.20.0
[0.19.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.18.0...v0.19.0
[0.18.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.17.0...v0.18.0
[0.17.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.14.1...v0.15.0
[0.14.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.14.0...v0.14.1
[0.14.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.12.2...v0.13.0
[0.12.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.12.1...v0.12.2
[0.12.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.10.1...v0.11.0
[0.10.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.10.0...v0.10.1
[0.10.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.5...v0.5.0
[0.4.5]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.4...v0.4.5
[0.4.4]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.3.1...v0.4.0
[0.3.1]: https://github.com/AmigoUK/UsrHelper/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/AmigoUK/UsrHelper/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/AmigoUK/UsrHelper/releases/tag/v0.0.1
