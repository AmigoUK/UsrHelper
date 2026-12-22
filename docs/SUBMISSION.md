# Chrome Web Store update · UsrHelper 0.54.0

## 1. Existing listing

Update the existing [UsrHelper item](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic). Check its live version and pending submissions in the publisher dashboard. The public page served 0.12.2 on 22 December 2026. The highlights below cover releases since that baseline.

## 2. Package

Upload [usrhelper-0.54.0-chrome.zip](https://github.com/AmigoUK/UsrHelper/releases/download/v0.54.0/usrhelper-0.54.0-chrome.zip) from the [GitHub release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.54.0). The same build is available locally in `.output/`. Leave the ZIP intact. It contains the [English and Polish changelog](../public/CHANGELOG.txt), also available from Settings. Do not upload either PDF or the separate text file as the extension package.

The permissions are activeTab, tabs, downloads, storage and scripting, with host access to all URLs. The only web-accessible page is camera.html with a dynamic URL. The reports page is internal to the extension and does not replace Chrome history.

## 3. Store listing

Keep the name UsrHelper, the Developer Tools category and English listing. Check the summary against the manifest. Paste the English text between the fences into Description. The release notes are included at the top. If keeping a custom description, copy only the section above WHAT IT IS FOR.

```text
WHAT'S NEW IN 0.54.0

Open Retest on the follow-up report. Choose an original from the same project, check both dates, builds and filenames, then save an outcome. Unlink to reverse the roles. Copy comparison includes the displayed details and outcome. Removing either report clears the link.

RECENT UPDATES

• In full history enter a ticket reference such as QA-217, then save it. Search by reference and filter by project. Clear and save to unlink. References stay on this device and disappear with their history entry. They never change emails or attachments.

• The popup lists the five latest reports. Full history holds up to twenty. Search by affected build on new reports. Only the reviewed value is kept locally. Text, project, type and date filters work together. Check the result count or choose Clear filters to start again.

• In the reader, exclude the reporter, page, device and browser, notes or console errors. Inspect the summary before copying or printing. Original files, captions and image pixels remain unchanged. Opening another report resets the selection.

• Choose Print preview in the reader before printing. Direct printing outside preview shows instructions only, protecting the local clip filename, player controls and clipboard fallback.

• Solid redaction over any part of a sticky note omits its text from new exports. Undoing the mask restores it. Drafts keep the text. Mosaic, descriptions and older files still need separate review.

• Open an original screenshot ZIP in the reader and choose Print preview. Check the text and each image, then choose Print or save as PDF. Tall images span several pages. JSON alone lists filenames. Recordings remain separate. Check Chrome headers and footers before sharing.

• Finish a report for saved clips after interruption. Review gaps and original part numbers.
• Play recordings without markers or annotate a paused frame as a new screenshot.
• Choose optional project limits for individual attachments and the total size.
• Review incomplete full-page captures and check report compatibility before saving.
• Open a screenshot ZIP offline. Compare two images, read captions and copy a Markdown summary.
• Choose project privacy defaults and use separate fields for steps and results.
• Save local drafts and find them by project. Verify changed recipients before email.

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
https://github.com/AmigoUK/UsrHelper/blob/v0.54.0/CHANGELOG.md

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


The five screenshots were regenerated from v0.54.0 with synthetic project data and simulated camera input. The promotional video is older.

## 4. Privacy and reviewer notes

Review [permission justifications](STORE_LISTING.md), the dashboard data disclosures and the [published privacy policy](https://amigouk.github.io/UsrHelper/privacy.html) before submitting. Confirm the hosted policy contains the draft, import, marker, privacy defaults, ZIP reader, local playback, paused frame, recovery and printing disclosures.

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
