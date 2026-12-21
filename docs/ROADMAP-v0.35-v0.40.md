# UsrHelper roadmap after v0.35.0

21 December 2026 · **Shipped through [v0.40.0](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.40.0)** · [Tested release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.35.0) · [Previous roadmap](ROADMAP-v0.30-v0.35.md) · [Backlog](BACKLOG.md)

**Release decision.** The owner approved shipping the optional ZIP after automated verification without waiting for the pilot. The original criteria below remain questions for user research. No pilot results are claimed.

**Start with recipient review.** An editor opened before an address change prepared a message for the previous recipient. The history screen already handles this case more carefully. Two other tests exposed conflicting draft writes and duplicate exports. Resolve these before investing in more ways to share reports.

## Release sequence

| Version | Outcome | Why now | Effort |
|---|---|---|---|
| 0.35.1 | Confirm changed recipients before opening an email draft | Reproduced stale address and lost project answer | M |
| 0.35.2 | Keep both edits when two tabs save one draft | Reproduced silent overwrite | M |
| 0.35.3 | Copy or email a saved screenshot without downloading it again | Reproduced twice | M |
| 0.36.0 | Recognize and manage local drafts | Current list shows expiry and size only | S |
| 0.37.0 | Zoom and pan while placing precise annotations and masks | Editor review and an external user request | M |
| 0.38.0 | Capture transient content with optional keyboard shortcuts | Existing timer offers a baseline for comparison | S |
| 0.39.0 | Read and reuse a saved report from its JSON file | History email omitted a project field in a test | M |
| 0.40.0 | Attach one ZIP containing reviewed screenshot evidence | Conditional on attachment errors in the pilot | L |

S means a contained interaction, M spans several components or workflows, L introduces a new export path. Estimates include both languages, tests and guides.

## Evidence and limits

