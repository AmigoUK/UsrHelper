# Live, draggable camera bubble and a visible recording start

**Date:** 2026-12-18
**Status:** awaiting approval

Two user complaints about the screencast recorder, designed together because
both change what the recorded page shows. They ship as two separate changes;
the order is left to the plan.

## Problem

**1. The camera bubble cannot be moved.** With "Camera bubble" on, the
compositor worker paints the camera into every frame at a fixed spot
(bottom-left, radius 11 % of the shorter side — `drawCameraBubble` in
`entrypoints/compositor-worker.ts`). The tester never sees it while recording;
it appears only in the finished video, often over the very part of the page the
recording was meant to show. Testers want to **see themselves while recording
and drag the bubble to a free spot, live**.

**2. Testers think recording has started when it has not.** After the tester
picks a tab in Chrome's share dialog, Chrome switches to that tab. The 3-2-1
countdown runs in the recorder tab, which is now hidden. The tester sees only
Chrome's "sharing this tab" bar, starts working, and the first seconds are lost
or the tester is unsure whether anything is recorded at all. During recording
nothing outside the hidden recorder tab says so either: the popup still offers
"Record screencast" (the strings `popup.record.inProgress`, `.pause`, `.resume`,
`.stop`, `.paused` exist in `lib/i18n/*.json` but nothing uses them).

## Goals

- The camera bubble is visible on the page being recorded, shows the live
  camera, and can be dragged anywhere at any moment, before and during
  recording. **What the tester sees is what the video shows.**
- The countdown is shown on the page being recorded.
- While recording, the state is visible at all times without switching tabs:
  a blinking red REC badge on the extension icon, and recording controls in the
  popup.

## Non-goals

