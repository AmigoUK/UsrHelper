# UsrHelper roadmap after v0.30.0

Research snapshot · 21 December 2026 · **Approved sequence** · [Baseline release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.30.0) · [Previous roadmap](ROADMAP-v0.24-v0.30.md)

**Start by protecting work already done.** In Chromium, a reload lost a description, a partial save produced an extra PNG on retry and a double-click during a delayed save created two reports for one recording. The first three releases address those cases. The five features follow in the approved order. No release dates or store submissions are scheduled.

## Proposed sequence

| Version | What the user can do | Evidence | Effort |
|---|---|---|---|
| 0.30.1 | Keep unsaved work when closing or reloading by mistake | Description loss reproduced | M |
| 0.30.2 | Retry an incomplete screenshot report without duplicate files | Duplicate PNG reproduced | M |
| 0.30.3 | Save a recording report once, even on a slow disk | Concurrent saves reproduced with injected delay | S |
| 0.31.0 | Save a local draft and finish annotating later | Loss observed, external request for editable work | L |
| 0.32.0 | Annotate an image received from a client | Two external user requests | M |
| 0.33.0 | Mark the exact moment a bug happens in a recording | Existing clip splitting and an OBS workflow | M |
| 0.34.0 | Send before and after screenshots in one report | External requests for combining screenshots | L |
| 0.35.0 | Include severity, frequency and build when a project needs them | Tracker forms and current template limitations | M |

S covers one interaction, M crosses components or export formats, L adds persistent state or changes how evidence is grouped. These estimates include Polish and English copy, documentation and tests. The [backlog](BACKLOG.md) tracks approval separately.

## How strong is the demand?

