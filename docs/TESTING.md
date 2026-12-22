# Manual E2E test checklist

Build & load: `npm run build` → `chrome://extensions` → Developer mode → **Load unpacked** → `.output/chrome-mv3/`.

## Screenshots

- [ ] **Visible area** on any page → editor opens with the capture.
- [ ] **Full page** on a long page (e.g. a news site) → no duplicated sticky headers, page restored to top afterwards.
- [ ] **Region**: drag a rectangle → only that region opens in the editor; Esc cancels.
- [ ] Restricted page (`chrome://extensions`, Web Store) → capture buttons disabled with a notice.

## Editor

- [ ] Select three or more unevenly spaced markers. Check row and column spacing, unchanged numbers, undo, redo and exported positions. Adding a shape should hide distribution controls.
- [ ] Select shapes of different sizes with Ctrl or Command. Verify six alignment commands, group drag, Delete, Esc, undo and PNG. Try adding a redaction and a mosaic. Neither should move with the group.
- [ ] Every tool draws: marker, rectangle, ellipse, arrow, text (Enter commits, Esc cancels), step markers auto-number 1-2-3.
- [ ] **Anonymization brush**: paint over text → mosaic; check the saved PNG and thumbnail at full size. Pixelation can leave clues. Use only synthetic text in this test.
- [ ] Crop: drag + Apply crops the image; annotations keep their positions relative to content.
- [ ] Undo/redo (buttons and Ctrl+Z / Ctrl+Y) across draws and crop; select tool moves and Del deletes an annotation.
- [ ] "Add click path" stamps orange numbered markers where you clicked before capturing.
- [ ] Save → PNG + JSON land in `Downloads/<subfolder>/` with timestamped names; timestamp stamped in the image corner (if enabled).
- [ ] Save + Email → mail client opens with To/CC from the selected project, subject prefix, body with metadata, attach reminder shown in UI.
- [ ] Save + Copy → confirmation card appears; paste into a GitHub issue or Jira description and the heading, metadata table and code block render (raw `|` characters mean the target does not do Markdown, not a bug in the report).
- [ ] JSON contains description, URL, title, environment, console errors (trigger one via DevTools first), click path.

## Screencast

- [ ] Select a tab with audio enabled. Try both tab alone and tab with microphone, then decline audio sharing and try a window. Verify that missing tab audio prompts a retry and no unwanted recording is saved.
- [ ] Speak into the microphone and check the meter. Check the microphone-only label in the recorder and popup. Test the camera toggle separately.
- [ ] Deny access or choose **Continue without microphone** while waiting. Expect video only. With permission granted, check for one audio track.
- [ ] Disconnect the microphone while recording. Check that the warning appears, the meter disappears and the video continues. Test a device that reports mute events to Chrome. Some hardware switches just silence the signal.
- [ ] With tab audio off, play tab sound through headphones and record narration. Check that only the microphone is captured. With tab audio on, check headphones and speakers for echo on each supported platform.
- [ ] Start → Chrome source picker (tab/window/screen) → 3-2-1 countdown → recording.
- [ ] Click ripples + key captions (e.g. Ctrl+S, Right click) visible on pages while recording; plain typing NOT captioned.
- [ ] Timestamp burned into the recording corner (when enabled).
- [ ] Pause freezes the timer; resume continues; elapsed time excludes the pause.
- [ ] Set clip length 1 min, record >2 min → multiple standalone playable `_part-01.webm`, `_part-02.webm` files.
- [ ] Set max 2 min → auto-stop with the limit notice.
- [ ] Stop & save → clips listed, JSON saved, Save + Email opens the mail client, Save + Copy puts the report in the clipboard.
- [ ] "Stop sharing" from Chrome's bar behaves like Stop.

## Settings & popup

- [ ] Language EN↔PL switches all views instantly; default is EN on a fresh profile.
- [ ] Add, edit and delete tabs. Save a default, check domain selection and override it for one capture. Check the folder and customer number. Verify that closing with unsaved edits triggers a warning.
- [ ] History in popup: entries with thumbnails; "Show file" opens the file manager; "Email again" opens a pre-filled email.
- [ ] Credit footer with version visible on the settings page.

