# UsrHelper — Privacy Policy

_Last updated: 2026-12-21_

UsrHelper is designed to keep every byte of your data on your machine.

## What the extension processes

- **Screenshots and screen recordings** you explicitly start. They are processed in your browser and saved only to your local `Downloads/` folder.
- **Recording audio.** The recorder requests microphone access for narration and the input meter. You can turn it off before sharing. Optional tab audio starts off and requires choosing a tab and sharing its sound in Chrome. The recorder rejects window and system audio. With both sources enabled, the browser mixes them locally into one WebM audio track. Speakers can be audible through the microphone. Only source status is added to temporary recording state in Chrome session storage. No audio or device names are stored there.
- **Screenshot sharing.** Redact covers image pixels in the saved PNG and history thumbnail. The preview shows the PNG and report fields locally. For each screenshot you can remove queries and fragments from the page and error source URLs in the exported report, email draft, Markdown and history. The original URL stays in the temporary capture until cleanup. Review titles, descriptions, notes and error messages separately. They may contain sensitive text.
- **Your own annotations.** Text you type on a sticky note is saved into the companion `.json` alongside the image, so the developer reading the report can quote it instead of retyping it from the screenshot.
- **Export review.** Preview lets you exclude reporter details, the page title and address, clicks and console errors when present. Exclusions apply to the new report and its history entry. They do not edit source media, free text, other fields or earlier exports.
- **Report context** (page URL, page title, recent clicks on the page, recent JavaScript errors, operating system and version, CPU architecture, exact browser version, screen resolution) is gathered at capture time and written into a local companion `.json` file so developers can reproduce your report.
- **Messages an application logs itself through `console.error`** are collected when console capture is enabled and **only on domains listed in any of your project profiles**. All lists start empty. The popup also matches the active page hostname against these lists locally to suggest a profile. On every other site the extension does not touch the page's `console` at all and therefore never appears in that site's own error reports. Errors the page never handled (uncaught exceptions, rejected promises) are observed passively on any page you capture.
- **Settings and project profiles** (email recipients, folder names, templates) are stored in Chrome's extension storage, synced only through your own Chrome profile (`chrome.storage.sync`). An exported JSON file includes the open project’s settings, including its recipients, folder, template, domains, recording limits, optional project customer number and annotation defaults. It excludes the general reporter fields and report history. Check the project number before sharing the file.
- **Clips without a report.** For up to 20 recording sessions, local extension storage keeps a random session ID, start time, completed clip numbers, requested file names and Chrome download IDs. The popup checks those IDs against Chrome downloads to locate files. Creating a report from this list saves a new description, original part numbers, available filenames and the session start time to JSON and adds a local history entry. It does not send email or include reporter details. Saving the report or removing a session from the list clears its entry. This list stores no video, audio or folder paths and never deletes your files.
- **Project privacy.** Default exclusions sync in Chrome settings. Shared project files omit them. Drafts retain existing exclusions when reopened. Excluding fields does not remove text from images, notes or audio.
- **Optional project fields.** Enabled field names sync with project settings and are included in profile exports. Answers stay in your local draft or report and appear in Markdown and email when filled.
- **Recording markers.** Optional timestamps and labels are included in the local report, Markdown and email body. Review labels before sharing.
- **Paired reports.** Adding a second image includes it and its caption in the local draft and export. Each image needs its own redactions. The first exported image supplies the history thumbnail.
- **Image import.** The import page accepts a local file or an explicit paste. Images are re-encoded locally, without the source name or embedded metadata. Imported reports omit the current browser environment and page context.
- **Local drafts.** Drafts store the effective customer number and field selection for review. Disabled answers remain in the local draft until deletion, expiry or export. Optional labels appear in the local draft list with the project name and edit time. They stay out of reports. Explicit draft saves retain editable layers, the cropped base including pixels hidden by masks, page context and report text in IndexedDB on this device for 24 hours or seven days. Opening the popup removes expired drafts except those open in editors. Export or delete a draft to remove it earlier. Drafts are excluded from sync and profile exports.
- **Screenshot ZIP.** Optional local packaging combines the rendered PNGs, reviewed JSON and Markdown summary. It excludes editable layers, original captures and project settings. Review all visible text before sharing.
- **Paused frames.** Only when you choose to annotate a frame, the visible image is placed in temporary local editor storage like an imported screenshot. It can contain camera pixels. The optional timestamp uses the current playback position. The original video, its filename and its report are not transferred.
- **Local reader.** Selected JSON or a screenshot ZIP stays in memory in the reader. It adds no history, follows no links and displays only checked PNGs from the selected archive. For a recording, select a local WebM explicitly. Playback stays in the reader, with no automatic playback, directory search or saved association. Copying the summary writes to the system clipboard.
- **Report history** (file names, thumbnails, descriptions, page title and URL, project identifier and a local SHA-256 fingerprint of the To and CC lists) is stored locally (`chrome.storage.local`). Up to 20 entries are searchable locally. Removing an entry leaves downloaded files in place. Chrome download IDs let you check file availability and reveal the files. The fingerprint lets UsrHelper detect recipient changes before opening another draft.
- **Temporary captures** use local IndexedDB while the editor is open. Disabled click paths and JavaScript errors are excluded before storage. Saving, discarding or normally closing the last editor removes the temporary original. Reloading an unsaved editor can recover the original, without edits. Other open copies remain protected. A crash can leave temporary records behind.
- **Optional cleanup** starts off. You can choose 24 hours, 7 days or 30 days from capture. Saving a new interval or opening the popup checks local temporary records and removes expired ones. To protect open work, UsrHelper checks current and pending tab URLs locally for its own editor links. It does not store the list of open tabs. The interval syncs with your other settings. Temporary screenshots, downloads and history stay local. Cleanup never deletes saved files or report history.
- **The live camera picture** (when you switch the camera bubble on) is shown in an extension frame on the page being recorded. The page cannot read it. It goes nowhere except into the recording you save yourself. The extension's only web-accessible resource is `camera.html`, served under a per-session URL: on Chrome 130 and later the page only sees a random id that changes every browser session, not the extension's permanent id (older Chrome versions fall back to the permanent id). The frame turns the camera on only while a recording with the camera bubble runs on that tab; embedded anywhere else, it stays off. When the page you are on cannot show the bubble (browser pages, the recorder panel, or sites such as Facebook that forbid cameras in embedded frames), the extension's own recorder panel reads the camera and draws it into the video at the bubble's place instead; the picture still goes only into the recording you save.
- **Recording state** (whether a recording is running, paused, and its elapsed time) is held only in `chrome.storage.session`, in memory, and cleared when the recording ends or the browser closes.

## What the extension does NOT do

- It does **not** transmit any data to the developer or any third-party server. There is no backend.
- It does **not** track you, run analytics, or use cookies.
- It does **not** read pages in the background; content is captured only when you click a capture or record button.
- Email sending uses your own mail client via a `mailto:` link — the extension never sends email itself.
- On your click, UsrHelper writes either the Markdown report or the saved screenshot PNG to your clipboard. Only the import page accepts an image you paste. There is no background clipboard access.

## Data removal

Uninstalling the extension removes all its stored settings and history. Files saved to your `Downloads/` folder remain yours to keep or delete.

## Chrome Web Store compliance

The use of information received from Google APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements. UsrHelper collects website content (screenshots, page URL/title, recent JavaScript errors — `console.error` only on the project domains the user configured) solely to produce the report the user explicitly requests; this data is never sold, never transferred to third parties, and never used for any purpose unrelated to the extension's single purpose.

## Contact

Questions: [dev@attv.uk](mailto:dev@attv.uk)
