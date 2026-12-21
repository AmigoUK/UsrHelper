# Chrome Web Store update · UsrHelper 0.49.0

## 1. Existing listing

Update the existing [UsrHelper item](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic). Check its live version and pending submissions in the publisher dashboard. The public page served 0.10.0 during research. The highlights below cover releases since that baseline.

## 2. Package

Upload [usrhelper-0.49.0-chrome.zip](https://github.com/AmigoUK/UsrHelper/releases/download/v0.49.0/usrhelper-0.49.0-chrome.zip) from the [GitHub release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.49.0). The same build is available locally in `.output/`. Leave the ZIP intact. It contains the [English and Polish changelog](../public/CHANGELOG.txt), also available from Settings. Do not upload either PDF or the separate text file as the extension package.

The permissions are activeTab, tabs, downloads, storage and scripting, with host access to all URLs. The only web-accessible page is camera.html with a dynamic URL. The reports page is internal to the extension and does not replace Chrome history.

## 3. Store listing

Keep the name UsrHelper, the Developer Tools category and English listing. Check the summary against the manifest. Paste the English text between the fences into Description. The release notes are included at the top. If keeping a custom description, copy only the section above WHAT IT IS FOR.

```text
WHAT'S NEW IN 0.49.0

In Clips without a report choose Create report. Select a project and check the original part numbers and recipients. Describe what happened and confirm any missing parts. Save creates a JSON report for available clips only. Lost video and previous answers cannot be restored.

RECENT UPDATES

• Pause a local WebM, optionally include the clip time and choose Annotate paused frame. Select a project. The editor starts without reporter details in the export. Redact visible personal information, including the camera image. The video stays separate.

• Open a recording JSON and select any part, including recordings without markers. Check the expected name, choose the local WebM and press Play. Switching clips closes the previous file.

• In project settings enter an optional per-file or total limit in decimal MB. Review final filenames, byte counts and warnings before email or copy. Cancel keeps saved files. Limits stay out of shared profile files and do not guarantee delivery.

• Pages taller than 16,000 CSS pixels show the captured and original height. The warning stays in drafts, Preview and the report. Confirm before saving or scroll to the missing section and capture that region separately.

• Large images show their pixel limits before packaging. Crop or save separate PNGs. If report data exceeds the reader limits, shorten the description or keep the reviewed data as a separate text file.

• Open a recording report and choose a local WebM clip to jump to a marker. Playback stays paused until you start it. When seeking is unavailable the report still shows the expected filename and time.

• Use separate fields for steps and results with the built-in bug report template.
• Compare two screenshots side by side or with a keyboard-accessible slider.
• Save default privacy exclusions per project and review them for each report.
• Read original UsrHelper screenshot ZIPs locally with their images and captions.
• Keep draft answers across project changes and retain attachment names in long emails.
• Send a screenshot report as one ZIP. Check the images, file names and size before saving. The archive contains one or two final PNGs, the reviewed JSON and a Markdown summary. Separate downloads are still available.
• Read a saved JSON report offline and copy the summary as Markdown.
• Assign optional keyboard shortcuts for visible or selected areas.
• Zoom and pan to place annotations and masks precisely.
• Name local drafts and find them by project. Save conflicting edits separately.
• Copy or email a saved report without downloading it twice. Verify changed recipients.
• Choose optional project fields for severity, reproducibility and affected build.
• Compare two screenshots in one report. Redact each separately and add captions.
• Mark a moment while recording so the recipient knows which clip and time to check.
• Open or paste a PNG or JPEG to annotate a screenshot from another device.
• Save an editable local draft for 24 hours or seven days.
• Get a warning before leaving unsaved edits. Retry partial saves without duplicate downloads.

WHAT IT IS FOR

Report a software problem with an annotated screenshot or a screen recording. UsrHelper saves files on your computer. You can open an email draft or copy a Markdown report for your issue tracker. Attach the files yourself using the attachment list.

SCREENSHOTS

Capture the visible area, a selected region or the full page. Use a three or five second delay to open a menu first. Add arrows, numbered steps, shapes, text and sticky notes. Edit labels and notes with a double-click. Use solid redaction for sensitive pixels and review the final image before sharing.

RECORDINGS

Record a tab, window or screen. Add a microphone or camera if you choose. Share tab sound when recording a browser tab. Mute narration separately, pause or stop from the popup. Long recordings split into individual WebM clips.

PROJECTS AND REPORTS

Set up different recipients, customer numbers, folders, templates and optional fields for each project. UsrHelper suggests a profile by domain. Check the project before you start.

Preview the local JSON report. You can exclude reporter details, page title and URL, click history and console errors when present. Review descriptions, images, captions and audio separately. Imported images do not inherit details of your current tab or computer.

LOCAL STORAGE

No account or automatic upload. Project settings can sync through your Chrome profile. Editable drafts stay on this device and retain the pixels underneath redactions. Share exported images instead of drafts. Search up to 20 local reports. Removing a history entry keeps your downloaded files.

Release history
https://github.com/AmigoUK/UsrHelper/blob/v0.49.0/CHANGELOG.md

Source code
https://github.com/AmigoUK/UsrHelper
```

### Existing graphics

| Asset | File |
|---|---|
| Store icon 128×128 | `public/icon/128.png` (unchanged) |
| Screenshots (upload in this order) | `docs/store-assets/screenshots/01-annotate.png` · `02-record.png` · `03-recording-state.png` · `04-report.png` · `05-profiles.png` |
| Small promo tile 440×280 | `docs/store-assets/promo-tile-440x280.png` (unchanged) |
| Promotional video | `https://youtu.be/UESEtxdViBM` (unchanged; it predates the live camera bubble) |


These assets show an earlier interface. Verify the images against this version before reuse.

## 4. Privacy and reviewer notes

Review [permission justifications](STORE_LISTING.md), the dashboard data disclosures and the [published privacy policy](https://amigouk.github.io/UsrHelper/privacy.html) before submitting. Confirm the hosted policy contains the draft, import, marker, privacy defaults, ZIP reader and local playback disclosures.

Suggested reviewer note

```text
UsrHelper captures deployment feedback. To test, open a normal HTTPS page, capture the visible area and use Preview export. In Settings, enable optional fields in a project and save. In the editor, open Local drafts to save an editable copy. Reopen the popup to resume it. The import page accepts an explicit file selection or paste. The local reports page opens from the popup.

Screen capture uses Chrome's picker. Microphone, shared tab audio and camera are optional. The camera page uses a dynamic extension URL. No additional permissions are requested compared with 0.30.0. There is no remote upload service. Reports and drafts stay local unless the user shares exported data. Project settings use Chrome sync.
```

## 5. Submit

Check the package version, description, privacy disclosures and selected screenshots. Keep distribution settings unchanged unless the owner decides otherwise. The owner submits the update and verifies approval and rollout in the dashboard.

## 6. Changelog

- [Bilingual release notes for users](../public/CHANGELOG.txt)
- [Full release history](../CHANGELOG.md)
- [Previous submission pack](SUBMISSION-v0.12.2.md)
