# Chrome Web Store — submission pack (v0.12.2 update)

The extension is **already published**; this is an update to the existing item,
not a new submission. File to upload: `.output/usrhelper-0.12.2-chrome.zip`
(rebuild with `npm run zip` if needed; it is also attached to the
[v0.12.2 GitHub release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.12.2)).
The previous pack in this file was written for v0.10.0; see section 8 for
everything that ships since then.

**The single most important fact for this review: the permission set is
unchanged.** Verified on 2026-12-21 against the built v0.12.2 manifest:

| | v0.10.0 | v0.12.2 |
|---|---|---|
| `permissions` | activeTab, tabs, downloads, storage, scripting | identical |
| `host_permissions` | `<all_urls>` | identical |
| `optional_permissions` | none | none |
| `web_accessible_resources` | none | `camera.html`, `use_dynamic_url: true` |

No new permissions means no re-consent prompt for existing users. The one manifest
addition is the web-accessible `camera.html` — the live camera bubble. It is not a
permission and needs no justification field, but the reviewer note (section 5)
explains it, because a reviewer will see it in the manifest diff.

---

## 1. Account

Already done: developer account paid, 2-Step Verification on, **Non-Trader**
status set, contact email verified. Nothing to change.

## 2. Package tab

**Package → Upload new package** → `usrhelper-0.12.2-chrome.zip`.

The version in `manifest.json` (0.12.2) is higher than any published one, so the
upload is accepted.

## 3. Store listing tab

| Field | Value |
|---|---|
| Title | `UsrHelper` (unchanged) |
| Summary | Not editable in the dashboard: the store takes it from the manifest `description`. The 0.12.2 package carries `Deployment feedback made easy: annotated screenshots and screencasts with voice and camera, saved locally. No accounts, no cloud.` (129 chars — now mentions the camera). |
| Category | `Developer Tools` (unchanged) |
| Language | `English` (unchanged) |

**Detailed description — select the whole published text (Ctrl+A), delete it and paste this block, from `WHAT IT IS FOR` to the `Source code:` line, without the ``` lines.** Compared with
the v0.10.0 text, the recording section now covers the on-page countdown, the
REC badge, the popup controls and the live, draggable camera bubble; "why people
choose it", privacy and permissions each gained a line about the camera. It
states advantages as verifiable facts without naming any other product.
Length: 12465 of the 16000 characters allowed.

```
WHAT IT IS FOR

UsrHelper is for reporting problems in software you are testing. You take a screenshot or record your screen, mark what is wrong, and you get a finished report: the picture, your notes, and the technical details a developer needs to reproduce the problem.

WHY IT EXISTS

Most bug reports arrive as "it does not work". Then come the questions. Which page? Which browser? What did you click before it broke? Each round of questions costs a day, and the person who found the bug has usually forgotten the details by then.

UsrHelper collects those answers while the problem is still on screen — the page address, the exact browser and system, your last clicks, the errors the page printed — and puts them next to your screenshot. Nobody has to ask.

The second reason is where your screenshots go. Screens from software under test often show customer names, invoices, or health data. Tools that upload your captures to their own servers make that somebody else's problem to guard. UsrHelper never uploads anything: the files land in your Downloads folder and stay there.

WHO IT IS FOR

• Testers and end users who report problems during a deployment, and who should not have to learn a bug tracker to do it.
• Support staff who need to show a developer what a customer sees.
• Developers and teams who receive those reports and are tired of asking the same three questions every time.

You do not need an account, a team, or any technical knowledge to use it. If you can take a screenshot, you can file a complete report.

HOW IT WORKS IN PRACTICE

You press a button in the toolbar, choose what to capture, mark it up, and press Save. The files go to your Downloads folder. If you want, Save and Email opens a ready-made message to your developer with everything filled in except the attachment.

Everything happens on your own computer. There is no account to create, no server to upload to, and nothing is sent anywhere.


WHY PEOPLE CHOOSE IT

• No account, no sign-in, no team to join. You install it and use it.

• Nothing is uploaded. Your screenshots stay in your own Downloads folder. This matters when the software you test shows customer names, invoices, or health data on screen.

• It works offline. There is no service that can be slow, down, or shut down later.

• It is free and open source, under the MIT licence. Anyone can read the code, check what it really does with your data, or build it themselves.

• You hide sensitive data before the file exists. The mosaic brush is painted into the exported image itself. The hidden part is gone for good — it is not a layer that someone could switch off later.

• The video shows what you saw. The camera bubble sits on the page itself, so it appears in the recording exactly where you put it, out of the way of what you are showing.

