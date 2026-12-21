# UsrHelper product roadmap proposal

Research snapshot · 21 December 2026 · baseline [v0.14.0](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.14.0)

**The three fixes in 0.14.1 have shipped. Version 0.15.0 adds project styles and more readable annotations. Version 0.16.0 adds opaque redaction, export preview, URL filtering and PNG copying. Version 0.17.0 adds optional project templates for bug reports. Version 0.18.0 adds an opt-in [alignment prototype](TESTING.md#alignment-pilot). Version 0.19.0 adds explicit screenshot discard and optional cleanup of abandoned originals. Version 0.20.0 adds [Clips without a report](TESTING.md#clips-without-a-report) for interrupted recordings. Version 0.21.0 clarifies microphone-only audio and allows video-only recording while access is pending. Recipient readability, external paste testing and the [guided report comparison](TESTING.md#guided-reports) are pending.** Keep creation local, preserve the fast path for a single project and avoid a mandatory account. Versions 0.22–0.24 were approved on 21 December 2026. See the [release queue](BACKLOG.md).

## What users actually asked for

The [project vote](https://attv.uk/projects/usrhelper.html#roadmap) and [live counters](https://attv.uk/vote-api.php) agreed at the time of research. Each idea accepts one vote every 24 hours, so these are five voting events, with no count of distinct voters.

| Public idea | Votes | What is still missing |
|---|---:|---|
| Font choice for annotations | 3 | Independent label and step size, typeface, contrast outline, per-project preference |
| Line styles | 1 | Dashed and dotted strokes for arrows and shapes. The [editor](../entrypoints/editor/EditorApp.tsx#L649) already has colors and stroke width. |
| Alignment | 1 | Optional guides while dragging. Aligning groups also requires multiple selection. |

The [Chrome Web Store reviews](https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic/reviews?hl=en) showed three ratings and an English review praising simplicity. [GitHub issues](https://github.com/AmigoUK/UsrHelper/issues) had no open requests. These sources do not demonstrate demand for an expanded toolbar. Feedback already addressed in 0.14 includes explicit settings save, profile tabs and project-specific customer numbers. Ask existing users whether those changes worked for them before redesigning the settings again.

## Release sequence

Effort is relative and includes localization and tests. Small means one bounded interaction, medium crosses several components, large changes storage, media handling or the editor selection model. Each stage can ship independently.

| Stage | Outcome and smallest useful change | Effort | Evidence and exit criteria |
|---|---|---|---|
| 0.14.1 · integrity | Wait for every clip to finish. Surface failures, allow retry and keep the original ordering. | M | [R1/R2](QA-v0.14.0.md). Immediate Save, Email and Copy must each list every successful clip once, even after a slow write. |
| 0.14.1 · recipients | Require project selection if a history entry points to a deleted project. Show To and CC before handing ambiguous drafts to the mail app. | S–M | H1. A report from A must never silently address B. Retain one click for an unchanged profile. Older entries require review too. |
| 0.14.1 · local data | Apply tracking choices before storing the screenshot and hide disabled click stamps. Explain the limits of pixelation in the guides. | M | P1–P4. Inspect the stored record, editor and exports with both switches on and off. Preserve the enabled workflow. |
| 0.15 · readable evidence | Separate text and step size from line width. Offer a contrast outline and a small set of local fonts. Add optional per-project styles without writing to settings on each stroke. | M | Top public request. At least 9 of 10 labels readable by a recipient at normal ticket size on mixed backgrounds. Check Polish glyphs, crop, undo and PNG rendering. |
| 0.15 · lines | Add solid, dashed and dotted presets to relevant tools. Preserve existing solid defaults. | S | One vote. A user can distinguish two regions without relying on color. Preview matches export and undo restores the previous style. |
| 0.16 · controlled sharing | Add opaque redaction and an export preview covering the rendered image and report fields. Offer a way to omit URL queries and fragments. | M–L | Adjacent-tool evidence below. Two different synthetic secrets covered by the same rectangle must yield identical pixels inside it in PNG and thumbnail. Verify metadata separately. |
| 0.16 · paste evidence | Offer Copy image after Save while retaining Markdown. Use the final rendered PNG and preserve saved files on refusal. | M | Validate in two real ticket editors and one chat client. No raw screenshot reaches the clipboard. Require no new permission without a separate review. |
| 0.17 · guided reports | Let users opt into a project template with Steps, Expected and Actual. Start with a preset for the existing description field. | S | Use the [sample report](https://attv.uk/projects/usrhelper.html#sample-report) as a baseline. Compare completeness and writing time against free text. Keep free text available. |
| 0.18 · opt-in prototype | Show edge and center guides while dragging. Hold Shift to bypass snapping. Consider multi-select only if guides prove insufficient. | M then L | One vote. Compare time and accidental snaps on five multi-marker screenshots. Do not change dragging defaults until validated. |
| 0.19 · temporary screenshots | Confirm Discard and optionally expire abandoned originals. Start off and offer 24 hours, 7 days or 30 days from capture. | M | Preserve active, duplicated and reloaded editors. Test a browser restart, cancellation, explicit save, history and downloads. |
| 0.20 · recording recovery prototype | List completed clips from sessions closed before a report was saved. Reveal existing files or dismiss the session locally. | M | Check interrupted multi-clip recording, retry, browser restart, deleted files and normal report completion. |
| 0.21 · audio sources | Explain microphone-only capture before recording and show microphone status in the recorder and popup. Allow video-only capture while permission is pending. | S | Verify denial, late permission, mute, disconnect and audio tracks in exported WebM files. Keep tab and system audio off. |
| 0.22 · multi-selection | Move and align selected annotations as a group. | M | Test undo and export. Keep privacy masks out of groups. |
| 0.23 · marker spacing | Distribute selected numbered markers in rows or columns. | S | Verify fixed endpoints, numbering and undo. |
| 0.24 · tab audio | Offer opt-in tab sound with or without narration. | L | Check missing audio, permissions, separate sources and mixed recordings. |

## Why these experiments

These are examples from other products and QA teams, **not votes from UsrHelper users**.

- **Data removal.** [Flameshot #3323](https://github.com/flameshot-org/flameshot/issues/3323) reports text remaining readable after blur. [Flameshot #3289](https://github.com/flameshot-org/flameshot/issues/3289) discusses inference from pixelation. These are different implementations. Test with synthetic data and avoid promising secrecy from a mosaic. [Marker.io](https://help.marker.io/en/articles/12383990-data-privacy-security-overview) describes expiry for unsubmitted replay data. For UsrHelper, prototype explicit Discard and expiration of abandoned originals without deleting open work, including after a reload. Decide the lifetime with users.
- **Handoff.** [Flameshot #4120](https://github.com/flameshot-org/flameshot/issues/4120) describes the friction of choosing between saving and copying. The current UsrHelper copy command sends Markdown. Check how often users then locate the PNG manually.
- **Report quality.** [QA practitioners](https://www.reddit.com/r/QualityAssurance/comments/1m29zmd/what_makes_a_bug_report_actually_useful_for_your/) cite steps, expected behavior and actual results. Existing templates make a preset cheaper to evaluate than a required form.
- **Recording recovery.** A [Screenity user](https://github.com/alyssaxuu/screenity/issues/220) recovered a recording after finalization stalled. After R1/R2, prototype a local list of completed clip names for interrupted sessions. Avoid retaining raw video indefinitely. Test a browser restart and explicitly deleted files.
- **Audio.** [Screenity #144](https://github.com/alyssaxuu/screenity/issues/144) illustrates confusion between microphone and computer sound. UsrHelper currently requests no display audio. Test clearer source labels first. Investigate optional tab audio only after confirming a use case and testing permission, feedback and echo across platforms.

## Decision rules and user research

1. **Before adding features**, require all release checks to pass, including [the resilience suite](TESTING.md). Add an interrupted multi-clip case, recipient changes, stale drafts and permission refusal to the regression set as their handling is implemented.
2. **Recruit five testers** for a small pilot, including two who switch between clients. Ask them to show how they filed their last report using dummy data. Record the point where they leave the extension and why. Do not collect production screenshots or add telemetry.
3. **Compare two versions** in alternating order. Have each tester label a light and a dark page, redact a fake identifier, paste evidence into a ticket and reopen a report after a profile change. Have a different person read the labels and reproduce the bug.
4. **Adopt or stop.** Propose a preset if at least three testers use it without prompting and median completion time does not increase. Require zero misaddressed drafts and zero exposed test secrets for the tested cases. If failed, revise the interaction before adding more controls. This pilot guides a decision and does not estimate market share.
5. **Revisit priorities** after the pilot and another snapshot of the public vote. Ask whether users prefer image copy, more consistent labels or guided reporting. Defer cloud storage, always-on replay, network payload collection and direct tracker credentials until a concrete unmet need justifies their privacy and maintenance costs.
