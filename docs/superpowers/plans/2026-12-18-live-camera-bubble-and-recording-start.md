# Live Camera Bubble and Visible Recording Start — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the countdown and a blinking REC state where the tester is looking, and replace the burned-in camera bubble with a live, draggable bubble on the recorded page.

**Architecture:** The recorder tab stays the owner of the recording. It publishes a `RecordingState` to `chrome.storage.session`, drives the toolbar badge from a Web Worker clock, and accepts pause/resume/stop from the popup by runtime message. The background resolves which tab is being recorded and relays the countdown and the camera bubble to that tab's content script. The bubble is a cross-origin `<iframe>` of an extension page (`camera.html`) that owns the camera; the content script only positions and drags its wrapper.

**Tech Stack:** TypeScript 5.6 strict, Preact 10, WXT 0.20 (MV3), Vitest 4.1, Playwright 1.66 E2E under `xvfb-run`.

**Spec:** `docs/superpowers/specs/2026-12-18-live-camera-bubble-and-recording-start-design.md` (approved). Read it first; this plan argues from it.

## Global Constraints

- No new entry in manifest `permissions`. The only manifest change is `web_accessible_resources` for `camera.html`, `matches: ['<all_urls>']`, `use_dynamic_url: true`.
- Nothing new in the video except the bubble: the countdown overlay is removed **before** `ClipRecorder.start()`; badge and popup are outside the page.
- The page never gets the camera: only `camera.html` calls `getUserMedia({ video })`; the recorder and the compositor no longer open or draw a camera.
- Every UI string via `useT()`/`translate()` with keys in both `lib/i18n/en.json` and `lib/i18n/pl.json`.
- Pure logic in `lib/` with Vitest tests in `tests/`.
- Anything that must tick through a hidden recorder tab uses a Web Worker clock, never a page timer.
- `PRIVACY.md` and `docs/STORE_LISTING.md` describe the manifest/data-flow change in the same change that introduces it.
- Bubble: one size, white ring, centre-cropped camera, not mirrored, default bottom-left, last position remembered in `chrome.storage.local`.
- Badge: recording → `REC` blinking once per second between red and dim; paused → steady grey `REC`; ended → cleared.
- `npm audit` stays at 0; `npm run compile`, `npm test`, `npm run build` and `xvfb-run -a node scripts/e2e.mjs` pass at the end of every task that touches code.
- Commits: Conventional Commits, author `AmigoUK <lewandowski.tl@gmail.com>` via `git -c user.name=… -c user.email=…` (no global git identity on this machine), trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Delivery order

Two shippable phases, as the spec asks for two changes:

- **Phase A — visible start and REC state** (Tasks 1–5). Fixes the "is it recording?" complaint on its own. Release as v0.11.0.
- **Phase B — live camera bubble** (Tasks 6–10). Release as v0.12.0.

Release steps themselves (version bump, tag, GitHub Release) are not part of this plan; each phase ends with its CHANGELOG `[Unreleased]` entry.

## Review Focus

