# Backlog

Ideas accepted but not built yet. The public, votable roadmap lives on the
[project page](https://attv.uk/projects/usrhelper.html); this file is the
in-repo record of what was agreed and why, so the reasoning is not lost between
sessions.

## Release queue

As of v0.21.0, all stages in the [release sequence](ROADMAP.md#release-sequence) have shipped. No further version is scheduled.

## Under review

- **Select and align multiple annotations, distribute numbered markers.** The [public vote](https://attv.uk/projects/usrhelper.html#roadmap) groups these with snapping. Compare times and corrections in the [alignment pilot](TESTING.md#alignment-pilot) before extending the selection model.
- **Optional tab audio.** Confirm a use case and test permissions, feedback and echo across platforms before adding another audio source.
- **User validation.** Check [annotation readability](TESTING.md#annotation-readability-check), [pasting into real ticket and chat apps](TESTING.md#screenshot-sharing) and [guided reports](TESTING.md#guided-reports).

## Shipped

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
