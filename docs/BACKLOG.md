# Backlog

Ideas accepted but not built yet. The public, votable roadmap lives on the
[project page](https://attv.uk/projects/usrhelper.html); this file is the
in-repo record of what was agreed and why, so the reasoning is not lost between
sessions.

## Release queue

Approved releases in order.

- v0.40.2 · Read compatible reports across extension updates
- v0.40.3 · Keep the right attachment names in long emails
- v0.40.4 · Save another ZIP without silently switching formats
- v0.41.0 · Open a screenshot ZIP locally, with images and report together
- v0.42.0 · Remember privacy choices by project
- v0.43.0 · Compare two final screenshots side by side or with a slider
- v0.44.0 · Complete a guided bug report without leaving empty headings
- v0.45.0 · Jump from a marker to a local video clip when supported
- v0.40.1 · Run a profile change during draft editing and a sync update during Settings save. Include an upgrade from 0.40.0 alongside the legacy fixture.
- v0.40.2 · Exercise the file picker with an exported project and an oversized JSON. Observe outgoing requests and compare history before and after.
- v0.40.4 · Enable exclusions in the [archive scenario](../scripts/e2e-reports.mjs), force a download name collision and simulate packaging failure.
- v0.41.0 · Exercise assigned Chrome shortcuts with keyboard input, region cancellation, a restricted page and a tab switch.
- v0.43.0 · Repeat the [two-secret comparison](../scripts/e2e-sharing.mjs) with device scale factor 2, editor zoom at 200% and a scrolled canvas.
- v0.45.0 · Turn the [background throttling diagnostic](../scripts/repro-throttle.mjs) into an assertion with normal Chrome throttling enabled.

## Under review

- [User research for the current cycle](ROADMAP.md).
- [Pilot validation for v0.35.1 through v0.40.0](ROADMAP-v0.35-v0.40.md).
- [Previous roadmap validation](ROADMAP-v0.30-v0.35.md) with reporters and recipients.

- **User validation.** Check [annotation readability](TESTING.md#annotation-readability-check), [pasting into real ticket and chat apps](TESTING.md#screenshot-sharing) and [guided reports](TESTING.md#guided-reports).

## Shipped

- **Keep local answers when a project changes** in v0.40.1.
- **Package reviewed screenshots in one ZIP** in v0.40.0.
- **Open a saved report offline** in v0.39.0.
- **Assign optional capture shortcuts** in v0.38.0.
- **Zoom and pan while editing** in v0.37.0.
- **Find local drafts by project and label** in v0.36.0.
- **Share a saved screenshot without duplicate downloads** in v0.35.3.
- **Protect concurrent draft edits** in v0.35.2.
- **Verify recipients before opening email** in v0.35.1.
- **Optional report fields per project** in v0.35.0.
- **Pair before and after screenshots** in v0.34.0.
- **Mark moments in a recording** in v0.33.0.
- **Annotate a local or pasted image** in v0.32.0.
- **Save editable screenshot drafts locally** in v0.31.0.
- **Prevent overlapping recording saves** in v0.30.3.
- **Retry incomplete screenshot reports without copying the image again** in v0.30.2.
- **Warn before losing report edits** in v0.30.1.
- **Search and manage report history** in v0.30.0.
- **Mute narration during recording** in v0.29.0.
- **Edit labels and sticky notes in place** in v0.28.0.
- **Delayed visible screenshots** in v0.27.0.
- **Per-report privacy controls** in v0.26.0.
- **Attachment checklist** in v0.25.0.
- **Protect settings across tabs** in v0.24.2.
- **Keep screenshots on the original page** in v0.24.1.
- **Record shared tab audio** in v0.24.0.
- **Space numbered markers evenly** in v0.23.0.
- **Select and align multiple annotations** in v0.22.0.
- **Microphone status and video-only capture while permission is pending** in v0.21.0.
- **Clips without a report** in v0.20.0.
- **Screenshot discard and optional cleanup** in v0.19.0.
- **Optional alignment guides** in v0.18.0.
- **Project bug report templates** in v0.17.0.
- **Opaque redaction, preview, URL filtering and PNG copying** in v0.16.0.
- **Project annotation styles, fonts and line presets** in v0.15.0.
- **Clip finalization, recipient review and privacy fixes** in v0.14.1. See the [verification results](QA-v0.14.0.md).
- **Copy the report to the clipboard as Markdown** — shipped in v0.10.0. For
  teams who take bug reports in a tracker rather than by email, where the tester
  otherwise retypes what the extension already collected — and drops the browser
  version and CPU architecture first, the very fields `lib/environment.ts` exists
  to get right. One format (GitHub-flavoured Markdown), no per-profile switch,
  and no clipboard permission: `navigator.clipboard.writeText()` needs none from
  an extension page that holds focus.
- **Project profiles — export / import as JSON** — shipped in v0.9.0. The import
  shows the recipients for confirmation before storing anything, because a file
  from an untrusted source could otherwise redirect finished reports; every
  field from the file is validated and clamped before it reaches storage.
