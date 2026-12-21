# UsrHelper roadmap after v0.40.0

21 December 2026 · **Shipped through [v0.45.0](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.45.0)** · [Tested release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.40.0) · [Previous roadmap](ROADMAP-v0.35-v0.40.md) · [Backlog](BACKLOG.md)

**Start by protecting saved answers when project settings change.** Then make the reader compatible with the next release and fix two ways a ZIP handoff can go wrong. The first feature should let the recipient open the package the sender already produces.

## Release sequence

| Version | User outcome | Evidence | Effort |
|---|---|---|---|
| 0.40.1 | Review a changed project before a draft loses answers or changes customer | Reproduced in Chromium | M |
| 0.40.2 | Read compatible reports across extension updates | Reproduced with a changed version string | S |
| 0.40.3 | Keep the right attachment names in long emails | Reproduced with ZIP and loose files | M |
| 0.40.4 | Save another ZIP without silently switching formats | Reproduced in Chromium | S |
| 0.41.0 | Open a screenshot ZIP locally, with images and report together | Existing producer, missing reader workflow | L |
| 0.42.0 | Remember privacy choices by project | Repeated manual exclusions today | M |
| 0.43.0 | Compare two final screenshots side by side or with a slider | Paired reports already contain ordered images | M |
| 0.44.0 | Complete a guided bug report without leaving empty headings | Existing text preset and project fields | M |
| 0.45.0 | Jump from a marker to a local video clip when supported | Recorded WebM needs a playback feasibility check | L |

S covers a narrow behavior, M spans workflows, L involves a new file or media boundary. All include both languages, documentation and tests. Version numbers indicate order. The owner approved all nine releases.

## What the evidence supports

