# UsrHelper roadmap after v0.45.0

21 December 2026 · **Approved · shipped through v0.48.0** · [Baseline build](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.45.0) · [Previous roadmap](ROADMAP-v0.40-v0.45.md) · [Backlog](BACKLOG.md)

**Fix reports that cannot be reopened and captures that omit the bottom of a page first.** Then help people share evidence within an attachment limit, work with existing recordings and send a readable report to someone without the extension.

| Release | What the user can do | Evidence | Effort |
|---|---|---|---|
| 0.45.1 | Know before saving whether the reader can open the report | Reproduced with ZIP and JSON | M |
| 0.45.2 | Recognize an incomplete full-page capture and capture the missing area | Reproduced on a long page | M |
| 0.46.0 | Check attachment sizes before opening email or copying a ticket | Different limits across destinations | M |
| 0.47.0 | Play any listed clip, including recordings without markers | Reproduced with two JSON fixtures | S |
| 0.48.0 | Turn a paused frame into an editable screenshot | Existing player and editor, external precedent | M |
| 0.49.0 | Finish a report for clips saved before interruption | Documented recovery gap | L |
| 0.50.0 | Print a reviewed report or save it as PDF from Chrome | Recipient workflow to validate | L |

S changes one screen, M crosses components, L needs additional recovery or privacy testing. Release numbers express order. The two fixes take priority regardless of voting. The owner approved the full release sequence.

## Evidence and limits