• Recording keeps running when you switch to another tab. Browsers slow down background tabs, which can freeze a recording. UsrHelper does the recording work in a separate worker, so your video keeps its frames while you move around the app you are testing.

• The report describes your real computer. Browsers now hide the true system version, and every Mac with an Apple chip still reports itself as an Intel Mac. UsrHelper reads the accurate values instead, so your developer sees "macOS 15.3.0, arm64, Chrome 150.0.7827.55" and not a placeholder from 2020.

• Your written notes come back as text, not only as pixels. Sticky notes are numbered on the image, and the same numbers and text are saved in the report file. Your developer can copy a sentence instead of retyping it from a picture.

• One person can set it up for everybody. A developer prepares one profile and sends a small file. Testers import it in two clicks and are done — no explaining which address to type where.


TAKING A SCREENSHOT

Three ways to capture, all from the toolbar button:

• Visible area — what you see right now.
• Full page — the extension scrolls the page, takes several shots, and joins them into one tall image. A sticky header appears once at the top instead of repeating on every slice.
• Selected region — drag a rectangle over the part that matters.

The extension tells you when a page cannot be captured, such as browser settings pages, so you are never left guessing why nothing happened.


MARKING WHAT IS WRONG

The editor opens right after the capture. Tools:

• Marker — draw freehand.
• Rectangle and ellipse — frame the element.
• Arrow — point at the problem.
• Text — a short label. Type it and press Enter.
• Sticky note — a yellow note for a sentence or two. Press Enter for a new line and Ctrl+Enter to place it. Notes are numbered on the image. Their size adapts to the picture, so a note stays readable on a small cut-out and on a high-resolution screenshot alike.
• Step marker — each click drops a numbered circle. Good for "do this, then this, then this".
• Anonymize — paint a pixel mosaic over anything private.
• Crop — keep only the part that matters.

You also get eight colours, a thickness slider, and full undo and redo, with Ctrl+Z and Ctrl+Y. Click an annotation with the Select tool to move it, or press Delete to remove it.

One more button adds your click path: the last ten places you clicked before capturing appear on the image as numbered markers. It answers "what did you do before it broke" without you having to remember.

A timestamp can be stamped into the corner of the image, so the picture itself says when it was taken.


RECORDING YOUR SCREEN

• Choose what to record: one tab, a window, or the whole screen.
• Optionally share the sound of a Chrome tab with or without microphone narration.
• Speak while you record. A level meter shows that your microphone is actually working before you start.
• A 3-2-1 countdown gives you a moment to get ready. When you record a tab or a window, the countdown also appears on that page, right where you are looking.
• You always know when you are being recorded. The extension icon shows a blinking red REC badge for as long as the recording runs, whichever tab you are on.
• Pause, resume and stop from the recorder or straight from the toolbar popup, which also shows how long you have been recording.
• Optional camera bubble: your live camera picture in a circle on the page you are recording, so you see yourself while you talk. Drag it anywhere — before the recording starts or while it runs. It remembers its place for next time, comes back after a page reload, follows you when you switch tabs, and disappears with the camera switched off as soon as the recording ends.
• Optional clock burned into the video.
• Your clicks show up as ripples, so viewers see where you pressed.
• Keyboard shortcuts appear as captions, for example "Ctrl + B". Ordinary typing is never shown — if you type a password during a recording, it does not appear on screen.
• Long recordings are split into separate clips automatically. The default is five minutes per clip and thirty minutes in total, and you can change both. Each clip is a complete file you can play on its own, so a long session never becomes one giant attachment.


WHAT A FINISHED REPORT CONTAINS

Files are saved to a folder of your choice inside Downloads, with the date and time in the file name:

• The image, as PNG, with everything you drew on it.
• Recording clips, as WEBM.
• A companion file with the details, as JSON.

The details file holds your description and who is reporting: name, company, customer number and AnyDesk number, as far as you filled them in. It also holds the exact time, the page address and title, your sticky notes with their numbers, your click path, and recent JavaScript errors from the page.

Last comes the environment: operating system and version, processor type, exact browser version, screen size and window size.

That gives the person fixing the bug the answers to "where", "when", "on what" and "what did you press" without a single follow-up question.

The timestamp appears in three places: the file name, visibly on the image or video, and inside the details file. That makes it easy to line the report up with server logs.


SENDING IT

Press Save and the files are written to your Downloads folder. Press Save and Email and your normal mail program opens with a new message: the recipients, the subject and the whole description are already filled in. You attach the files yourself — the extension shows you the exact path, and your file manager can be opened on them with one click. Email programs are not allowed to attach files on their own, so this last step is yours.