- The [public store listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic?hl=en) served v0.10.0, 15 users and three ratings during this check. GitHub has v0.40.0. Verify the deployed version in the publisher dashboard before attributing feedback to recent builds.
- The [project page](https://attv.uk/projects/usrhelper.html) and [vote totals](https://attv.uk/vote-api.php) show fonts (3), line styles (1) and alignment (1). All shipped. The [GitHub issue search](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue) returned zero results. There is no direct vote ranking for this proposal. External examples below inform design only.
- The checks below used the unpacked v0.40.0 Chrome release ZIP, Playwright Chromium, isolated profiles and synthetic data. Mail creation was intercepted in the editor before opening an external client. No messages were sent. These are observations from one environment. Usage frequency remains unknown.

## Maintenance and regression cases

### 0.40.1 · Preserve drafts across project changes

**Observed.** Enable Affected build, enter `Build-41` and save a draft. Change the same project's customer number to `QA-NEW` and disable Affected build without changing recipients. Reload the editor. Preview showed the new customer and omitted the answer without review. Edit the description, save the draft, re-enable the field and reload. The answer was empty.

**Change.** Extend [draft review](../entrypoints/editor/EditorApp.tsx) beyond the project ID and To/CC fingerprint. Detect changes to the effective customer number, including the general fallback, and enabled fields. Keep disabled answers local until the user explicitly discards them. Show the current project and customer before export. Do not transfer old answers to a different project or add customer data to history.

**Accept when** cancelling leaves the saved revision intact, restoring a field recovers its answer, and disabled values stay out of JSON, ZIP, Markdown and email. Cover older drafts, customer-only changes, a deleted project and two concurrent editors. Retain the existing revision check in [captureStore](../lib/captureStore.ts).

### 0.40.2 · Separate report compatibility from app versions

**Observed.** The [reader](../lib/reader.ts) accepted a reviewed JSON with extensionVersion 0.40.0 and 0.40.1. Changing only that value to 0.41.0 triggered the invalid-file message. Without a change, the next minor release would reject its own reports.

**Change.** Treat extensionVersion as provenance. Validate the supported data shape independently. Recognize legacy unversioned reports and reserve an explicit schema version for future format changes. Keep the current wire format while it remains compatible. Avoid adding a new key to every export immediately because installed v0.40 readers reject unknown keys. Explain unsupported schemas separately from damaged files.

**Accept when** fixtures from older builds, the current build and a simulated later compatible build open. Reject unsupported schemas, malformed nested data, profiles and oversized input. Round-trip screenshot, pair, video and excluded metadata through the real reader on every version bump. This cannot retroactively update already installed readers.

### 0.40.3 · Keep essential information in long emails

**Observed.** Use `Łódź test ` repeated 350 times and build `QA-187`. Save a ZIP, then choose Email report. The intercepted body omitted the build and the ZIP name and referred to an attached JSON. History held only the ZIP. Save + Email with separate files also lost the PNG name. The [mail builder](../lib/mailto.ts) shortens the entire body from the end.

**Change.** Reserve space for the actual attachment reminder, project context and a short build value before shortening prose. Point to the report inside the ZIP when applicable. Use completed download names. If the encoded header or attachment list alone exceeds the budget, offer a manual copy fallback with a clear warning. Preserve the recipient check and exclusions.

**Accept when** accented text, emoji, long titles, CC, colliding filenames, a pair and multiple WebM clips produce an accurate attachment list or explicit fallback. Check the encoded length and decoded body without sending email. Verify the summary path in history separately.

### 0.40.4 · Make the next export format explicit

**Observed.** In Preview export choose Prepare ZIP and Save ZIP. Without editing, click Save new copy. The first history row contained a ZIP. The next contained PNG and JSON instead.

**Change.** Offer Save another ZIP after a ZIP save, with a separate action for loose files. Recheck the reviewed content and size when edited. Keep Copy report and Email report download-free for unchanged exports. Use the existing [package builder](../lib/package.ts).

**Accept when** two deliberate ZIP saves produce two archives and two history rows. A failed retry creates one completed archive. Switching to loose files requires an explicit action. Repeat with exclusions, one missing download and a reversed pair.

## Feature proposals

### 0.41.0 · Open a report ZIP offline

[Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer) demonstrates opening a local archive for inspection. UsrHelper currently requires extracting the package and locating its media separately.

Extend the [reader](../entrypoints/reader/main.tsx) with explicit selection of a single UsrHelper screenshot ZIP. Display the reviewed JSON as readable fields with ordered PNGs, captions and notes. Derive the view from the validated JSON. Never render embedded Markdown as HTML, open links, write to disk, or import settings. Keep standalone JSON support.

**Release gate.** Accept the current producer's exact relative names and matching image count. Bound archive bytes, expanded data and decoded image dimensions before display. Start with the stored ZIP format UsrHelper writes. Reject duplicate or unexpected entries, invalid paths, damaged data, unsupported compression and mismatched media. Verify one and two images, no network requests, no history changes and cleanup on close or replacement. Keep extraction instructions for other archives.

### 0.42.0 · Project privacy defaults

[Marker.io](https://help.marker.io/en/articles/9657817-sensitive-data-masking) illustrates project-specific controls for sensitive content. UsrHelper can start with its existing [review exclusions](../components/Review.tsx) and URL detail removal. Pixel masking stays a separate manual step.

Let users save optional defaults for reporter, title and URL, URL details, click path and console errors. Apply them before the first preview and direct save, including recording fields where relevant. Show active exclusions and allow a one-report override. Preserve existing behavior on upgrade. Keep preferences out of shared profile files in the first iteration. Respect the [Chrome sync item limit](https://developer.chrome.com/docs/extensions/reference/api/storage).

**Accept when** changing projects cannot silently relax exclusions on a draft. Test JSON, ZIP, Markdown, email and history with two clients. Explain that excluding metadata does not hide visible pixels, audio or manually typed text.

### 0.43.0 · Compare reviewed images

[GitHub's image comparison modes](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files) provide a familiar model. Add side-by-side viewing and a keyboard-operable reveal slider in Preview and the ZIP reader. Use only the two rendered images. Keep ordered captions visible. Default to side-by-side when dimensions differ and avoid stretching either image.

**Accept when** a reviewer can identify a changed label after reversing a pair. Check high DPI, cropping, narrow windows, keyboard focus and two different masked originals. Moving the divider must leave saved bytes, undo and dirty state unchanged. Defer automatic pixel scoring until there is evidence users need it.

### 0.44.0 · Guided reports with a completeness check

[GitHub issue forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms) show how separate prompts can guide reporters. UsrHelper already offers a Steps / Expected / Actual text preset. Test whether separate inputs and an optional missing-section reminder improve that workflow.

Start with the built-in preset only. Preserve free text and custom templates. Allow incomplete reports and generate a readable description containing filled sections only. Keep the existing JSON description field. Never infer missing answers or record page input.

**Accept when** old drafts and custom text survive unchanged, switching modes cannot discard edits, and empty headings stay out of exports. Compare report completion time and clarification requests against the existing preset before changing any default.

### 0.45.0 · Play a recording at a marker

The [Chromium recording notes](https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/modules/mediarecorder/README.md) describe duration and seeking limitations. In a synthetic v0.40 recording a marker identified clip 1 at 1,774 ms. ffprobe reported the WebM size but no container duration. That alone does not prove seeking fails.

**Feasibility first.** Test actual [seekable ranges](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/seekable) on local files produced by [the recorder](../lib/recording.ts). Let the reader associate a manually selected WebM with a clip. Show the expected filename and time before playback. Never search Downloads or autoplay audio. If seeking fails, retain the filename, copyable offset and ordinary playback. Keep video outside screenshot ZIPs.

**Accept when** markers around pause, resume and clip boundaries reach the intended clip within one second on supported files. Test renamed, missing and wrong clips, microphone-only and mixed audio. Release direct jumping only if it works reliably. Otherwise keep the fallback and investigate separately.

## Test coverage to add alongside the releases

A review of the checked-in suites found gaps in [the release command](../package.json). Shortcut activation and high-DPI redaction passed separate checks during the previous cycle. Add repeatable coverage so future releases exercise those paths too.

| By version | Check to add | Evidence of success |
|---|---|---|
| 0.40.1 | Run a profile change during draft editing and a sync update during Settings save. Include an upgrade from 0.40.0 alongside the legacy fixture. | A stale tab cannot silently replace the saved customer or erase a disabled answer. |
| 0.40.2 | Exercise the file picker with an exported project and an oversized JSON. Observe outgoing requests and compare history before and after. | No request leaves the reader, no history entry changes and invalid input clears the prior report. |
| 0.40.4 | Enable exclusions in the [archive scenario](../scripts/e2e-reports.mjs), force a download name collision and simulate packaging failure. | Both text files omit excluded data. History and email use the final ZIP name. Loose files remain available after failure. |
| 0.41.0 | Exercise assigned Chrome shortcuts with keyboard input, region cancellation, a restricted page and a tab switch. | Check the selected project and failure notice. No editor opens for the wrong document. |
| 0.43.0 | Repeat the [two-secret comparison](../scripts/e2e-sharing.mjs) with device scale factor 2, editor zoom at 200% and a scrolled canvas. | Both masked PNGs and thumbnails match. Adjacent content survives. |
| 0.45.0 | Turn the [background throttling diagnostic](../scripts/repro-throttle.mjs) into an assertion with normal Chrome throttling enabled. | Decoded frames advance while the recorder is hidden. A frozen recording fails the run. |

For the next maintenance release, also add guaranteed cleanup to [the main suite](../scripts/e2e.mjs) and [tab capture](../scripts/e2e-tabcapture.mjs). Close browsers and servers and remove disposable profiles even on exceptions. Treat missing summaries as incomplete runs. Record manual checks separately with the build, Chrome version, device and outcome. Before a store update, compare the [listing assets](SUBMISSION.md) with the submitted build.

## How to validate priorities

1. Propose a fresh public vote on opening ZIPs, project privacy defaults and screenshot comparison. Keep prior votes separate. The live page was not changed.
2. Ask five reporters, including two switching clients, and two recipients to use synthetic reports. Alternate the current and proposed workflow order. Record task time, wrong attachments, wrong projects, missing fields, clarification requests and whether the task occurred in the last month.
3. Proposed decision rule for features: prioritize workflows needed by at least three reporters or both recipients. Target four of five reporters completing reporter tasks unaided, both recipients finding the right evidence and zero unintended disclosures. A small pilot guides sequencing and cannot estimate demand across all users.
4. Keep cloud uploads, accounts, background session replay, automatic OCR and new Chrome permissions outside this cycle. Before each release run the [release checks](TESTING.md#automated), update guides and bilingual store notes, review data flows and verify the packaged ZIP. Physical audio devices and real ticket pasting still need hands-on checks.
