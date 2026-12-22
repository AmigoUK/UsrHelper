# UsrHelper roadmap after v0.50.0

22 December 2026 · **Approved · shipped through v0.53.0** · [Tested release](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.50.0) · [Previous roadmap](ROADMAP-v0.45-v0.50.md) · [Backlog](BACKLOG.md)

**First protect what leaves the reporter’s computer.** A black rectangle can hide a note on the screenshot while the report repeats its text. Printing directly from the reader can also add the local name of a renamed recording. Resolve both before promoting PDF sharing more widely.

| Release | User outcome | Basis | Effort |
|---|---|---|---|
| 0.50.1 | Keep covered sticky note text out of shared reports | Reproduced in PNG + ZIP + PDF | M |
| 0.50.2 | Keep the local playback filename and player controls out of printouts | Reproduced with a renamed WebM | S |
| 0.51.0 | Choose what to include when forwarding a report from the reader | Existing report contains contact and diagnostic fields | M |
| 0.52.0 | Find a report by affected build and see which filters apply | Reproduced a failed lookup | M |
| 0.53.0 | Associate a saved report with a ticket number locally | Workflow hypothesis | S |
| 0.54.0 | Record a retest against a newer build without overwriting the original | Workflow hypothesis, uses 0.52 and 0.53 | M |
| 0.55.0 | Reuse project-specific questions in a guided report | Built-in form limitation, demand to validate | L |

S changes a single workflow, M crosses screens or output formats, L changes project configuration and draft compatibility. The owner approved all seven releases. No release dates or user adoption estimates are implied.

## Research and distribution