- Resizing the bubble, other shapes, mirroring options. One size, as today.
- A camera bubble on pages the extension cannot script (`chrome://`, the Chrome
  Web Store, other extensions' pages, the PDF viewer). There the recording
  simply has no bubble.
- On-page recording controls (a pause/stop bar on the page). Considered and
  rejected for now — see Approaches.
- Changing how the recording is started (popup → recorder tab → share dialog).

## Anti-goals

- **Nothing new in the video that the tester did not put there.** The countdown
  and the REC state must not appear in the recording. Only the bubble does, and
  exactly where the tester placed it.
- **No per-site camera prompt.** The tester grants the camera to the extension
  once, not to every site they test.
- **The page never gets the camera.** The camera picture must not be readable
  by the page's own scripts.
- No silent change to the store-compliance documents.

## Constraints

- Manifest V3, WXT 0.20, Preact. No new entry in `permissions`.
- Exposing an extension page to web pages adds `web_accessible_resources` to the
  manifest. That is a data-flow/manifest change: `PRIVACY.md` and
  `docs/STORE_LISTING.md` must describe it (project rule, see `CLAUDE.md`).
- Hidden tabs throttle page timers and rAF (`CLAUDE.md`, "Critical gotchas").
  Anything that must keep ticking for the whole recording — including the badge
  blink — must not depend on a page timer in a hidden tab without proof that it
  survives a full-length (default 30 min cap) recording.
- Pure logic goes in `lib/` with Vitest coverage; every UI string through
  `useT()`/`translate()` with EN and PL keys.

## Approaches

### Camera bubble

| | Approach | Trade-off |
|---|---|---|
| **A — chosen** | The content script injects a small round `<iframe>` of an extension page (`camera.html`) into the recorded page. The iframe calls `getUserMedia` itself under the extension's origin and shows the live camera. The tester drags it. Being part of the page, it is captured by tab, window and screen capture alike, exactly where it is. | Not available on pages the extension cannot script. In window/screen capture the bubble has to follow the tab the tester is working in, with a brief blink on tab switch. Adds `web_accessible_resources`. |
| B | A Document Picture-in-Picture window with the camera, always on top, movable anywhere. | **Not in the video for tab capture**, the most common case. Only screen capture would record it. |
| C | Keep compositing; let the tester drag the bubble over a preview inside the recorder tab. | The tester must switch to the recorder tab to see themselves — fails "see themselves live". |

Chosen by the owner: **A**, because only A keeps the bubble the tester sees
identical to the one in the video in every capture mode; it is also how
established screen recorders with camera do it.

### Recording state

| | Approach | Trade-off |
|---|---|---|
| **1 — chosen** | Countdown overlaid on the recorded page; blinking red **REC** badge on the extension icon; popup shows elapsed time with a pulsing red dot, Pause/Resume and Stop. Nothing of it is in the video. | The persistent indicator is on the toolbar icon, not on the page. |
| 2 | Same plus an on-page bar (red dot, time, pause, stop). | Hardest to miss, but the bar is part of the page, so it **is recorded**, covers content and confuses the viewer. |
| 3 | Countdown plus a 2-second "● Recording" toast on the page. | The toast lands in the first seconds of the video; afterwards nothing reminds the tester. |

Chosen by the owner: **1**, with the addition of a **blinking red dot at REC**.
The camera bubble on the page already signals that something is going on; the
on-page bar can be added later if 1 proves insufficient.

## Design

### Part 1 — Live camera bubble

**Flow**

1. Setup in the recorder tab is unchanged; the "Camera bubble" checkbox decides.
2. The tester picks what to share. If the camera is on, the bubble appears on
   the recorded page **together with the countdown**, so it can be placed before
   frame one. (Before the share dialog the extension does not know which tab
   will be recorded.)
3. The tester drags the bubble at any time. It cannot be dragged off-screen; on
   viewport resize it stays inside the viewport.
4. When recording ends (Stop, limit reached, Chrome's "Stop sharing", recorder
   tab closed), the bubble is removed from every tab and the camera is released.

**Which tab gets the bubble**

- Tab capture (`displaySurface === 'browser'`): the captured tab only, and the
  bubble stays there even if the tester switches tabs (other tabs are not in the
  video).
- Window capture: *(Our call.)* pinned to the captured window — the window
  Chrome focuses right after the share dialog. The bubble follows the active tab
  **within that window only**; focus moving to another window or app does not
  move it.
- Screen capture: *(Our call.)* the active tab of the last focused Chrome
  window; on tab or window switch the bubble moves to the newly active tab (the
  old iframe is removed, the new one starts its camera — a short blink is
  acceptable). Focus moving to a non-Chrome app leaves the bubble where it is.
  On multi-monitor setups a Chrome window on an unrecorded screen can take the
  bubble out of the video; accepted as a known limitation.
- Identifying the captured tab reliably is left to the builder (see below).

**Camera ownership.** Only the iframe opens the camera. The recorder page no
longer requests a camera stream, and the compositor no longer draws a camera
(`cameraReadable`, `pumpCamera`, `drawCameraBubble` go; the timestamp overlay
stays). `composeStreams` is then needed only when the timestamp is on.

**Look.** Same as the burned-in bubble today: a circle with a white ring,
centre-cropped square camera image. Size in CSS pixels, chosen by the builder so
that it roughly matches today's 11 %-of-shorter-side on a typical 1080p tab.
`cursor: grab` / `grabbing` while dragged. Highest z-index, like the existing
overlay container (`2147483646` or above).

**Position memory.** *(Our call.)* The last position is saved in
`chrome.storage.local` as viewport fractions plus the nearest corner, and
reused for the next recording. Default: bottom-left, as today. Pure helpers
(clamp to viewport, fraction ↔ pixels, default position) live in `lib/` with
tests.

**Isolation.** The iframe is cross-origin to the page, so page scripts cannot
read its pixels. The drag handling must not let the page observe the camera; it
may observe the iframe element itself, which is unavoidable and harmless.

**Camera permission.** A spike (2026-12-18, Chromium 1260 via Playwright 1.66,
fake camera, real permission prompts) settled how Chrome treats the iframe:

| Camera granted to | Iframe on site 1 | Iframe on site 2 |
|---|---|---|
| nobody | prompt | prompt |
| the extension origin | **works, no prompt** | **works, no prompt** |
| site 1 only | works | prompt |
| the extension, site 2 sends `Permissions-Policy: camera=()` | works | `NotAllowedError` at once |

So one grant to the extension covers every site. The recorder tab therefore
asks for the camera once at setup when "Camera bubble" is ticked (and releases
it straight away), so the grant exists before any iframe needs it. If the
tester never granted it to the extension, the iframe's own request shows
Chrome's prompt for that site; per the owner, **a one-time prompt per site is
acceptable** in that case — Chrome remembers the answer.

**When the camera cannot start in the iframe** (denied, no device, or the site's
`Permissions-Policy` forbids camera in iframes): *(Our call.)* the bubble shows
a short localized notice for a few seconds and disappears; recording continues
without camera. No fallback to the old burned-in bubble.

**Manifest and store.** `camera.html` (and its script) become
`web_accessible_resources` for `<all_urls>`, with `use_dynamic_url: true` so a
page cannot use the fixed URL to fingerprint the extension. `PRIVACY.md` and
`docs/STORE_LISTING.md` gain: the camera picture is shown in an extension frame
on the page being recorded, is never accessible to that page, and never leaves
the machine except inside the recording the tester saves.

### Part 2 — Visible start and REC state

**Countdown on the page.** After the share dialog, the recorded page (the same
tab that gets the bubble) shows a large centred 3-2-1 with the existing
`recorder.countdown` text. The countdown is removed before `recorder.start()`,
so it is never in the video. The recorder tab keeps its own countdown as today.
If the recorded surface has no scriptable tab (screen capture with a
`chrome://` page active), the countdown appears only in the recorder tab, as now.

**REC badge.** From the moment recording starts until it ends:
- recording: badge text `REC`, blinking once per second between red and a dim
  colour (or empty text) — the "blinking red dot" the owner asked for;
- paused: steady grey `REC`, no blink;
- ended: badge cleared.
The blink must keep its rhythm for the full maximum recording length although
the recorder tab is hidden (see Constraints). *(Our call.)* No `offscreen`
permission: the rhythm comes from a Web Worker clock whose messages drive
`chrome.action` from the recorder tab. If the long hidden-tab check shows the
blink stalling anyway, the badge falls back to a steady red `REC` (the popup
dot still pulses) and the owner is told; that does not block the release. The badge state is also restored
correctly if the service worker restarts mid-recording.

**Popup during recording.** Instead of "Record screencast" the popup shows
`popup.record.inProgress` / `popup.record.paused`, the elapsed time, a pulsing
red dot (grey and still while paused), and buttons Pause/Resume and Stop that
act on the running recording exactly like the recorder tab's buttons. Screenshot
actions stay available. Once stopped, the recorder tab is brought to front so
the tester can describe and save the report.

**State sharing.** The recorder tab remains the owner of the recording. It
publishes `{ phase, paused, elapsedMs, startedAt }` (e.g. in
`chrome.storage.session`, which the overlay state already uses) and accepts
pause/resume/stop commands by message. Exact mechanism left to the builder.

## Testing

- Vitest for every new `lib/` helper (position maths, badge state from
  recording state, popup state mapping).
- E2E (`scripts/e2e.mjs`, fake camera via the existing
  `--use-fake-device-for-media-stream`):
  - bubble iframe appears on the recorded tab during the countdown, is
    draggable, and its new position shows up in the recorded video (sample the
    pixels where it was dropped, like the existing timestamp check);
  - countdown overlay is on the page during the countdown and absent from the
    first frames of the video;
  - badge reads `REC` while recording, grey while paused, empty after stop;
  - popup shows the in-progress state and its Stop ends the recording;
  - bubble and countdown are removed from all tabs after stop.
- Throttling: run `scripts/repro-throttle.mjs` conditions to prove the badge
  blink survives a long hidden recording.

## Left to the builder

- How to identify the captured tab for tab capture (e.g. Capture Handle set by
  the content script and read from the track, falling back to the active tab
  right after the share dialog resolves).
- Drag implementation (inside the iframe with position messages to the content
  script, or a handle in the content script around the iframe).
- Exact bubble size, colours of the dim blink phase, countdown styling.
- Splitting into the two changes and their order.
