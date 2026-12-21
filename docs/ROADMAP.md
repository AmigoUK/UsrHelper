# UsrHelper roadmap after v0.24.0

Research snapshot · 21 December 2026 · [v0.24.0](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.24.0) · approved sequence

**Fix capture integrity first.** In a controlled test, changing tabs during a full-page capture put parts of both tabs in one screenshot. A second test showed that saving an older settings tab could undo changes from another tab. Both findings warrant maintenance releases before adding features.

The eight releases below shipped through v0.30.0. Pilot targets and physical device checks remain separate validation tasks. The [backlog](BACKLOG.md) tracks decisions. The [previous roadmap](ROADMAP-v0.14-v0.24.md) covers the releases through 0.24.0. No dates or store approvals are assumed.

## Release sequence

Priority reflects the consequences of a failure, then the strength of evidence and expected benefit. S means a change to one interaction, M spans components and L spans multiple output or storage paths. Estimates include PL/EN copy, tests and guides.

| Version | User outcome | Evidence | Effort |
|---|---|---|---|
| **0.24.1** | Switching tabs cannot mix content from different pages in a capture. | Reproduced in Chromium | M |
| **0.24.2** | Saving an older settings tab cannot silently reverse another save. | Reproduced in Chromium | M |
| **0.25.0** | Find every saved attachment and see which files are missing. | Code review and tracker workflows | M |
| **0.26.0** | Choose what personal and diagnostic details leave the editor. | Code review and privacy controls in other tools | L |
| **0.27.0** | Capture a disappearing menu or tooltip without opening the popup again. | Documented capture problem in another tool | M |
| **0.28.0** | Fix typos in existing labels and notes without redrawing them. | External user request and editor review | S |
| **0.29.0** | Mute narration mid-recording while keeping shared tab sound. | External user request and v0.24 audio tests | M |
| **0.30.0** | Find an older report by project and remove its local entry. | Code review, needs user validation | M |

The two fixes are independent of the feature vote. Use the handoff pilot to evaluate the released features. Keep all existing workflows local and usable without accounts.

## Evidence from UsrHelper