## Regression checks through 0.30

- Switch tabs and return during full-page capture. Verify that capture stops and retry succeeds. Cancel a delayed capture and try a hover menu.
- Edit settings in two tabs and save one. Check both conflict choices and reload the saved settings.
- Create a conflicting download name. Check every PNG, WebM and JSON name. Delete one file and erase a different download record. Verify that neither opens another file.
- Exclude unique reporter, page, click and error values. Check the JSON, email subject and body, Markdown, clipboard fallback and local history. Repeat with a recording.
- Edit a note after cropping, undo, redo and compare Preview with saved output. Verify that Copy image stays unavailable until the next save.
- With a physical microphone, test mute during pause, device loss, headphones and speakers. Check both sides of a clip boundary for continued tab audio.
- Filter 20 reports including a deleted project and a legacy entry. Check recipient review after changing a project. Remove an entry and verify its downloads remain.

## Regression checks through 0.40

- Change To, CC and project while an editor is open. Cancel and confirm separately. Use synthetic addresses and intercept the handoff.
- Edit one draft in two tabs. Verify both versions after saving a separate copy. Check labels, missing projects and expiry on the reports page.
- Save, copy and email without changes. Expect one download set. Remove a download and check the warning.
- Check both images at 100% and 200% with panning. Verify mask boundaries at high device pixel ratios. Assign and clear each capture shortcut in a disposable Chrome profile.
- Read a companion report, then a profile and an oversized file. Confirm no external request, stale data or history entry.
- Prepare ZIP with exclusions and two images. Retry an interrupted download. Extract offline and compare the reviewed files, order and captions. Test a duplicate name, a nearly full disk and a low-memory device.

## Regression checks through 0.45