- The [Chrome Web Store listing](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic) returned **0.12.2** on 22 December. The published GitHub package is **0.50.0**. Check the publisher dashboard before submission. Public observations cannot establish which build each tester uses.
- The [project vote](https://attv.uk/projects/usrhelper.html) still showed fonts (3), stroke styles (1) and alignment (1). Those topics overlap shipped features. A [GitHub issue search](https://github.com/AmigoUK/UsrHelper/issues?q=is%3Aissue) returned no issues. These are weak signals for choosing new features. No private reports, production data or interviews were used.
- [Adobe’s guide to hidden PDF content](https://helpx.adobe.com/uk/acrobat/desktop/protect-documents/redact-pdfs/sanitize.html) treats comments and metadata as separate disclosure surfaces. Here the note was ordinary readable report text. Checking the exported PNG alone misses it.
- [Jira text search](https://support.atlassian.com/jira-software-cloud/docs/search-for-work-items-using-the-text-field/) and [GitHub issue search](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests) illustrate how the fields searched affect results. [Azure Test Plans](https://learn.microsoft.com/en-us/azure/devops/test/test-runs) connects test results with work items. These are precedents for a small local workflow. They do not establish demand for integrations.
- [GitHub issue forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms) show how teams structure questions. UsrHelper’s [guided form](../lib/reportTemplate.ts) currently recognizes only the exact built-in template.

## Reproduction notes

These checks used unpacked release ZIPs in Linux Chromium with disposable profiles under Xvfb. Data was synthetic. They show what can happen and do not estimate frequency.

| Check | Procedure | Observed result |
|---|---|---|
| Covered note | Disable screenshot timestamps. Place a sticky note containing NOTE-SYNTH-73 at (220,180) on a 1280 × 720 capture. Redact from (100,100) to (850,500). Save ZIP, reopen and print A4. | The 500 × 250 crop at (150,140) had maximum RGB intensity zero. The string survived in report.json, report.md and text extracted from the PDF. The existing [sharing checklist](TESTING.md#screenshot-sharing) acknowledges this behavior. |
| Direct print | Open a recording JSON listing one.webm. Confirm a local file named PRIVATELOCAL-51.webm. Generate a Chromium PDF from the reader and another after choosing Print preview. | The first contained the local name and player controls. The dedicated preview omitted them. Both showed the supplied reporter and AnyDesk fields. This used browser PDF output, without operating a physical printer. |
| Build lookup | Enable Affected build. Enter BUILD-123abc only in that field, save a ZIP from a page titled QA and open full history. | QA and .zip found the report. BUILD-123abc and NOTE-SYNTH-73 did not. [History search](../entrypoints/popup/HistoryList.tsx) uses title, URL, description and filenames. The saved [history entry](../lib/types.ts) lacks a build field. Do not index note bodies to fix this. |
| Upgrade control | Load the local 0.12.2 package, set a customer number, seed a second default project with a recipient and domain and disable keystrokes, clicks and console capture. Restart the same profile with 0.50.0 at the same path. Edit the customer and save. | Both profiles, default selection, recipient, domain and three disabled options survived. Save started disabled. This was an unpacked upgrade with seeded settings, not a Chrome Store rollout. |

## Release scope and acceptance tests

### 0.50.1 · Protect covered notes

The [renderer](../lib/annotations/render.ts) paints opaque masks last. The [editor](../entrypoints/editor/EditorApp.tsx) separately collects note text for export. Apply the same visibility decision before generating any report or caching a prepared export. For any intersection with a solid redaction, omit the entire note text by default. Preserve the original numbering of other notes. Explain the omission in Preview. Keep editable text locally in drafts and explain that removing a mask restores it. Mosaic, free text and visible pixels still require manual review.

**Pass when** the synthetic string is absent from exported JSON, Markdown, email, clipboard, ZIP and PDF, including direct Save without Preview. Test partial overlap, touching edges, cropping, reversing a pair, zoom, high DPI, undo and a restored draft. An untouched neighbouring note must retain its original number and text. Recheck cached exports after moving a mask.

### 0.50.2 · Make printing consistent

Use [the report print view](../entrypoints/reader/PrintReport.tsx) for the print action. For browser printing outside that view, print only the safe report or an instruction to open Preview if images are not ready. Hide the file picker, controls, local filename, clipboard fallback and live video. Keep the original reviewed clip reference. Retain the warning about Chrome headers and footers.

**Pass when** neither direct print nor the explicit preview contains PRIVATELOCAL-51.webm, controls or video pixels. Check A4 and Letter, long screenshots, JSON-only input, switching reports and cancel. Extract text and render pages. Verify Ctrl+P manually as well as Chromium PDF automation.

### 0.51.0 · Choose what a recipient forwards

In the reader, offer a temporary selection for reporter details, page address and title, environment, notes and console messages. Show exactly what will be copied or printed. Apply one selection to both outputs. Keep the source files unchanged. Explain that existing text and image pixels may still contain sensitive information. Opening a different report resets the selection.

**Pass when** distinct test strings disappear from both copied text and extracted PDF text, including the clipboard failure fallback and direct print. An omitted value cannot reappear via another generated section. No additional history entry, file rewrite or network request. Preserve the ability to read older JSON.

### 0.52.0 · Find reports by build

Store a short optional build value only from the final reviewed fields on newly saved reports. Include it in full-history search and display it on matched rows. Show active filters, result count and the existing reset action together. Document that the popup shows five recent entries and full history holds up to twenty. Never scan Downloads or reconstruct missing values from a current project.

**Pass when** BUILD-123abc finds the saved record with mixed case. An excluded or disabled answer remains absent. Test multiple projects, combined date and type filters, reset, missing downloads, legacy entries, removal and history eviction. Keep the existing retention cap.

### 0.53.0 · Remember a ticket number locally

Allow a short editable ticket reference such as QA-217 or #418 on an existing history entry. Search it alongside the project. Treat the reference as plain text. Keep it local and separate from generated emails, project exports and old attachments. No tracker credentials or requests.

**Pass when** two projects can use the same number independently. Saving a reference in a stale tab must neither restore a deleted entry nor discard a newly added one. Clearing the reference, removing the report or eviction removes the association.

### 0.54.0 · Record a retest

Select two existing history reports for the same project and confirm original and retest roles. Show builds, dates and available filenames. Add one local outcome such as fixed, still present or blocked. Offer an explicit button to copy a short comparison. Keep attachments and original descriptions intact. Start with one pair per retest.

**Pass when** a tester can link two builds without retyping the original description. Block self-links and accidental cross-project links, including deleted projects. Handle missing files, reversed selection and eviction without creating broken links. No status is inferred from image similarity.

### 0.55.0 · Reuse project questions

Pilot up to three optional, short project questions alongside the built-in guided form. Keep free text available. Start with local profile configuration and plain text answers in the existing description. Review questions before including them in any later shared profile format. Do not introduce required fields, executable templates or automatic page input capture.

**Pass when** switching modes, renaming a question or changing a project cannot silently lose a draft answer. Preview omits empty headings. Test Polish and English text, duplicate labels, old drafts, setting size limits and failed saves. Confirm compatibility with the 0.50.0 reader. Defer expansion if existing templates solve the same tasks equally well.

## How to decide what ships

1. Treat the first two fixes as independent of voting. Until they ship, remove sensitive sticky notes before exporting and use the reader’s Print preview. Previously shared files do not change. Recreate affected exports from a safe source.
2. Propose a fresh vote on forwarding selected content, finding a build and recording a retest. Keep earlier votes separate. No public page was changed.
3. Ask five reporters and two recipients to use synthetic reports. Record installed versions. Alternate current and proposed flows. Count unintended disclosures, failed searches, wrong project links and requests for clarification. Ask which tasks occurred in the last month.
4. Prioritize a feature if three reporters or both recipients encountered the problem. Aim for four of five reporters and both recipients completing their tasks unaided, with zero unintended disclosures. No pilot results are claimed. Reorder or drop later work using the results.
5. Run [release checks](TESTING.md#automated), add each regression above, and test upgrades from both the observed store baseline and 0.50.0. Update guides, privacy disclosures, store notes and the bilingual changelog. Verify the actual downloaded ZIP and permissions. Keep cloud storage, accounts, tracker APIs and new browser permissions outside this cycle.