1. **Share stopped during the countdown** (tester clicks Chrome's "Stop sharing", or the captured tab closes): the recording must not start; countdown overlay, bubble, badge and `recordingState` are all cleared and the recorder returns to setup. → test in Task 5 and Task 10.
2. **Recorder tab closed mid-recording**: badge cleared, bubble removed from every tab, `recordingState` removed. → test in Task 5 (badge) and Task 10 (bubble).
3. **Recorded tab reloads or navigates mid-recording**: the bubble comes back at the saved position. → test in Task 10.
4. **Small or resized viewport**: the bubble shrinks to fit and is never off-screen. → unit tests in Task 6, resize handling in Task 7.
5. **Popup opened on a restricted page while recording** (`chrome://`, Web Store): the in-progress panel with Stop still works; only screenshot buttons are disabled. → test in Task 4.

---

## Phase A — Visible start and REC state

### Task 1: Recording state, badge and time formatting (pure)

**Files:**
- Create: `lib/recordingState.ts`
- Test: `tests/recordingState.test.ts`
- Modify: `entrypoints/recorder/RecorderApp.tsx` (replace local `formatTime` with `formatElapsed`)

**Interfaces:**
- Produces:
  - `export type RecordingPhase = 'countdown' | 'recording' | 'paused';`
  - `export interface RecordingState { phase: RecordingPhase; elapsedMs: number; updatedAt: number; recorderTabId: number }` — `elapsedMs` is the total at `updatedAt` (epoch ms).
  - `export const RECORDING_STATE_KEY = 'recordingState';` (in `chrome.storage.session`)
  - `export const BADGE_RED = '#dc2626'; export const BADGE_DIM = '#7f1d1d'; export const BADGE_GREY = '#6b7280';`
  - `export function badgeFor(state: RecordingState | null, blinkOn: boolean): { text: string; color: string }`
  - `export function elapsedAt(state: RecordingState, now: number): number`
  - `export function formatElapsed(ms: number): string` — `mm:ss`, minutes not capped at 59 (`75:03`).

- [ ] **Step 1: Write the failing tests** in `tests/recordingState.test.ts`:

```ts
const rec = (phase: RecordingPhase, elapsedMs = 0, updatedAt = 1000): RecordingState =>
  ({ phase, elapsedMs, updatedAt, recorderTabId: 7 });

it('blinks red/dim while recording', () => {
  expect(badgeFor(rec('recording'), true)).toEqual({ text: 'REC', color: BADGE_RED });
  expect(badgeFor(rec('recording'), false)).toEqual({ text: 'REC', color: BADGE_DIM });
});
it('is steady grey while paused, whatever the blink phase', () => {
  expect(badgeFor(rec('paused'), true)).toEqual({ text: 'REC', color: BADGE_GREY });
  expect(badgeFor(rec('paused'), false)).toEqual({ text: 'REC', color: BADGE_GREY });
});
it('is empty during the countdown and when idle', () => {
  expect(badgeFor(rec('countdown'), true).text).toBe('');
  expect(badgeFor(null, true).text).toBe('');
});
it('advances elapsed only while recording', () => {
  expect(elapsedAt(rec('recording', 5000, 1000), 4000)).toBe(8000);
  expect(elapsedAt(rec('paused', 5000, 1000), 4000)).toBe(5000);
  expect(elapsedAt(rec('countdown', 0, 1000), 4000)).toBe(0);
});
it('formats mm:ss without capping minutes', () => {
  expect(formatElapsed(0)).toBe('00:00');
  expect(formatElapsed(61_999)).toBe('01:01');
  expect(formatElapsed(75 * 60_000 + 3000)).toBe('75:03');
});
```

- [ ] **Step 2: Run** `npx vitest run tests/recordingState.test.ts` — expected FAIL (module not found).
- [ ] **Step 3: Implement** `lib/recordingState.ts` with the signatures above.
- [ ] **Step 4: Replace** `formatTime` in `RecorderApp.tsx` with `formatElapsed` from the new module (same output).
- [ ] **Step 5: Run** `npx vitest run && npm run compile` — expected all pass.
- [ ] **Step 6: Commit** `feat(recorder): recording state, badge and elapsed-time helpers`.

### Task 2: Capture target resolution and on-page countdown

**Files:**
- Create: `lib/captureTarget.ts`, `tests/captureTarget.test.ts`
- Create: `lib/countdownOverlay.ts` (DOM, content-script side)
- Modify: `lib/messages.ts`, `entrypoints/background.ts`, `entrypoints/content.ts`

**Interfaces:**
- Produces (`lib/captureTarget.ts`, pure):
  - `export type CaptureSurface = 'browser' | 'window' | 'monitor';`
  - `export interface CaptureTarget { surface: CaptureSurface; tabId?: number; windowId?: number }`
  - `export function targetFromActive(surface: CaptureSurface, active: { tabId: number; windowId: number; url?: string } | null, recorderTabId: number): CaptureTarget` — `browser`: `{surface, tabId, windowId}` of the active tab; `window`: `{surface, windowId}` plus `tabId` of the active tab; `monitor`: `{surface}` plus `tabId`/`windowId` of the active tab. In every case `tabId` is omitted when the active tab is the recorder tab or `isRestrictedUrl(url)`.
  - `export function hostTabFor(target: CaptureTarget, active: { tabId: number; windowId: number; url?: string } | null, recorderTabId: number): number | null | 'keep'` — which tab should host page overlays (bubble) now: `browser` → always `'keep'`; `window` → active tab when `active.windowId === target.windowId`, otherwise `'keep'`; `monitor` → active tab; `active === null` (focus left Chrome) → `'keep'`; a recorder or restricted tab → `null` (host nothing).
- Produces (`lib/messages.ts`):
  - `BackgroundMessage` gains `{ type: 'recording:begin'; surface: CaptureSurface; camera: boolean }` → response `{ tabId: number | null }`, `{ type: 'recording:countdown'; n: number; label: string }` → response `{ ok: true }` after the page removed the overlay when `n === 0`, and `{ type: 'recording:end' }`.
  - `ContentMessage` gains `{ type: 'recording:countdown'; n: number; label: string }`.
  - `export const RECORDING_SESSION_KEY = 'recordingSession';` with `export interface RecordingSession { target: CaptureTarget; camera: boolean; recorderTabId: number; hostTabId: number | null }` (stored in `chrome.storage.session`).
- Produces (`lib/countdownOverlay.ts`): `export function showCountdown(n: number, label: string): void`, `export async function hideCountdown(): Promise<void>` — resolves after two `requestAnimationFrame`s so a frame without the overlay has been painted.

- [ ] **Step 1: Write failing tests** `tests/captureTarget.test.ts` covering:
  - `targetFromActive('browser', {tabId: 3, windowId: 1, url: 'https://a.test/'}, 9)` → `{surface: 'browser', tabId: 3, windowId: 1}`;
  - active tab is the recorder (`tabId: 9`) → no `tabId`;
  - active `url: 'chrome://settings'` → no `tabId`;
  - `hostTabFor` for `browser` with a different active tab → `'keep'`;
  - `window` target `windowId: 1`, active in window 2 → `'keep'`, active in window 1 tab 5 → `5`;
  - `monitor`, active tab 5 → `5`; active null → `'keep'`; active is recorder → `null`.
- [ ] **Step 2: Run** `npx vitest run tests/captureTarget.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `lib/captureTarget.ts`.
- [ ] **Step 4: Run** the test — expected PASS.
- [ ] **Step 5: Background handlers** in `entrypoints/background.ts`:
  - `recording:begin` (sender is the recorder tab, `sender.tab.id` = `recorderTabId`): query the active tab of the last focused window; if it is still the recorder tab, wait for the next `chrome.tabs.onActivated` up to 1000 ms (Chrome moves focus to a captured tab/window asynchronously), then re-query. Build the target with `targetFromActive`, store `RecordingSession` with `hostTabId = target.tabId ?? null`, `ensureContentScript(hostTabId)`, respond `{ tabId: hostTabId }`.
  - `recording:countdown`: read the session; if `hostTabId` is set, `sendToTab(hostTabId, …)` and respond after it answers; if not, or the send throws, respond `{ ok: true }` at once.
  - `recording:end`: tell the host tab `recording:countdown n=0` (removes a leftover overlay), clear `RECORDING_SESSION_KEY`, `chrome.action.setBadgeText({ text: '' })`.
  - `chrome.tabs.onRemoved`: if the removed tab is the session's `recorderTabId`, do everything `recording:end` does and also remove `RECORDING_STATE_KEY` and disable overlays (`setRecordingOverlays(false)`).
- [ ] **Step 6: Content handler** in `entrypoints/content.ts`: `recording:countdown` → `n > 0` ? `showCountdown(n, label)` and respond at once : `await hideCountdown()` then respond. Return `true` from the listener for this case (async response).
- [ ] **Step 7: Countdown look** (`lib/countdownOverlay.ts`): container `#usrhelper-countdown`, `position: fixed; inset: 0; pointer-events: none; z-index: 2147483647`, centred box `rgba(15,23,42,.85)`, white digit 120px bold, label 16px below. Replaces its content on each call.
- [ ] **Step 8: Run** `npm run compile && npx vitest run && npm run build` — expected pass.
- [ ] **Step 9: Commit** `feat(recorder): resolve the captured tab and show the countdown on it`.

### Task 3: Recorder publishes state, drives the badge, obeys commands

**Files:**
- Create: `entrypoints/tick-worker.ts`
- Modify: `entrypoints/recorder/RecorderApp.tsx`, `lib/messages.ts`

**Interfaces:**
- Consumes: Task 1 (`RecordingState`, `RECORDING_STATE_KEY`, `badgeFor`), Task 2 (`recording:begin`, `recording:countdown`, `recording:end`, `CaptureSurface`).
- Produces:
  - `entrypoints/tick-worker.ts`: posts `{ type: 'tick' }` every 500 ms after receiving `{ type: 'start' }`, stops on `{ type: 'stop' }`. Built by WXT as `/tick-worker.js` (same pattern as `compositor-worker.ts`).
  - `BackgroundMessage` (also received by the recorder page) gains `{ type: 'recording:command'; command: 'pause' | 'resume' | 'stop' }`.

- [ ] **Step 1: Surface.** In `begin()`, after `getDisplayMedia`, read `display.getVideoTracks()[0].getSettings().displaySurface` (default `'monitor'` if missing) and send `recording:begin { surface, camera: false }` (camera is wired in Task 9).
- [ ] **Step 2: Countdown relay.** In the 3-2-1 loop, send `recording:countdown { n, label: t('recorder.countdown', { n }) }` for n = 3, 2, 1, then `await` `recording:countdown { n: 0, label: '' }` before `recorder.start()`. Write `RecordingState { phase: 'countdown', … }` at loop start.
- [ ] **Step 3: Abort on ended share.** If the display track is `ended` at any point of the countdown (listen for `ended`; set a flag), stop the loop, send `recording:end`, remove `RECORDING_STATE_KEY`, stop streams, return to `setup` (no error card). Today's `ended` → `stopRecording()` is a no-op before the recorder exists; this replaces it for that window.
- [ ] **Step 4: State writes.** On start, on every pause/resume (detect the change in `onTick`'s `isPaused`) and nowhere else, write `RecordingState` with the current `elapsedMs`, `updatedAt: Date.now()`, `recorderTabId` (from `chrome.tabs.getCurrent()`). On finish, abort or unload remove it.
- [ ] **Step 5: Badge.** Start the tick worker on recording start; on each tick flip `blinkOn` once per second (every second tick) and apply `badgeFor(state, blinkOn)` via `chrome.action.setBadgeText` / `setBadgeBackgroundColor`; on pause apply immediately. On finish/abort: terminate the worker and set text `''`.
- [ ] **Step 6: Commands.** `chrome.runtime.onMessage` listener in the recorder: `pause`/`resume` → same as the buttons; `stop` → `stopRecording()`. After the recording ends for any reason, bring the recorder tab and its window to the front (`chrome.tabs.update(id, { active: true })`, `chrome.windows.update(windowId, { focused: true })`).
- [ ] **Step 7: Finish** also sends `recording:end`.
- [ ] **Step 8: Run** `npm run compile && npx vitest run && npm run build` — pass.
- [ ] **Step 9: Commit** `feat(recorder): blinking REC badge, shared recording state and remote commands`.

### Task 4: Popup in-progress panel

**Files:**
- Modify: `entrypoints/popup/PopupApp.tsx`, `lib/i18n/en.json`, `lib/i18n/pl.json`, popup stylesheet used by the popup (pulsing-dot keyframes)

**Interfaces:**
- Consumes: `RecordingState`, `RECORDING_STATE_KEY`, `elapsedAt`, `formatElapsed` (Task 1); `recording:command` (Task 3).

- [ ] **Step 1:** Load `RECORDING_STATE_KEY` from `chrome.storage.session` on mount and follow `chrome.storage.onChanged` (area `session`). Re-render every 500 ms while a state exists.
- [ ] **Step 2:** With state `recording` or `paused`: replace the `🎥 Record screencast` button with a panel — dot (`.rec-dot`: 10px red circle, `@keyframes` opacity 1→0.2, 1 s infinite; grey and still when paused), `t('popup.record.inProgress')` or `t('popup.record.paused')`, `formatElapsed(elapsedAt(state, Date.now()))`, buttons `t('popup.record.pause')`/`t('popup.record.resume')` and `t('popup.record.stop')` sending `recording:command`. Stop also closes the popup. With state `countdown`: panel without buttons, text `t('popup.record.starting')`. The panel is **not** disabled on restricted pages.
- [ ] **Step 3:** Add key `popup.record.starting` — EN `"Recording is about to start…"`, PL `"Nagrywanie zaraz się zacznie…"`. Reuse the existing `popup.record.*` keys otherwise.
- [ ] **Step 4: Run** `npm run compile && npm run build` — pass.
- [ ] **Step 5: Commit** `feat(popup): show the running recording with pause and stop`.

### Task 5: Phase A end-to-end checks, docs, changelog

**Files:**
- Modify: `scripts/e2e.mjs`
- Create: `scripts/e2e-tabcapture.mjs`
- Modify: `CHANGELOG.md`, `docs/manual/USER_GUIDE.en.md`, `docs/manual/USER_GUIDE.pl.md`, `docs/index.html` (recording section: countdown on the page, REC badge, popup controls)

**Interfaces:**
- Consumes: everything from Tasks 1–4; DOM ids `#usrhelper-countdown`.

- [ ] **Step 1: Extend `scripts/e2e.mjs` (screen capture)** in the recorder section:
  - after Start, during the countdown: the service worker reports `chrome.action.getBadgeText({})` = `''`;
  - after the countdown: badge `'REC'`; sample `getBadgeBackgroundColor({})` 6× over 3 s → at least 2 distinct colours;
  - after Pause: colour `[107,114,128,255]` on 3 samples over 1.5 s; after Resume blinking again;
  - open `extUrl('popup.html')` in a tab while recording: shows `Recording in progress…` and a `Stop recording` button; the `Record screencast` button is absent (Review Focus 5: popup as extension tab counts as restricted);
  - after stop: badge `''`, `chrome.storage.session.get('recordingState')` empty.
- [ ] **Step 2: New `scripts/e2e-tabcapture.mjs`**: same launch as `e2e.mjs` but `--auto-select-tab-capture-source-by-title=E2E Capture Page` instead of the desktop flag; serves a page titled `E2E Capture Page` with `body { margin: 0; background: #3366cc }` and nothing else. Checks:
  - start from the recorder; `#usrhelper-countdown` appears on the capture page with a digit;
  - after the countdown it is gone; badge `REC`;
  - Stop via the popup's `Stop recording` → recorder tab becomes the active tab and shows `Recording saved`;
  - first frame of the first clip (`ffmpeg -ss 0 -frames:v 1`): mean colour of a 200×200 centre crop within ±20 of `#3366cc` per channel (no countdown box burned in);
  - **Review Focus 1:** start again, close the capture page during the countdown → recorder back in setup (`Start recording` visible), badge `''`, no `recordingState`;
  - **Review Focus 2:** start again on a fresh capture page, wait for `REC`, close the recorder tab → badge `''` within 2 s.
  - Print the same `N/M checks passed` summary and exit non-zero on failure, like `e2e.mjs`.
- [ ] **Step 3: Run** `npm run build && xvfb-run -a node scripts/e2e.mjs && xvfb-run -a node scripts/e2e-tabcapture.mjs` — all checks pass.
- [ ] **Step 4: Hidden-tab blink check.** Add `BADGE_MINUTES` support to `scripts/repro-throttle.mjs` (throttling flags already removed there): record for that many minutes with the recorder hidden, sample the badge colour every 5 s, report the longest run of identical samples. Run once with `BADGE_MINUTES=6` (intensive throttling starts after 5 min). Pass = no identical run longer than 2 samples. If it fails, apply the spec's fallback (steady `BADGE_RED` while recording, popup dot still pulses) and note it for the owner.
- [ ] **Step 5: Docs.** Manuals and `docs/index.html` (EN+PL) describe: countdown on the recorded page, the blinking REC badge, pausing and stopping from the popup.
- [ ] **Step 6: CHANGELOG** `[Unreleased]` → `### Added` entries for the on-page countdown, the REC badge and the popup controls; `### Fixed`: stopping the share during the countdown no longer leaves the recorder stuck.
- [ ] **Step 7: Commit** `test(e2e): countdown on the page, REC badge, popup controls` and `docs: recording start and REC state` (two commits).

---

## Phase B — Live camera bubble

### Task 6: Bubble geometry (pure)

**Files:**
- Create: `lib/bubblePosition.ts`, `tests/bubblePosition.test.ts`

**Interfaces:**
- Produces:
  - `export interface BubblePosition { fx: number; fy: number }` — the bubble's top-left as a fraction (0–1) of the free space inside the margins. This anchors corners exactly (`fx: 0, fy: 1` stays bottom-left at any size), which is what the spec's "fractions plus nearest corner" is for.
  - `export const BUBBLE_POSITION_KEY = 'cameraBubblePosition';` (`chrome.storage.local`)
  - `export const DEFAULT_BUBBLE_POSITION: BubblePosition = { fx: 0, fy: 1 };`
  - `export const BUBBLE_SIZE = 200; export const BUBBLE_MARGIN = 16;`
  - `export function bubbleSize(vw: number, vh: number): number` — `min(BUBBLE_SIZE, floor(0.4 * min(vw, vh)))`, never below 64.
  - `export function toPixels(pos: BubblePosition, vw: number, vh: number): { left: number; top: number; size: number }`
  - `export function fromPixels(left: number, top: number, vw: number, vh: number): BubblePosition` — clamps into the free space.
  - `export function parsePosition(value: unknown): BubblePosition` — anything malformed → default.

- [ ] **Step 1: Failing tests:**
  - `toPixels(DEFAULT_BUBBLE_POSITION, 1280, 800)` → `{ left: 16, top: 800 - 16 - 200, size: 200 }`;
  - `toPixels({ fx: 1, fy: 0 }, 1280, 800)` → `{ left: 1280 - 16 - 200, top: 16, size: 200 }`;
  - round trip: `fromPixels(toPixels(p).left, toPixels(p).top)` ≈ `p` for `{fx: .3, fy: .7}`;
  - `fromPixels(-500, 5000, 1280, 800)` → `{ fx: 0, fy: 1 }` (dragged off-screen clamps);
  - small viewport (Review Focus 4): `bubbleSize(300, 200)` = 80; `toPixels({fx:1, fy:1}, 300, 200)` keeps `left + size <= 300 - 16` and `top + size <= 200 - 16`;
  - `parsePosition({ fx: 'a' })`, `parsePosition(null)`, `parsePosition({ fx: 2, fy: -1 })` → default / clamped `{1, 0}`.
- [ ] **Step 2: Run** `npx vitest run tests/bubblePosition.test.ts` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(camera): bubble geometry helpers`.

### Task 7: Camera page, manifest entry, on-page bubble

**Files:**
- Create: `entrypoints/camera/index.html`, `entrypoints/camera/main.ts`
- Create: `lib/cameraBubble.ts` (DOM, content-script side)
- Modify: `wxt.config.ts`, `lib/messages.ts`, `entrypoints/content.ts`, `lib/i18n/en.json`, `lib/i18n/pl.json`
- Modify: `PRIVACY.md`, `docs/STORE_LISTING.md` (same commit as the manifest change)

**Interfaces:**
- Consumes: Task 6.
- Produces:
  - `ContentMessage` gains `{ type: 'recording:bubble'; show: boolean }`.
  - `BackgroundMessage` gains `{ type: 'camera:failed' }` (sent by `camera.html`; `sender.tab.id` is the host tab).
  - `lib/cameraBubble.ts`: `export async function showCameraBubble(): Promise<void>` (idempotent), `export function hideCameraBubble(): void`, DOM id `usrhelper-camera-bubble`.

- [ ] **Step 1: Camera page.** `camera.html`: full-size `<video autoplay muted playsinline>` with `object-fit: cover`, transparent background, no Preact. `main.ts`: `await loadLanguage()`, `getUserMedia({ video: { width: 640, height: 480 } })` into the video. On error show `translate('camera.unavailable')` centred (12px, white on `rgba(15,23,42,.85)`) for 4 s, then `chrome.runtime.sendMessage({ type: 'camera:failed' })`. Keys: `camera.unavailable` — EN `"Camera unavailable on this page"`, PL `"Kamera niedostępna na tej stronie"`.
- [ ] **Step 2: Manifest** in `wxt.config.ts`: `web_accessible_resources: [{ resources: ['camera.html'], matches: ['<all_urls>'], use_dynamic_url: true }]`. Run `npm run build` and confirm with `jq .web_accessible_resources .output/chrome-mv3/manifest.json` and `jq .permissions` (unchanged list).
- [ ] **Step 3: Bubble DOM** (`lib/cameraBubble.ts`): wrapper `div#usrhelper-camera-bubble`, `position: fixed`, round (`border-radius: 50%`, `overflow: hidden`), `border: 4px solid #fff`, `box-shadow: 0 2px 12px rgba(0,0,0,.35)`, `z-index: 2147483647`, `cursor: grab`. Child `<iframe src={chrome.runtime.getURL('/camera.html')} allow="camera">` filling it with `pointer-events: none`, so the wrapper receives the pointer. Position from `parsePosition(stored)` via `toPixels`. Drag with pointer events + `setPointerCapture` (`cursor: grabbing` while dragging); on pointerup save `fromPixels(...)` to `BUBBLE_POSITION_KEY`. On `window` `resize`, re-apply `toPixels` from the saved fractions.
- [ ] **Step 4: Content handler**: `recording:bubble` → show/hide. On load, extend the existing `recording:queryOverlay` reply with `bubble: boolean` (Task 8 fills it) and show the bubble when true (Review Focus 3: reload brings it back).
- [ ] **Step 5: Verify the dynamic URL loads.** Build, load the extension with `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream` in a throwaway Playwright snippet (or the Task 10 script once written), call `showCameraBubble()` via a `recording:bubble` message: the iframe's `video.readyState >= 2` within 5 s. If `use_dynamic_url` breaks the load, stop and report — do not silently drop the flag.
- [ ] **Step 6: Store documents.** `PRIVACY.md` and `docs/STORE_LISTING.md`: the camera picture is shown in an extension frame on the page being recorded; the page cannot read it; nothing leaves the machine except inside the recording the tester saves; `camera.html` is the only web-accessible resource, served under a per-session URL.
- [ ] **Step 7: Run** `npm run compile && npx vitest run && npm run build` — pass.
- [ ] **Step 8: Commit** `feat(camera): live camera bubble page and draggable on-page frame`.

### Task 8: Background places the bubble and follows the tester

**Files:**
- Modify: `entrypoints/background.ts`

**Interfaces:**
- Consumes: `RecordingSession`, `hostTabFor` (Task 2), `recording:bubble`, `camera:failed` (Task 7).

- [ ] **Step 1:** `recording:begin` with `camera: true` → after storing the session, send `recording:bubble { show: true }` to `hostTabId` (if any). The bubble therefore appears together with the countdown.
- [ ] **Step 2: Follow.** Top-level listeners `chrome.tabs.onActivated` and `chrome.windows.onFocusChanged` (`WINDOW_ID_NONE` → active `null`): if a session with `camera: true` exists, compute `hostTabFor(session.target, active, session.recorderTabId)`; on a number different from `hostTabId`, hide on the old host, `ensureContentScript` + show on the new one, store it; on `null`, hide and store `null`; on `'keep'`, do nothing.
- [ ] **Step 3: Reload.** `recording:queryOverlay` reply gains `bubble: session?.camera === true && sender.tab?.id === session.hostTabId`.
- [ ] **Step 4: Failure.** `camera:failed` from the host tab → `recording:bubble { show: false }` to that tab only.
- [ ] **Step 5: End.** `recording:end` and recorder-tab `onRemoved` also send `recording:bubble { show: false }` to every http(s) tab (same broadcast as `setRecordingOverlays`).
- [ ] **Step 6: Run** `npm run compile && npm run build` — pass.
- [ ] **Step 7: Commit** `feat(camera): place the bubble on the recorded tab and follow tab switches`.

### Task 9: Recorder hands the camera to the bubble

**Files:**
- Modify: `entrypoints/recorder/RecorderApp.tsx`, `lib/recording.ts`, `entrypoints/compositor-worker.ts`, `lib/i18n/en.json`, `lib/i18n/pl.json`

**Interfaces:**
- Consumes: `recording:begin { camera }` (Task 2/8).
- Produces: `composeStreams(display, audioTracks, { timestamp: boolean })` — `cameraStream` removed from `CompositeOptions`.

- [ ] **Step 1: Grant once.** When "Camera bubble" is on at load or gets ticked: `getUserMedia({ video: true })`, stop all tracks at once. On failure show hint `t('recorder.camera.denied')` — EN `"Camera access denied — the bubble will ask on each page instead."`, PL `"Brak dostępu do kamery — kółko zapyta o zgodę na każdej stronie."` — and keep the checkbox on (spec: a per-site prompt is acceptable).
- [ ] **Step 2:** `begin()` no longer opens a camera; sends `recording:begin { surface, camera: cameraOn }`; compose only when `settings.showTimestampOverlay`.
- [ ] **Step 3:** Remove `cameraStream`/`cameraReadable` from `lib/recording.ts`, and `latestCamera`, `pumpCamera`, `drawCameraBubble` from `compositor-worker.ts`. Remove `streamsRef.current.camera`.
- [ ] **Step 4: Run** `npm run compile && npx vitest run && npm run build && xvfb-run -a node scripts/e2e.mjs` — pass (timestamp check unchanged).
- [ ] **Step 5: Commit** `refactor(recorder): the bubble owns the camera; stop burning it into frames`.

### Task 10: Phase B end-to-end checks, docs, changelog

**Files:**
- Modify: `scripts/e2e.mjs`, `scripts/e2e-tabcapture.mjs`
- Modify: `CHANGELOG.md`, `docs/manual/USER_GUIDE.en.md`, `docs/manual/USER_GUIDE.pl.md`, `docs/index.html`

- [ ] **Step 1: `e2e.mjs` (screen capture, follow):** tick "Camera bubble" before Start. While the recorder tab is active: no `#usrhelper-camera-bubble` on the site tab. After `site.bringToFront()`: bubble present within 2 s and its iframe's video `readyState >= 2`. After the recording: bubble gone from the site tab.
- [ ] **Step 2: `e2e-tabcapture.mjs` (WYSIWYG):** tick "Camera bubble"; during the countdown the bubble is on the capture page at the default spot (`left == 16`, `bottom == 16`); drag it by its centre to (1000, 150); `chrome.storage.local` holds a `cameraBubblePosition` with `fx > 0.8`, `fy < 0.2`. After 3 s stop. Last frame of the clip: mean colour of a 100×100 crop centred on the dropped bubble's centre differs from `#3366cc` by > 40 on at least one channel; a 100×100 crop at the default spot (centre `116, viewportHeight - 116`) is within ±20 of `#3366cc`.
- [ ] **Step 3: Review Focus 3:** in a second recording, reload the capture page mid-recording → bubble back within 3 s at the saved position (`|left - savedLeft| <= 2`).
- [ ] **Step 4: Review Focus 1 and 2 with the bubble:** the existing abort and recorder-closed scenarios also assert no `#usrhelper-camera-bubble` remains.
- [ ] **Step 5: Run** `npm run build && xvfb-run -a node scripts/e2e.mjs && xvfb-run -a node scripts/e2e-tabcapture.mjs` — all pass.
- [ ] **Step 6: Docs.** Manuals and `docs/index.html` (EN+PL): the bubble shows live on the page, can be dragged before and during recording, remembers its place, is missing on browser-internal pages; drop "burned-in … camera bubble" wording in the files table. Screenshots are not regenerated in this task (`recorder-setup.png` still matches the setup screen).
- [ ] **Step 7: CHANGELOG** `[Unreleased]` → `### Changed`: live draggable camera bubble replaces the burned-in one; `### Security`/privacy note: `camera.html` web-accessible under a dynamic URL, no new permission.
- [ ] **Step 8: Commit** `test(e2e): live camera bubble, drag and reload` and `docs: live camera bubble` (two commits).