The [project vote](https://attv.uk/projects/usrhelper.html) showed fonts (3), line styles (1) and alignment (1). Those topics overlap shipped work in [the backlog](BACKLOG.md). The [public listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic) served 0.10.0 with 15 users and three ratings. [GitHub Issues](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue) returned no issues in the search. These snapshots cannot establish demand among 0.45.0 users. No private feedback, interviews or product telemetry were used.

### Reproduction notes

I loaded the unpacked 0.45.0 release ZIP in headed Chromium on Linux under Xvfb with disposable profiles. Fixtures used local synthetic data. For the first three rows use a 1,400 CSS pixel high viewport at device scale 1, a margin-free gradient page and full-page capture. Choose Preview export, Prepare ZIP and Save ZIP, then reopen the unchanged download. Byte counts may vary by browser.

| Input | Observed | Interpretation |
|---|---|---|
| 1,600 × 15,000 page | 5,371,077-byte ZIP opened with one image | Control at exactly 24 million pixels |
| 1,600 × 15,500 page | 5,494,247-byte ZIP saved, rejected on open | 24.8 million pixels exceeds the [image check](../lib/imageImport.ts) even though the file is well below 40 MiB |
| 1,200 × 18,000 page with a red footer starting at 17,700 | ZIP opened with a 1,200 × 16,000 PNG. The footer was missing | The [stitch plan](../lib/stitch.ts) caps height before device scaling |
| Imported JPEG, free text of 100 copies of ą plus a newline repeated for 10,500 lines, loose Save | The downloaded JSON was 2,121,403 bytes. Passing its contents to the reader failed | A synthetic boundary test. [Loose save](../lib/save.ts) can exceed the [reader limit](../lib/reader.ts) of 2,097,152 bytes |
| Minimal screencast JSON listing clip.webm, then same data with a marker at 500 ms | One file picker, then two | The [reader](../entrypoints/reader/main.tsx) only mounts the player when markers exist |

These checks demonstrate behavior, not its frequency. Keep the input limits for untrusted files. Raising the archive size ceiling would leave the pixel problem in place.

## Proposed releases and acceptance tests

### 0.45.1 · Keep exports compatible with the reader

Share the reader’s dimensions, byte and schema checks with [ZIP preparation](../lib/package.ts) and loose screenshot and recording exports. Validate the final serialized UTF-8 data including filenames. Identify the affected image or field and give actual and allowed sizes. Offer cropping or separate PNGs for oversized images. Allow a user to preserve oversized text separately with a clear compatibility warning. Preserve the draft and any completed clips. Never silently truncate or resize.

**Pass when** the two failing fixtures above get an actionable warning before an incompatible download. At the limit and just below, open exported reports and compare pixels, filenames and exclusions. Test one pixel or byte over, two images, high DPI, non-ASCII names and retries after editing. Avoid duplicate files and false success in history.

### 0.45.2 · Explain partial full-page captures

When the requested height exceeds the capture plan, show captured and requested heights in the editor and preview. Offer a region capture of the missing content or explicit acceptance of a partial image. Carry the warning through draft restore and into the shared description without overwriting user text. Keep the existing resource bounds.

**Pass when** 15,999 and 16,000 CSS pixel pages include their final row, 16,001 and 18,000 show a warning, and a reporter can capture the red footer separately. Repeat at scale 2 with a narrow page. Verify scroll restoration, sticky headers and cancellation on navigation. Distinguish a planned cutoff from a failed capture.

### 0.46.0 · Check attachment sizes before sharing

[Personal Gmail](https://support.google.com/mail/answer/6584?hl=en) applies a 25 MB aggregate limit. [GitHub](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files) differentiates images, videos, plans and other files. [Jira Cloud](https://support.atlassian.com/jira-software-cloud/docs/add-an-attachment-to-an-issue/) lets administrators change the limit. Use optional per-file and total limits entered by the user per project. Leave both unset initially. Display bytes and units clearly. Do not infer the destination from an address.

Show each final filename, size and total before handoff. Count a ZIP once. Offer the existing separate-file route if a single ZIP exceeds a per-file threshold. Say when the total still exceeds the limit. Keep manual attachment instructions and let users proceed.

**Pass when** equal-to-limit, one-byte-over, missing file, renamed download, ZIP, multiple WebMs and unknown-size cases produce the correct result. Recheck on repeat email. No automatic uploads, duplicate downloads or claim that a provider will accept the message.

### 0.47.0 · Play clips without markers

Give every screencast a clip selector. Reuse [the local player](../components/ClipPlayer.tsx), including wrong-file rejection and confirmation for renamed files. Markers remain an optional shortcut. Make the expected filename and clip number visible even if seeking fails.

**Pass when** an old marker-free recording, an unmarked middle clip and a marked final clip all play on request. No autoplay, directory scanning or network requests. Changing reports releases the old file. Test missing and corrupt media and keyboard operation.

### 0.48.0 · Annotate a paused video frame

[Snagit documents this workflow](https://www.techsmith.com/blog/wp-content/uploads/2025/01/Snagit-Help-2024-EN.pdf#page=175). A [Google Photos community question](https://support.google.com/photos/thread/419335388/export-frame-from-video?hl=en) illustrates the need to find the action. Neither source measures demand here.

Send the currently displayed frame into the existing image editor on explicit request. Require a decoded, paused frame with no pending seek. Show actual clip time and offer it as an optional caption. Explain that camera overlays and personal information remain visible. Start with a fresh imported image and no inherited recipient or reporter data.

**Pass when** two visually distinct frames around a marker yield the selected pixels, including after manual seeking. Verify mask coverage in PNG, ZIP and thumbnail, cancellation, size rejection and cleanup. No audio, source path, original video or unreviewed metadata travels with the frame.

### 0.49.0 · Create a report from completed clips

[Recovery today](../lib/clipRecovery.ts) keeps up to 20 sessions with clip names, indices and download IDs. Add a report action for one session. Verify available downloads, expose gaps and let the reporter choose the project, review recipients and write a fresh description. Preserve original part numbers visibly and map selected files consistently. Never invent lost timestamps, markers or unsaved answers.

**Pass when** interrupted and out-of-order downloads, a deleted middle part, cleared download history, a removed project and cancellation all leave the originals intact. Require confirmation for partial sets. A failed JSON write remains retryable. A successful retry creates one history entry and no new WebMs. Reopen the result using 0.47.0. Resuming an unfinished stream stays out of scope.

### 0.50.0 · Print a reviewed report

[Scribe](https://scribe.com/tools/how-to-guide-generator) offers portable illustrated guides. [Chrome printing](https://support.google.com/chrome/answer/1069693?hl=en-001) provides a local Save as PDF route. Start with the reader and an explicit print preview of already exported data. Use rendered images in order, caption each, print both sides of a comparison and list recording references as text. JSON-only reports must say when images are absent.

**Pass when** A4 and Letter output preserve Polish characters, long lines, masks, captions and page breaks. Test very tall images across pages. Check extracted text and rendered pages for excluded values. Warn about browser-added headers and footers and review the actual print preview. If safe pagination fails, defer image printing. Never fetch external content or include media paths beyond reviewed names.

## Validation and release policy

- Refresh the public voting options only after owner approval. Ask about actual tasks in the last month, including attachment rejection, a missing clip report and sending evidence to someone without UsrHelper.
- Recruit five reporters and two recipients. Alternate old and proposed workflows with synthetic data. Count successful unaided completions, time, wrong attachments, lost evidence and privacy mistakes. Proposed target is four of five reporters and both recipients succeeding, with zero unintended disclosures. Record counts and failures separately. No pilot has run.
- Prioritize a feature if three reporters or both recipients encountered its problem. Reorder the proposals using results. Test whether one annotated frame can replace sharing an entire video before investing in video editing.
- For each release run [the automated checks](TESTING.md#automated), add the boundary cases above, upgrade from 0.45.0, verify the downloaded package, check permissions and update English and Polish guides and changelog. Check physical audio and real ticket pasting separately. Refresh the [store materials](SUBMISSION.md) against the build to submit.
- Keep accounts, automatic cloud links, background recording, video transcoding and new browser permissions out of this proposal.
