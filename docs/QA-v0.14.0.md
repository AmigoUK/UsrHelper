# UsrHelper v0.14.0 verification — 2026-12-21

> **Follow-up in v0.14.1.** The three issues below were corrected. All 26 expanded resilience checks passed against the extracted ZIP, including delayed downloads, interrupted writes, deleted profiles, changed CC and disabled context. The remainder of this report documents v0.14.0.

**Decision: prioritize recording integrity before the next feature release.** An immediate save during a slow video download produced an incomplete report. The video itself finished downloading. Two other behaviors deserve product decisions before wider deployment.

## Evidence and scope

Tested [v0.14.0](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.14.0), commit `500a835`. The downloaded ZIP matched the local release byte for byte. Its extracted contents matched the build directory used for the main and tab tests. The resilience suite ran against the extracted release itself.

- ZIP SHA-256: `b214d16a8b721c6ac1d96995eb7bda1de5120ea9387b9d2377cd0fbaed6b75d4`.
- Linux, Node 25.6.0, Playwright Chromium 161.0.8219.4, Xvfb, clean profiles, synthetic pages, virtual camera and microphone. No messages sent. The history test intercepts the new-tab call.
- TypeScript passed. npm audit reported zero known dependency vulnerabilities at test time. Neither verifies privacy or data integrity.

| Suite | Passed | Coverage |
|---|---:|---|
| Vitest | 197/197 | Profile matching, draft comparison, annotation geometry, metadata, download events, recording state |
| Chromium, main | 96/96 | Three screenshot modes, editor, exports, settings, profiles, camera fallback and clip split |
| Chromium, tab | 28/28 | Countdown, live camera, drag, reload, stop and cleanup |
| [Resilience](../scripts/e2e-resilience.mjs) | 10/15 | Injected failures, legacy data, storage boundaries and earliest possible save |

A combined rerun of the release command was terminated during the last stage (SIGTERM). Running the resilience suite separately against the rebuild reproduced the same 10/15 result as the released ZIP. The table uses completed runs only.

The five failing assertions represent **three separate behaviors**. R1/R2 reproduce a defect. P1/P2 and H1 test proposed safeguards beyond the current export filter and documented fallback. Do not count them as five independent production bugs.

## Reproduction and decisions

### R1 and R2 · Missing recording attachment in JSON and history

1. Start a screen recording. Delay the video download request by two seconds, leaving JSON downloads untouched.
2. Stop after the countdown and at least one second of video. Click Save as soon as it becomes enabled.
3. Wait until both downloads complete. The JSON contained `files: []`. History listed only JSON. The video existed separately. The normal, slower two-clip test listed both clips.

[RecorderApp](../entrypoints/recorder/RecorderApp.tsx#L415) launches each save independently. [Finalization](../entrypoints/recorder/RecorderApp.tsx#L477) waits 300 ms and then enables report actions. The existing download helper already waits for completion, but finalization does not await those promises.

**Until fixed:** wait until all clip names appear before saving, copying or preparing email. Check the files in Downloads. **Exit test:** track pending saves by clip index, disable all three actions while writes are pending, and stop the camera immediately. On interruption, show the failed clip with retry. Test 0, 300 and 2,000 ms delays, reverse completion order, stop on limit, and cancellation. Never advertise a failed clip as saved.

### P1 and P2 · Disabled context still available locally

1. Turn off click path and console error capture. On a synthetic page click once and trigger a JavaScript error. Capture the visible area.
2. Read the capture record and inspect the editor. One click and one error were in IndexedDB. The Add click path control was visible. The test did not click it.
3. Close without saving. The original was still present 500 ms later. This single observation does not establish a retention duration.
4. Take a second capture and use Save + Copy with clipboard access refused. The manual fallback was available. The downloaded screenshot JSON contained empty context arrays. The second original was removed after a successful save.

[Background storage](../entrypoints/background.ts#L411) precedes [export filtering](../entrypoints/editor/EditorApp.tsx#L484). **Exit test:** exclude disabled data before persistence and suppress the editor action. Verify the allowed case too. Define a separate expiration policy for abandoned originals, protecting open editors and reloads. For now, avoid capturing sensitive pages when even local temporary copies are unacceptable.

### H1 · Deleted project silently falls back to another recipient

Create a history record for deleted project A. Set project B as the default with a distinct address. Click Email again. [HistoryList](../entrypoints/popup/HistoryList.tsx#L9) prepared one draft for B. No message was sent. This follows the current default rule but can lead to disclosure if someone sends without reviewing.

**Until changed:** review To and CC, especially for older reports. **Exit test:** ask for a project when the old one is gone. Show recipient changes before composing. Keep one click when the original profile and recipients still match. Include historical entries without an ID and entries with changed CC.

## Additional passing cases

S1–S5 verify a refused settings write, retry, clearing an override on an older profile, malformed JSON and a future profile version. C1 verifies manual Markdown fallback. P3–P4 cover the downloaded report and successful cleanup. M1–M2 cover microphone denial and retry after cancelling the source picker. Failures are simulated in the extension test pages, without changing the shipped package.

## Still manual

The [checklist](TESTING.md) covers real hardware, file manager, email client and browser interactions. Before rollout, exercise a real Chrome upgrade from 0.13, a managed profile with restricted downloads, a low-space device, Windows/macOS/Linux, 125% and 200% scaling, a long recording, and recovery after browser restart. Use synthetic data and a test mailbox. Record OS, Chrome version, source, language, build, result and redacted evidence for each run.