If your team takes bug reports in an issue tracker rather than by email, press Save and Copy instead. The whole report is placed in your clipboard as formatted text: a heading, a table with the page address, the exact time and your machine, then your sticky notes, the errors the page printed and the names of the saved files. Paste it into a ticket, an issue or a chat message and it arrives laid out, with nothing retyped. The picture is not copied — the text names the file, so you attach it the same way you would to an email.

Recent reports stay in a list inside the extension, with small previews. From there you can open a file again or send the same report to somebody else later.


SETTINGS AND PROJECT PROFILES

A profile holds everything that changes between projects:

• Who receives the report, and who is copied in.
• A subject prefix, for example "[Project X]".
• The subfolder inside Downloads where files are saved.
• A description template, so testers are asked the right questions.
• The domains of the application you are testing.
• Clip length and maximum recording length.

Switch profiles from the extension popup. Everything you capture afterwards uses the profile you picked.

You can export a profile to a small file and send it to your testers. When they import it, they first see what the file would add — the recipient addresses above all, because that decides where their reports will go — and nothing is saved until they agree. The file carries project settings only: never someone's name, customer number or AnyDesk number, and never anyone's report history.

Your own details are entered once in the settings and are added to every report after that.

The interface is available in English and Polish.


PRIVACY

• The extension has no server of its own. There is no code in it that sends anything anywhere.
• Copying a report writes to your own clipboard, on your click. The extension never reads your clipboard.
• There is no analytics, no tracking, and no advertising.
• Screenshots, recordings and report files are written to your Downloads folder and nowhere else.
• Your settings live in your own Chrome profile.
• Errors that a page prints to its console are collected only for the domains you list in your project profile. That list is empty until you fill it in, so on every other website the extension does not touch the page's console at all.
• Anonymized areas are destroyed in the saved file, not hidden behind something.
• The camera picture is shown only on the page you are recording, inside a frame of the extension that the page itself cannot read. It ends up only in the recording you save yourself. The camera is on only while a recording with the camera bubble is running.

Privacy policy: https://amigouk.github.io/UsrHelper/privacy.html


WHY IT ASKS FOR PERMISSIONS

• Access to the page you are on — to take the picture.
• Tabs — to read the address and title of the page for the report, and to notice pages that cannot be captured.
• Downloads — to save the image, the clips and the details file.
• Storage — to keep your settings, your profiles and the recent-reports list.
• Access to all sites. Three things need it:
  – The click path and the error context are collected in the seconds before you decide to capture. They have to be there already, or there is nothing to save.
  – During a recording, the click ripples and key captions follow you into every tab you open.
  – Region selection and full-page capture must work on whatever site you are testing, and nobody can know that site in advance.

The camera and the microphone are not extension permissions: Chrome asks you before they are used for the first time, as it would for any website.

All of it is processed on your computer.


HELP AND FEEDBACK

Guide with pictures, in English and Polish: https://amigouk.github.io/UsrHelper/
Ideas and problem reports: https://attv.uk/projects/usrhelper.html
Source code: https://github.com/AmigoUK/UsrHelper
```

**Graphics:**

| Asset | File |
|---|---|
| Store icon 128×128 | `public/icon/128.png` (unchanged) |
| Screenshots (upload in this order) | `docs/store-assets/screenshots/01-annotate.png` · `02-record.png` · `03-recording-state.png` · `04-report.png` · `05-profiles.png` |
| Small promo tile 440×280 | `docs/store-assets/promo-tile-440x280.png` (unchanged) |
| Promotional video | `https://youtu.be/UESEtxdViBM` (unchanged; it predates the live camera bubble) |

The five screenshots are 1280×800 PNG, the size the dashboard requires. They
**replace** the owner's hand-made set from 2026-07-22 (`annotations.jpg`,
`click path.jpg`, `features.jpg`, `json.jpg`), which predates the live camera
bubble, the on-page countdown and the popup recording controls. Delete the old
ones in the dashboard first: the store keeps at most five.

Each one is a real screenshot of v0.12.1 under a headline, composed by
`scripts/make-store-shots.mjs` from the user-guide shots that
`scripts/make-docs-shots.mjs` takes of the built extension. The camera bubble
shows an illustrated stand-in (`scripts/assets/fake-camera.svg`) fed to Chrome
as its fake camera, not a real person. To refresh them after a UI change:

```
npm run build && xvfb-run -a node scripts/make-docs-shots.mjs && node scripts/make-store-shots.mjs
```