- The [public store listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic?hl=en) served version 0.10.0, 15 users and three ratings during this check. GitHub has 0.30.0. Confirm rollout in the publisher dashboard before treating store feedback as evidence about recent versions.
- The [project page](https://attv.uk/projects/usrhelper.html) and [vote counters](https://attv.uk/vote-api.php) still cover fonts (3), line styles (1) and alignment (1). All three have shipped. These counts cannot rank new work. A [repository issue search](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue) returned no issues.
- The findings below describe synthetic tests on one machine. They establish reproducible failure modes. Their frequency among customers is unknown. Requests in other projects and comparable features suggest questions for a pilot.

## Maintenance releases and regression cases

Use the unpacked v0.30.0 Chrome ZIP, Playwright Chromium, an isolated profile for each run, a local synthetic page and temporary downloads. Select plain Save to avoid opening a mail client. Inject failures only in the disposable extension page. Add permanent cases to the [browser tests](TESTING.md#automated) alongside each fix.

### 0.30.1 · Warn before losing edits

**Observed twice.** Take a visible screenshot, click the description field, type a unique sentence and reload. No confirmation appeared. The editor reopened with an empty description. The [capture record](../lib/captureStore.ts) contains the original image and page context. The [editor](../entrypoints/editor/EditorApp.tsx) holds ongoing edits in memory.

**Scope.** Follow the [settings page](../entrypoints/options/OptionsApp.tsx) pattern for changed descriptions, annotations, open text input, crops and report exclusions. Include changed recording descriptions after Stop. Use the browser's native warning only while changes are pending. [MDN documents the limits of beforeunload](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event), including the need for prior interaction. Crash recovery is separate.

**Pass when** cancelling close or reload preserves all edits, accepting leaves the page, and reverting to the baseline, successful save or explicit discard avoids a redundant prompt. A failed save keeps protection active. Editing after export re-enables it.

### 0.30.2 · Retry just the failed step

**Observed.** In the [editor export](../entrypoints/editor/EditorApp.tsx), reject the first chrome.downloads.download call ending in .json before it starts. Let other downloads proceed normally. Click Save, then Retry. Chromium completed two PNGs and one JSON. Only the second PNG was referenced in history.

**Scope.** Remember successful stages for this exact export in memory. Distinguish media, companion, history and handoff failures. Preserve the final basename Chrome assigned. Offer a new export if the content changed or the earlier file is missing. Do not delete user downloads. Retry a clipboard or mail action only at the user's request.

**Pass when** the same case produces one PNG, one matching JSON and one history entry. Also fail history once, erase the download record, edit a redaction before retry and force a filename collision. Never reuse an image from before a privacy edit.

### 0.30.3 · Prevent overlapping recording saves

**Observed under delay.** Record a short synthetic tab and stop. Double-click Save with 55 ms between clicks. The control run produced one JSON. Delaying each download request by 600 ms in the recorder produced two JSON files and two history rows pointing to the same WebM. The [recorder](../entrypoints/recorder/RecorderApp.tsx) enables all three report actions once clip writing ends.

**Scope and pass criteria.** Lock all report actions synchronously before collecting metadata, freeze the reviewed values and unlock on completion or failure. Reuse the retry rules from 0.30.2. Double-click, press Enter repeatedly and alternate Save with Save + Copy under delay. Each attempt produces at most one handoff, one JSON and one history row. A deliberate later revision remains possible.

## Feature candidates

### 0.31.0 · Explicit local drafts

A [ShareX user](https://github.com/ShareX/ShareX/issues/7856) wants to revisit individual annotations after closing an image. Test whether UsrHelper users need to resume later even with the new close warning.

- Add **Save draft**, **Resume** and **Delete draft** for screenshots. Keep drafts separate from exported history and skip automatic saving. Explain before saving that an editable draft retains original pixels under redactions. Show its expiry and storage cost. Start the pilot with an explicit choice of 24 hours or seven days.
- Preserve the crop, layers, note order, description and exclusions. Recheck recipients if the project changed or disappeared. Exclude drafts from sync, profile export and attachments. Coordinate cleanup with open editors. Handle quota failure without losing the open edit.
- **Gate** on 0.30.1 and 0.30.2. Resume after restart and compare the rendered result with the original preview. Verify deletion, expiry, successful export cleanup and the absence of original pixels in shared files.

### 0.32.0 · Open or paste a client image

Flameshot users asked to [open a file](https://github.com/flameshot-org/flameshot/issues/240) and [paste an image](https://github.com/flameshot-org/flameshot/issues/2005). This would also give users a route for screenshots from phones or restricted pages.

- Accept PNG and JPEG through a local picker or a deliberate paste into the editor. Limit decoded dimensions and file size, normalize orientation and re-encode the output. Keep source filenames, embedded metadata and local paths out of exports.
- Label the source as imported. Omit current tab context and avoid presenting the operator's environment or import time as the client's device or capture time. Ask for a project when ambiguous.
- **Pass when** a rotated phone image can be marked, redacted and exported without a synthetic GPS tag, unrelated URL, clicks or console data. Reject corrupt and oversized files cleanly. No background clipboard reading.

### 0.33.0 · Recording markers

[OBS chapter markers](https://obsproject.com/kb/hybrid-mp4) provide a way to find an interesting moment. UsrHelper already tracks [active recording time](../lib/recordingState.ts) and splits recordings into files.

- Offer **Mark moment** in the popup and recorder. Add or edit a short label after Stop. Display the actual clip, offset within that clip and elapsed time across the recording. Include reviewed markers in JSON, Markdown and email. Leave WebM files unchanged.
- **Pass when** a recipient finds the right moment within two seconds in synthetic recordings. Test pause, mute, clip boundaries, delayed writes and retries. A missing clip must be identified explicitly. Never shift a marker to another clip.

### 0.34.0 · Before and after in one report

[ShareX users](https://github.com/ShareX/ShareX/issues/5251) describe the extra work of locating and combining several screenshots. First test a pair of distinct files with one description. Ask recipients whether they actually need a combined image.

- After 0.30.2 and 0.32.0, allow a second local image in a screenshot report. Provide individual redaction and preview, captions, reorder and removal. Show both final names and one companion in the checklist. Require review when switching projects.
- **Pass when** the recipient can identify both states and their order from the report. Test swapping images, removing one after preview, failure on the second download and a unique private value in each image. Removed evidence must disappear from every output and thumbnail.

### 0.35.0 · Optional project fields

[GitHub issue forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository) support structured input. [Marker.io](https://help.marker.io/en/articles/6448894-how-to-report-an-issue) emphasizes expected and actual results. UsrHelper already supports those sections through templates.

- Pilot three optional fields alongside the existing description, covering severity, reproducibility and affected build. Enable them by project. Export field configuration in the profile and keep report answers out of shared settings. Keep the current free-text path unchanged by default.
- **Pass when** older profiles import unchanged, blank fields disappear from outputs and reviewers see the same values in preview, JSON, email and Markdown. Check sync size limits. Defer if the existing template performs equally well.

## Decision before the next feature cycle

1. Propose three fresh vote options for the project page — **Resume an unfinished screenshot**, **Mark up a client image**, **Find a bug in a long video**. Preserve historical counts separately. No changes to the public poll have been made.
2. Run a small pilot with five reporters, including two working across clients, and two recipients. Use synthetic data. Alternate the order of v0.30.0 and each prototype. Measure lost work, duplicates, time to locate the defect, requests for clarification and incorrect recipients. Ask which task they actually performed in the last month.
3. Prioritize a feature when at least three reporters encounter the problem and four can complete the task unaided. Require zero unintended disclosures and no increase in median completion time. For project fields require fewer follow-up questions. Use these thresholds only for this pilot.
4. Before shipping, run the [release suite](TESTING.md#automated), update both guides and privacy disclosures, and verify each ZIP. Complete the outstanding physical microphone, headphone, real ticket paste and readability checks. Keep credentials, cloud uploads, continuous replay and extra permissions out of the proposed scope.