- Open an existing v0.40 draft, review the customer and verify re-enabled answers. Exercise preview overrides on two projects. Reopen the ZIP and compare files and captions against Preview.
- Switch a guided report back to free text. Confirm no empty labels in saved fields. Intercept a long mail link and check the final filenames.
- Record through a clip split with markers on both sides of a pause. Load the JSON and associate each local clip. Check rejection of a known wrong filename, explicit confirmation of a renamed file, no autoplay and offsets within one second.
- Review the [coverage table](ROADMAP-v0.40-v0.45.md#test-coverage-to-add-alongside-the-releases). Missing summaries or failed suites mean an incomplete release run.

## Regression checks for 0.45.1 through 0.50.0

Use the [synthetic reproduction cases](ROADMAP-v0.45-v0.50.md#reproduction-notes) with disposable profiles and a trusted release ZIP. Record the actual build, browser, devices and results.

- Restore a draft from 0.45.0 and check the build field, then save and reopen the report as a ZIP.
- A 1600 × 15000 screenshot must open. At 1600 × 15500 expect a pixel warning before downloading a ZIP. Save an oversized UTF-8 description as text and retry with a shorter description. Check that only the successful report enters history.
- On an 18000 CSS pixel page, check the warning after saving and restoring a draft, cancel the partial export and confirm no download occurred.
- Set per-file and combined attachment limits of 1 and 2 MB. Simulate two files of 1,000,001 bytes each. Check individual and total warnings, cancel and verify both files remain.
- Open a recording without markers, select the second part and pause twice. Compare both editor previews to the decoded frames. Verify timestamps and absence of original report data.
- Remove the middle download from a three-part session. Cancel recovery once, simulate a failed JSON download and retry. Reopen the single history entry and check original parts 1 and 3.
- Print a pair of masked images with Polish captions and a long description to A4 and Letter. Verify redaction in rendered pages and absence of unreviewed text in extracted PDF text. The round-trip suite checks ten slices for a 15000 pixel image and one summary page on both paper sizes.

## Release verification for 0.45.0

The Linux Chromium run passed 301 unit tests, 114 main browser checks and 53 resilience checks. A separate upgrade from 0.40.0 preserved a saved draft and the new reader opened a ZIP produced after the upgrade. The recording checks used simulated media devices. Physical cameras, microphones and pasting into a live issue tracker still need manual checks.

The hidden recorder test disables focus emulation on Playwright’s own Chromium session and checks document visibility before and after recording in the background. When upgrading Playwright, verify the session access in `scripts/repro-throttle.mjs`. The test decodes the saved WebM and checks both timestamps and changing pixels.

## Regression checks for 0.50.1 through 0.55.0

Use disposable profiles and the [synthetic cases](ROADMAP-v0.50-v0.55.md#release-scope-and-acceptance-tests). The following checks passed with Playwright Chromium and unpacked builds on 22 December 2026.

- Cover a sticky note with solid redaction. Verify the covered pixels and search the JSON, Markdown, PDF and history for the note text. Search for a separate affected build to verify a positive match.
- Select a renamed WebM. Check browser PDF output before and after opening Print preview. Only the preview includes the report, using the supplied filename. Exclude all five categories on a screenshot report, check text and PDF, then reopen to reset.
- Save a ticket reference and reload. Filter by the reference, select an original outside the filtered results and confirm a retest. Copy the comparison and delete the original. The history suite checks that the link disappears.
- Save a draft with two answers and an empty third question. Rename the first prompt and reopen. Check that the earlier answer remains available locally. Fill its replacement and export. Both the current and 0.50.0 readers must open the ZIP without the old answer or empty heading.
- Upgrade separate 0.12.2 and 0.50.0 profiles to 0.55.0 at the same unpacked path. Check the customer number, second default project, recipient, domain, disabled console, click and keystroke settings, then edit and save again.

These checks used synthetic data. Physical printers, store rollout and a user pilot remain unverified.

## Automated

Run on Linux with Node, npm, Playwright Chromium, Xvfb, FFmpeg (including ffprobe) and ImageMagick, Python 3 and libXtst. Install dependencies with `npm ci` and Chromium with `npx playwright install chromium`. The suites use synthetic data and disposable browser profiles. Keep ports 8123 and 8124 free, and run the documentation screenshot generator separately.

```bash
npm run test:release
```

This runs TypeScript, Vitest, npm audit, ZIP creation, fourteen Chromium suites and the resilience checks. Each stage stops on error. Allow at least five minutes for a complete run. On runners with short command timeouts, execute the stages separately. The main Chromium suite alone records for 75 seconds to exercise clip splitting. The [five failing checks in v0.14.0](QA-v0.14.0.md) are covered by the expanded v0.14.1 suite. The annotation suite requires v0.15.0 or newer. The sharing suite requires v0.16.0 or newer. The main suite tests guided reports from v0.17.0. The alignment suite requires v0.18.0 or newer. The resilience suite includes temporary screenshot cleanup from v0.19.0. The audio suite uses a real tab playing an 880 Hz tone and a simulated 440 Hz microphone. It checks the decoded WebM for each source and verifies that missing tab audio offers a retry.

```bash
npm run compile
npm test
npm audit
npm run zip
xvfb-run -a node scripts/e2e.mjs
xvfb-run -a node scripts/e2e-tabcapture.mjs
xvfb-run -a node scripts/e2e-annotations.mjs
xvfb-run -a node scripts/e2e-sharing.mjs
xvfb-run -a node scripts/e2e-guides.mjs
xvfb-run -a node scripts/e2e-audio.mjs
xvfb-run -a node scripts/e2e-roadmap.mjs
xvfb-run -a node scripts/e2e-reports.mjs
xvfb-run -a node scripts/e2e-history.mjs
xvfb-run -a node scripts/e2e-desk.mjs
xvfb-run -a node scripts/e2e-keys.mjs
xvfb-run -a node scripts/repro-throttle.mjs
xvfb-run -a node scripts/e2e-roundtrip.mjs
xvfb-run -a node scripts/e2e-recovery.mjs
npm run test:resilience
```

To exercise a trusted released ZIP instead of rebuilding it, extract it into a fresh directory, then point both browser commands at the directory containing manifest.json.

```bash
build=$(mktemp -d)
unzip -q .output/usrhelper-0.59.0-chrome.zip -d "$build"
USRHELPER_EXT="$build" npm run test:e2e
USRHELPER_EXT="$build" npm run test:resilience
```

The resilience suite intercepts the history email action and injects API failures only in its own browser profile. A nonzero status with a summary means a check failed. A crash or timeout without a summary is an incomplete run. Investigate the last completed step before drawing conclusions.

## Clips without a report

From v0.20.0 the resilience suite covers interrupted recordings with multiple clips. For a manual check, close the recorder during the third clip. Restart Chrome, expand **Clips without a report** and use **Show file** for each completed clip. Check the file manager selects the right file. Delete one file and reopen the list. Clear the download history and confirm the remaining filename stays visible. Remove the session, then verify the surviving file and previous reports remain intact.

## Capture source integrity

Regression target for 0.24.1. Use a disposable Chromium profile, two synthetic tabs in one window and no real user data. The first two cases were run against the 0.24.0 ZIP on 21 December 2026. The rest are planned.

1. At a 1000 × 600 viewport and scale 1, create a red page A and blue page B, each 1800 CSS pixels tall. Start a full-page capture on A. Sample the editor canvas at x = 300, y = 300, 900 and 1500. The control returned three red samples.
2. Repeat from the top. Bring B to the front when A first scrolls below the top. The 0.24.0 result was success with one red and two blue samples. The corrected behavior must cancel the capture, restore A and leave no editor, temporary capture, history entry or download.
3. Repeat with a rapid A → B → A switch, a reload, a same-tab navigation, a closed tab and a moved tab. Confirm a clear retry path. Repeat during visible capture and after region selection.
4. Verify restoration of scroll and sticky elements on the original document, then take another capture. Verify pixels, project, title, URL and diagnostics all belong to that capture.

## Concurrent settings

Regression target for 0.24.2. Use a disposable profile. The first case was run against the 0.24.0 ZIP on 21 December 2026.

1. Open settings in A and B with empty reporter fields. Type a first name in B, then save a company in A. Save B. In 0.24.0 the stored company became blank. Require either a safe merge or explicit review with the draft preserved.
2. Repeat with conflicting recipients, a deleted project and a changed default. A clean tab should refresh. A dirty tab should retain edits and its close warning. A successful local save must not trigger a conflict with itself.
3. Simulate a sync update during Save, a failed write and a template exceeding the single-item quota. Confirm truthful feedback, intact edits and successful retry. Check camera position separately.

## Temporary screenshot cleanup

The resilience suite seeds synthetic local records, exercises duplicate tabs and reload, and restarts Chromium with a disposable persistent profile. Unit tests cover the exact interval boundaries and invalid values.

- [ ] Confirm cleanup starts off on a fresh installation and after upgrading. Select an interval without saving and verify the persisted setting stays unchanged.
- [ ] Cancel Discard with an edited description. Confirm the text and image are intact. Duplicate the editor, discard one copy and reload the other. Confirm the original is still available.
- [ ] Use a disposable browser profile to try session restore after a forced exit. Open the popup after restoring the editor. Verify that cleanup preserves the active original, files and history.

## Alignment pilot

The automated guide suite uses five synthetic screenshots with three markers each. It compares the snapped canvas to an exact manual placement, checks free movement beyond the threshold and under Shift, and compares the exported PNG with the expected image. It also exercises undo, redo and privacy tools.

For a usability test, have each tester align numbered markers on five layouts (a row, a column, a grid, a table with uneven rows and a cropped view). Repeat each with guides off and on. Alternate the starting mode between testers. Include one deliberate near miss in each layout. Record completion time, unintended snaps, corrections and whether the tester used Shift. Compare the paired times and error counts before changing defaults or adding multi-select.

## Guided reports

The main Chromium suite checks EN and PL presets, draft changes, switching projects, profile export and import, plain text, screenshot JSON and Markdown, and the recording description.

For a human comparison use the [sample invoice report](https://attv.uk/projects/usrhelper.html#sample-report) as the scoring reference. Give testers the invoice scenario without showing them the finished report. Use a second similar invoice with different figures and alternate which mode comes first. Keep the project, device and capture method the same.

1. Time each attempt from opening the description to a report ready to share. Exclude one-time settings changes.
2. Give one point each for reproducible steps, an explicit expected result and the observed result. Empty headings earn no points.
3. Record time, score out of three and any unwanted edits for each mode. Compare paired results before drawing conclusions about writing speed.

## Screenshot sharing

The sharing suite compares two different synthetic originals with identical masks and an overlapping mosaic. It checks the full saved PNG, thumbnail, preview, URL handling, JSON, Markdown, clipboard paste and refusal. It uses Chromium paste events in a disposable profile.

- [ ] Paste a synthetic masked PNG in two ticket editors and a chat client. Verify the attachment preview, dimensions and covered area in each. Record app names, versions and results. Use disposable test accounts because pasting may start an upload.
- [ ] Check a tall screenshot at full size. Cancel the preview, move a mask and confirm a fresh preview reflects the change.
- [ ] Confirm that even partially redacted notes are omitted from JSON, email, Markdown and PDF. Undo the mask to restore the text.

## Annotation readability check

Regenerate the sample from the built extension with `xvfb-run -a node scripts/e2e-annotations.mjs --sample`.

- [ ] Use the [sample PNG](manual/images/readability.png) or place ten short, unfamiliar labels on light, dark and busy backgrounds. Include Polish characters, all three font families and a two-digit step. Export the PNG and show it at normal ticket width to a recipient who has not seen the source text. Record the width and number transcribed correctly without zooming. Target at least 9/10.
- [ ] Check solid, dashed and dotted shapes in grayscale. Move a label near an edge, crop and undo. Compare the PNG to the canvas.
- [ ] Save different styles in two projects. Capture with each, change a color in the editor and confirm the next capture still uses its saved project style.

## Release-day checks with real devices

- [ ] Upgrade a copy of a 0.13 profile. Verify default project, general customer number, recording limits and camera position. No manual migration should be needed.
- [ ] Try duplicate and overlapping domain patterns, choose another project once, reopen the popup and verify that the stored default did not change.
- [ ] Test PL and EN at 100%, 125% and 200% zoom. Use only the keyboard to select tabs and save. Check unsaved changes on reload and close.
- [ ] Use test recipients from two organizations. Delete one profile, change CC in another and inspect the draft without sending it.
- [ ] Use a disposable downloads location. Exercise a denied download, cancellation and a full test volume. Verify that JSON, history, video files and the status on screen agree.
- [ ] Record with physical devices and unplug the microphone or camera mid-recording. Check playback, privacy lights and cleanup after Stop and after closing the recorder.
- [ ] On a synthetic page with camera restrictions, check live-to-embedded transitions and playback after navigation. Inspect all clips after a long recording.
- [ ] Record the OS, Chrome channel and version, extension version, language, reproduction steps, expected and actual outcome, and synthetic evidence. Never attach customer data.

## Help desk handoff from 0.56.0

With a disposable Chrome profile, configure one project in turn for [Freshdesk](https://support.freshdesk.com/support/tickets/new), [Zendesk](https://support.zendesk.com/hc/en-us/requests/new) and a [Jira Cloud form](https://codedoers.atlassian.net/servicedesk/customer/portal/1/group/1/create/1). These are public examples, never default destinations. Intercept tab creation and the clipboard before clicking. Block external traffic. Verify no write until Save, the exact host and path, no report content in the URL, omitted page title absent from copied text and a cleared selection after changing destination. This routing check passed with a synthetic report on 0.56.0. It does not exercise login, ticket submission or delivery.

The help desk suite switches between all three providers without reloading Settings. It checks that the Freshdesk recipient must be confirmed again after changing the subject, Jira gets the chosen build value and switching tenants disables a saved ticket link. The 0.58.0 build fixes false save conflicts when Chrome returns destination fields in a different order. Recheck this after editing a Jira mapping or Freshdesk mailbox twice.