| # | Headline | Shows |
|---|---|---|
| 1 | Show exactly what is wrong | The annotation editor: frame, arrow, label, numbered steps, a sticky note and the mosaic brush. |
| 2 | Record your screen, your voice and a live camera | A recorded page with the camera bubble dragged to the top-right corner, a click ripple and a key caption. |
| 3 | You always know when it is recording | The 3-2-1 countdown on the recorded page with the camera bubble, next to the popup's recording panel (elapsed time, Pause, Stop recording). |
| 4 | A complete report, saved on your computer | The annotated image next to an excerpt of the real details file that the same run saved (`docs/store-assets/report-sample.json`): description, time, page address, environment, a page error, the sticky note and the file name. The demo app throws that error on purpose. |
| 5 | One setup for the whole team | Settings: reporter details and a project profile with recipients and Export. |

## 4. Privacy tab

**Single purpose** — unchanged:

```
Capturing deployment feedback: the extension's only purpose is letting users create annotated screenshots and narrated screen recordings of the software they are testing, saved locally and handed off by email or by copying the report to the clipboard.
```

**Permission justifications** — unchanged; the text from `docs/STORE_LISTING.md`
already mentions the countdown and recorder tab under `tabs`, and the transient
recording state under `storage`.

**Data usage declarations** — keep **Website content** ticked, and update the
description so it also names the camera picture:

```
Screenshots and recordings the user explicitly starts, the page URL and title, and JavaScript errors. Messages logged through console.error are captured only on domains the user configured in their project profile; that list is empty by default. If the user turns on the camera bubble, their own camera picture is shown on the page being recorded and is part of the recording they save. All processing is local, nothing is transmitted, sold, or shared.
```

Privacy policy URL is unchanged: `https://amigouk.github.io/UsrHelper/privacy.html`
(already updated for the camera bubble in v0.12.0).

## 5. Note for the reviewer (optional field, worth filling in)

```
This update changes how the optional camera bubble works in screen recordings. It requests no new permissions — the permission set is identical to the published version.

The one manifest addition is a web-accessible resource, camera.html, declared with use_dynamic_url: true. It is the camera bubble: an extension page shown in a small iframe on the page being recorded, so the user sees their live camera picture and can drag it out of the way; the screen recording captures it where it sits. The frame's src is built from chrome.runtime.dynamicId, so pages see only a per-session id. The page cannot read the camera picture (cross-origin frame). Before calling getUserMedia, camera.html asks the extension's background whether its tab hosts the bubble of a running recording and stays off otherwise; it releases the camera when the recording ends or moves to another tab. A page that embeds camera.html on its own therefore cannot turn the camera on.

The iframe carries allow="camera *" rather than a bare "camera", because the frame is redirected to the per-session origin and a bare "camera" delegates only to the original src origin. The frame only ever holds the extension's own page.

Other changes: a 3-2-1 countdown on the recorded page, a REC badge on the toolbar icon while recording, and Pause/Stop controls in the popup. All processing remains local; the extension has no backend and transmits nothing.
```

## 6. Distribution tab

**Nothing to change.** The item is **Public**. Leave visibility alone — changing
it triggers a re-review for no benefit.

## 7. Submit

- **Submit for review.** An update still goes through review; with no permission
  change it is usually faster than a first submission. The new web-accessible
  resource may draw a closer look — the reviewer note above answers it.
- The published version stays live for existing users until the update is
  approved, so a slow review costs nothing.
- If rejected, the email carries a colour+element code — fix and resubmit, or
  file one substantiated appeal.

## 8. What ships in this update (since v0.10.0)

- **v0.12.2** — the manifest description, which the store shows as the summary,
  now mentions the camera.
- **v0.12.1** — fixed: a small file (a short recording clip, the report's
  details file or an exported profile) could finish downloading before the
  extension listened for it; the clip was then left out of the report, or Save
  stayed stuck although the file was already in Downloads.

- **v0.12.0** — the camera bubble is live on the page instead of being burned
  into the video: draggable before and during the recording, remembers its
  place, survives a page reload, follows tab switches, and disappears with the
  camera off when the recording ends. The camera turns on only in the tab that
  hosts the bubble of a running recording.
- **v0.11.0** — the 3-2-1 countdown also appears on the shared tab or window; a
  blinking red REC badge on the toolbar icon while recording; Pause, Resume and
  Stop recording from the popup. Fixed: stopping the share during the countdown
  no longer leaves the recorder stuck.
- **v0.10.1** — build-toolchain security updates only (no change to the shipped
  extension's behaviour).