- The [public store listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic?hl=en) returned v0.10.0, 15 users and three ratings during this check. GitHub offers v0.35.0. Confirm the live version in the publisher dashboard before drawing conclusions about adoption.
- The [project page](https://attv.uk/projects/usrhelper.html) and [vote counts](https://attv.uk/vote-api.php) still cover fonts (3), line styles (1) and alignment (1). All three have shipped. The [GitHub issue search](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue) returned no issues. There is no first-party vote ranking the five new features.
- Tests below used the unpacked v0.35.0 Chrome ZIP, isolated Playwright Chromium profiles, temporary downloads and a synthetic HTTPS page. Email creation was intercepted locally before an external client could open. No message was sent. These observations establish specific behavior on one machine. Production frequency is unknown.

## Maintenance releases

### 0.35.1 · Review recipients at handoff

**Reproduction.** Configure a project with old@example.invalid and enable Affected build. Open a screenshot editor, enter a build and change the same project's recipient to new@example.invalid in Settings. Intercept window.open before Save + Email. The generated mailto still targeted the old address. Intercept chrome.tabs.create on the reports page before Email again. That path asked for confirmation and used the new address. In a separate test, resuming a draft and confirming the same project after changing its recipient cleared the build answer and made the form dirty.

**Scope.** Reuse the [history review](../entrypoints/popup/HistoryList.tsx) in the [editor](../entrypoints/editor/EditorApp.tsx) and [recorder](../entrypoints/recorder/RecorderApp.tsx). Re-read the selected profile immediately before handing off. Check its ID and [To/CC fingerprint](../lib/profiles.ts). If anything changed, show the current project, addresses and report identity. Keep exported files if the user cancels. When only recipients changed, retain the same project's enabled answers. For a different project, review customer number and project-specific answers before regenerating.

**Pass when** a To change, CC-only change, deletion, second change during review or failed settings read never silently selects a recipient. Cancel opens no draft. Unchanged profiles keep the short path. Exercise screenshots, recordings, restored drafts and history separately. Only the screenshot and history paths were tested in this research.

### 0.35.2 · Protect a draft opened twice

**Reproduction.** Save a local screenshot draft and open its URL in a second tab. Edit A and save. A new reader showed the edited A text. Save a different description from the older tab B. Reopening showed B, with no warning to either writer. The [capture store](../lib/captureStore.ts) writes by ID without comparing a revision.

**Scope.** Compare a draft revision and write it in the same IndexedDB transaction. Give stale tabs three explicit choices — load the newer revision, keep editing or save as a separate draft. Apply the same check to deletion and export cleanup. Older drafts need a first revision on the next successful write.

**Pass when** simultaneous saves, export in A while B edits, deletion, expiry and storage failure preserve the latest saved data and the unsaved editor. Verify both images, order, masks, fields and exclusions after reopening. No extra retained copy without an explicit choice.

### 0.35.3 · Reuse a completed screenshot export

**Reproduction.** In a fresh editor click Save, wait until the editor unlocks, then click Save + Copy without editing. Two PNGs, two JSON files and two history entries appeared. A restored draft gave the same result. The current [screenshot retry state](../entrypoints/editor/EditorApp.tsx) is cleared after success. The recorder already retains its completed report in memory.

**Scope.** Offer Copy report and Email report for the reviewed export. Keep a deliberate Save new copy action. Reuse the exact metadata and final filenames only while all expected downloads remain available and the report is unchanged. Follow 0.35.1 before email. If the record is missing, explain why a new export is needed.

**Pass when** Save → Copy → Email leaves one history row and one set of attachments. A changed redaction, pair order, caption, field, exclusion or project invalidates reuse. Test erased download IDs, filename collisions and clipboard refusal. No additional history data is needed.

## Feature proposals

### 0.36.0 · Recognizable drafts

The [popup](../entrypoints/popup/Drafts.tsx) lists expiry and image size. Two similar drafts are hard to distinguish. Build on 0.35.2. Show the project, optional user label, last edit and expiry. Move the full list to a separate section of the existing reports page. Keep Resume, Delete and an indication of open editors. Avoid thumbnails of editable originals, automatic page titles and description snippets. Keep labels local and optional.

**Pilot** — prepare five drafts from two clients with similar sizes. Four of five testers should find the requested draft within 15 seconds without opening a different client's screenshot. Verify missing projects, legacy drafts, expired entries and quota errors.

### 0.37.0 · Precision editing

A [Flameshot user](https://github.com/flameshot-org/flameshot/issues/1994) requested magnification in editing mode. UsrHelper currently offers full size in the export preview. Add Fit, 100%, 200% and panning to the editable canvas. Keep each image's view separate and use original pixels for annotation coordinates.

**Pass when** a tester can cover a small identifier on a tall screenshot without obscuring the next field. Verify the exported PNG and thumbnail pixel by pixel with two different secrets. Include a cropped pair, browser zoom, high device pixel ratio, text input, guides, undo and redo. View changes alone must leave the report clean.

### 0.38.0 · Optional shortcuts

A [ShareX shortcut request](https://github.com/ShareX/ShareX/issues/7052) illustrates conflicts with system shortcuts. [Chrome commands](https://developer.chrome.com/docs/extensions/reference/api/commands) support extension actions and allow users to change bindings. Start with unassigned commands for visible capture and region selection. Display actual bindings in Settings and explain how to assign them. Keep the popup and existing delays.

**Pass when** a hover menu can be captured without moving the pointer and no shortcut bypasses tab and document checks. Show the suggested project in the editor before handoff. Handle unassigned keys, restricted pages, active timers, recording and cancellation. Defer if the existing timer performs equally well in the pilot.

### 0.39.0 · Local report reader

In the recipient test, the first message included the affected build. Email again omitted it. The [history model](../lib/types.ts) retains a compact summary. Label that action as a summary and offer an explicit way to reopen the full reviewed report. [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer) demonstrates local inspection of an artifact selected by the user.

Open a companion JSON through a picker. Display fields, notes, captions, markers and expected filenames. Allow Copy as Markdown. Keep it read-only and offline. Treat all values as plain text. Validate schema and size, reject unrelated files and never open embedded URLs or use file-supplied recipients. Do not silently retain imported data or expand history.

**Pass when** a recipient can identify the build, correct image and clip offset without reading raw JSON. Cover older files, missing optional fields, excluded metadata, invalid input and unknown versions. Distinguish report JSON from project profiles. A user must explicitly select any associated media.

### 0.40.0 · One screenshot package, if needed

[Android Studio](https://developer.android.com/studio/debug/bug-report) uses a ZIP for diagnostic evidence. Test whether UsrHelper's current checklist already solves attachment mistakes. Proceed only if at least two of five pilot reporters omit or mismatch a file.

Offer an optional local ZIP instead of loose files for screenshot reports. Include only the final one or two rendered PNGs, reviewed JSON and a readable Markdown summary. List contents and size before saving. Use bounded memory, unique relative filenames and one history entry. Exclude editable layers, draft originals, discarded images, profile files, absolute paths and video in this first version.

**Pass when** a recipient can extract and read the package offline. Compare the image pixels and JSON with Preview, verify exclusions and test collision handling, low memory, failed download and retry. Keep loose files available for trackers that reject archives.

## Validation and release decisions

1. Resolve the three regression cases first. Add them to [the report suite](../scripts/e2e-reports.mjs) with synthetic addresses and intercepted mail creation. Compare actual files and history counts.
2. Propose a fresh vote on finding drafts, zooming while editing and attaching one package. Keep prior totals separate. The public page has not been changed.
3. Recruit five reporters, including two who switch clients, and two recipients. Alternate the baseline and prototype order. Record task time, attempts, wrong projects, missing files and requests for clarification. Ask which tasks arose in the past month. Avoid production data and telemetry.
4. Favor candidates that at least three reporters need and four can complete unaided. Require zero unintended disclosures and no regression in median task time. Apply the additional ZIP gate above. These are proposed pilot criteria for a small group.
5. Before each release run the [release checks](TESTING.md#automated), update both guides, store changelog and privacy notes, verify the ZIP and confirm native Chrome pages remain unchanged. Keep the outstanding physical audio and real ticket paste checks visible. No account, remote upload or extra permission is assumed.