- The [project page](https://attv.uk/projects/usrhelper.html#roadmap) and [vote counters](https://attv.uk/vote-api.php) still show fonts **3**, line styles **1**, alignment **1**. All three topics have shipped in some form. These five voting events do not identify five separate people or rank the new ideas.
- The [store listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic?hl=en) returned version **0.10.0** during this check. The [reviews page](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic/reviews?hl=en) showed three ratings and an English review praising simplicity. Verify the actual rollout in the publisher dashboard before attributing any feedback to 0.24.0.
- [Open GitHub issues](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue%20is%3Aopen) and [open milestones](https://github.com/AmigoUK/UsrHelper/milestones) were empty. Private feedback and publisher analytics were outside this review.
- The two tests below used the unpacked 0.24.0 release ZIP, isolated Chromium profiles, synthetic inputs and no external recipients. They demonstrate specific failures. Their frequency in production is unknown.

## Maintenance releases

### 0.24.1 · Keep captures tied to the original page

**Observed.** A full-page capture of a solid red page produced three red samples. Switching to a blue tab after the first scroll produced red, blue, blue. Both attempts returned success. Until fixed, keep the original tab active until the editor opens and inspect the full image before sharing.

**Why.** The [capture loop](../entrypoints/background.ts) scrolls a specific tab. Chrome's [captureVisibleTab](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-captureVisibleTab) reads the active tab in a window. A tab ID alone also cannot distinguish a reload from the original document.

**Scope.** Cancel on a source tab or document change, including an away-and-back switch during a pending capture. Check the target throughout capture and before committing. Discard partial images, restore the original page where possible and give a clear retry action. Cover visible and region captures too. Only the full-page case was reproduced.

**Ship when** the [capture regression cases](TESTING.md#capture-source-integrity) pass. No mixed image, unrelated metadata, temporary record or export may survive a cancelled attempt. Complete this before implementing delayed capture.

### 0.24.2 · Protect unsaved settings across tabs

**Observed.** Two settings tabs started with blank reporter fields. B typed a first name. A saved a company. B saved its draft and the stored company became blank. The [options page](../entrypoints/options/OptionsApp.tsx) listens for camera position changes while [settings storage](../lib/storage.ts) writes the entire settings object.

**Scope.** Refresh clean tabs automatically. Preserve dirty drafts and show a conflict when another save changes their baseline. Let the user review the saved values before choosing what to keep. Recheck at save time and serialize same-browser writes. Avoid promising atomic cross-device synchronization.

**Ship when** the [settings regression cases](TESTING.md#concurrent-settings) pass. Check changed recipients and deleted profiles as well as reporter fields. Keep a failed draft editable. Chrome's [sync storage limit](https://developer.chrome.com/docs/extensions/reference/api/storage#property-sync) is 8,192 bytes per item, also confirmed in the test profile. Give an actionable error for oversized settings. Defer any storage migration until real profile sizes justify it.

## Feature candidates

### 0.25.0 · Attachment checklist

[History](../entrypoints/popup/HistoryList.tsx) reveals only the first download. [Saving](../lib/save.ts) returns the requested path even though Chrome can [rename a conflicting file](https://developer.chrome.com/docs/extensions/reference/api/downloads#type-FilenameConflictAction). [Jira](https://support.atlassian.com/jira-software-cloud/docs/add-an-attachment-to-an-issue/) and [GitHub](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files) both support attaching files from disk.

- List each PNG, JSON and ordered WebM part after Save and in history. Show size when known and a separate Show file action. Resolve completed download IDs to actual basenames without exporting absolute paths.
- Verify a name collision, three clips plus JSON, an erased download record and a deleted file. Keep the known name if availability is uncertain. Check names in Markdown, email and JSON where applicable. No automatic upload or second copy of the recording.
- Pilot target: at least four of five testers attach every intended file on the first attempt. If locating files stays difficult, evaluate a local bundle separately.

### 0.26.0 · Per-report privacy choices

The [editor](../entrypoints/editor/EditorApp.tsx) already masks pixels and can strip URL queries. Reporter details, titles, notes and error messages remain separate. [Marker.io](https://help.marker.io/en/articles/12383990-data-privacy-security-overview) documents distinct controls for visual and diagnostic data.

- Extend Preview with per-report exclusions for reporter/contact fields, page title and URL, click history and errors. Offer the same metadata review before a recording report is saved. Never restore data excluded by capture settings.
- Build all outputs from one reviewed record. Check JSON, Markdown, email subject and body, local history, repeat email and clipboard fallback using unique dummy values. Excluded values must occur zero times. Never suggest that metadata filtering removes text embedded in pixels, speech, descriptions or notes.
- Preserve the current one-click path. Do not collect additional logs, network payloads or credentials.

### 0.27.0 · Delayed visible capture

[Marker.io's guidance](https://help.marker.io/en/articles/8020495-taking-delayed-screenshots-a-workaround) describes menus disappearing when users open capture controls. Start with immediate, 3-second and 5-second choices for a visible screenshot. Keep immediate capture as the default.

- Freeze the chosen project and source document, close the popup, allow cancellation and keep any countdown out of the image. Require the 0.24.1 cancellation tests first.
- Test a hover tooltip, open menu, transient notification, navigation and tab switch. Aim for four of five testers capturing a menu within two attempts. Consider an optional [Chrome command](https://developer.chrome.com/docs/extensions/reference/api/commands) only if the timer still gets in the way.

### 0.28.0 · Edit labels and sticky notes in place

A [Flameshot report](https://github.com/flameshot-org/flameshot/issues/1644) describes correcting a typo after placing a label. The current editor commits text on placement.

- Double-click or press Enter on one selected label or note to edit it. Esc cancels. Preserve placement, style, line breaks, note number and stacking order.
- Test Polish characters, multiline input, cropping, undo and redo. One edit should take one undo. Check that the PNG and exported note text agree and Copy image never returns an older export.

### 0.29.0 · Mute narration during a recording

A [Screenity user](https://github.com/alyssaxuu/screenity/issues/320) asked for a microphone shortcut. First test an explicit mute control in the recorder and popup. The [0.24 audio suite](../scripts/e2e-audio.mjs) already checks separate tones in decoded WebM files.

- Mute just the microphone. Keep screen video and any shared tab audio continuous. Make intentional mute, hardware loss and pause distinct. Never enable a source the user skipped.
- Verify the microphone tone disappears during mute and returns only after unmute. The tab tone must continue across mute and clip boundaries. Check pause, unplug, cleanup and physical headphones versus speakers before release.

### 0.30.0 · Search and manage local history

[Storage](../lib/storage.ts) retains up to 20 reports while the [popup](../entrypoints/popup/HistoryList.tsx) shows five. First expose the existing records in a separate view with project, type and date filters. Reuse 0.25 file status.

- Allow removing an entry without deleting downloads. Preserve the current retention limit and keep the popup compact. Avoid indexing additional personal information.
- Test 20 entries, missing files, old records without a project, a deleted profile and changed recipients. A repeat email must still require recipient review when needed. Compare retrieval time with the popup alone.

## How to choose the next features

1. Replace completed voting topics with three tasks: **Find every attachment**, **Capture a disappearing menu**, **Correct text on a screenshot**. Include a free-text option. Record the starting totals, collection dates and version used. Keep prior totals separate.
2. Recruit five testers, including two who switch clients. Use synthetic reports. Alternate task order and compare 0.24.0 with each prototype. Record time, attempts, missing attachments, incorrect recipients and unwanted fields. Ask the recipient to reproduce the issue.
3. For each candidate, require at least three testers to encounter the problem or use the feature unprompted. Require no increase in median task time and no accidental disclosure or misaddressed drafts in the tested cases. Treat this as a small pilot. Do not extrapolate demand to all users.
4. Before each release run [the automated and manual checks](TESTING.md#automated), refresh both guides and verify the ZIP. Finish the pending [guided report](TESTING.md#guided-reports), [readability](TESTING.md#annotation-readability-check) and [paste](TESTING.md#screenshot-sharing) checks. No automatic publishing, telemetry, account requirement or permission expansion is assumed.
