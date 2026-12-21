# Chrome Web Store — listing & review notes

Working notes to satisfy the [Chrome Web Store program policies](https://support.google.com/chrome/a/answer/2714278) at publication time. Last validated against the codebase: 2026-12-21 (v0.14.1) — permissions unchanged since v0.9.1; the only manifest addition is the web-accessible `camera.html` (see the 2026-12-18 decision; the 2026-12-21 camera fallback adds nothing to the manifest). The current submission pack is [SUBMISSION.md](SUBMISSION.md).

## Single purpose

UsrHelper has one purpose: **capturing deployment feedback** — annotated screenshots and narrated screen recordings saved locally and handed off by email or by copying the report to the clipboard. Every permission below serves that purpose. (Two capture modes, one goal — analogous to Google's accepted "multiple functions, one narrow purpose" examples.)

## Permission justifications (for the review form)

| Permission | Justification |
|---|---|
| `activeTab` | Capture the tab the user is looking at when they click a capture button. |
| `tabs` | Match the active hostname locally to suggest a project. Read the active tab's URL/title to include in the report metadata and detect pages that cannot be captured (`chrome://`). Also used to find the tab being recorded (to show the 3-2-1 countdown there) and to bring the recorder tab back to the front when a recording ends. |
| `downloads` | Save screenshots, recordings, and report `.json` files into the user-chosen subfolder of Downloads. |
| `storage` | Store user settings, project profiles, and local report history. Also holds a transient recording state in `chrome.storage.session` (cleared when the recording ends). |
| `scripting` | Inject the capture helper into already-open tabs right after install/update (the registered content script only loads on new navigations). |
| `<all_urls>` (host) | Required for capabilities that must exist **before or across** user actions and therefore cannot be granted per-click via `activeTab`: (1) the click-path buffer and error context are collected in the seconds *before* the user decides to capture — on-demand injection would arrive too late to have seen them; (2) during a screencast, click ripples and keystroke captions must follow the user across every tab they switch to; (3) the region-selection overlay and full-page scroll capture must work on whatever site the customer is testing, which cannot be known in advance. All processing is local; nothing is transmitted (see privacy policy). |

**Decision (2026-12-21, v0.14.1):** The local history stores a fingerprint of each report’s To and CC lists to detect changes on repeat emails. Missing projects require explicit selection. Privacy switches apply to click and error buffers before a screenshot reaches IndexedDB. Session storage associates an editor tab with its temporary capture for cleanup on close. No new permission or external service is involved.

**Optional tab audio in v0.24.0** starts off for each new recorder. Chrome prompts for screen sharing. The recorder uses [Chrome’s screen sharing controls](https://developer.chrome.com/docs/web-platform/screen-sharing-controls#the_systemaudio_option) to exclude system audio and checks the returned stream. Only a tab with an audio track is accepted when this option is on. Microphone narration is independently selectable. Both sources mix locally into a single audio track without routing the mix back to speakers. Source status goes to the popup through session storage. No new extension permissions or external services are involved.

**Audio source labels in v0.21.0** use the existing recording state in Chrome session storage to show microphone status in the popup. No audio samples or device names are stored there. The recorder requests microphone access separately from screen sharing. Display audio stays off. No new permissions are required.

**Clips without a report in v0.20.0** uses existing storage and downloads permissions. A local index keeps the session ID, start time, clip numbers, requested filenames and download IDs for up to 20 sessions. The popup checks only these IDs and lets the user reveal a completed clip in the file manager. Saving a report or dismissing a session clears its entry. No extra media copies or external requests are involved.

**Temporary screenshot cleanup in v0.19.0** uses the existing tabs and storage permissions. Discard requires confirmation. The optional age limit is off by default and syncs with other settings. Opening the popup or saving a new interval checks local IndexedDB and skips captures referenced by open or pending editor tabs. Current and pending tab URLs are inspected locally to identify extension editor links and discarded after the check. No browsing list is stored or transmitted. Cleanup leaves downloads, recordings and report history alone.

**Screenshot sharing in v0.16.0** uses the existing permission set. The editor previews the rendered PNG and JSON locally. Opaque masks cover image pixels and thumbnails. A per-export switch strips queries and fragments from structured page and error source URLs, including the page URL stored in history. Notes, descriptions, titles and error messages are separate text. After saving, Copy image writes the exported PNG using `navigator.clipboard.write()` on a user click. The import page accepts explicit paste events. It requests no clipboard permission and does not read the clipboard in the background.

**Decision (2026-12-18):** the live camera bubble (v0.12.0) adds **no permission**. The camera picture is shown in an extension frame (`camera.html`) on the page being recorded; the page cannot read it, and nothing leaves the machine except inside the recording the tester saves. `camera.html` is the only web-accessible resource, declared with `use_dynamic_url`, so it is served under a per-session URL. The content script builds the frame's `src` from `chrome.runtime.dynamicId` (Chrome 130+, falling back to the static URL on older versions), so the page sees only the per-session id, not the permanent extension id. The frame uses `allow="camera *"` (not a bare `camera`) because it is redirected to that per-session origin, and a bare `camera` delegates only to the `src` origin; this is safe because the frame only ever holds the extension's own page, and any camera prompt is keyed to the frame's own origin. Before opening the camera the frame asks the background whether its tab hosts the bubble of a running recording, and stays off otherwise, so a page that embeds `camera.html` by itself cannot turn the camera on.

**Decision (2026-12-21):** pages that forbid cameras in embedded frames (Facebook and Instagram send `Permissions-Policy: camera=(self …)`) cannot show the live bubble: the frame detects this with `document.featurePolicy.allowsFeature('camera')` and says so. The recorder panel — an extension page that already holds the camera permission — then opens the camera itself and its compositor worker burns it into the video at the bubble's position, the v0.10 behaviour. The same fallback covers tabs that cannot host the bubble at all (the recorder panel, browser pages). **No new permission**, no manifest change, and no new data flow: the camera picture still goes only into the recording the tester saves. Stripping the page's header with `declarativeNetRequest` was rejected: it needs a new permission and weakens the site's own protection.

**Decision (2026-07-24):** copying a report to the clipboard as Markdown (v0.10.0) adds **no permission**. `navigator.clipboard.writeText()` is called from the extension's own focused pages, where the async Clipboard API needs no grant; the `clipboardWrite` permission covers `document.execCommand` in contexts without a document and is deliberately not declared. The permission set is byte-identical to the published v0.9.1 — verified by diffing the built manifest against the manifest inside `usrhelper-0.9.1-chrome.zip`. The clipboard is only written, never read.

**Decision (2026-12-21, v0.14.0):** The popup chooses a project per capture, after the page loads. The `console.error` wrapper therefore runs on domains configured in any project profile. All lists start empty. This requires no new permissions and sends no additional data off the device. Profile exports include the optional project customer number. The import preview shows it alongside the recipients and domains before the user adds and saves the profile.

**Decision (2026-07-21):** capture of `console.error` is scoped to the domains the user lists in the project profile (empty by default), so the extension does not enter the `console` call path of unrelated sites. Uncaught errors and rejected promises are still observed passively on any page, which leaves no trace in the page. `<all_urls>` itself is unchanged and still needed for the reasons below.

**Decision (2026-07-17):** keep `<all_urls>` and accept the likely in-depth manual review (1–2 weeks). Downgrading to `activeTab`+on-demand injection would silently break the click-path, pre-capture console context, and cross-tab recording overlays — core product value.

## Package checks for v0.50.0

Use [the current submission pack](SUBMISSION.md) for the listing, screenshots, reviewer notes and changelog. Compared with v0.45.0 the manifest keeps the same permissions, host access, commands and web-accessible resources. The package includes English and Polish release notes. The user can select a WebM, send a paused frame to the local editor, create a report from completed clips or open Chrome’s print dialog. Review the destination and browser headers when printing.

## Historical compliance checks (v0.4.2)

- [x] Manifest V3, `background.service_worker`, `action.default_popup`, `host_permissions` separated.
- [x] **No remote code, no `eval`/`new Function`** — verified by grep over sources and the built bundle.
- [x] Icons 16/32/48/96/128 px present in `public/icon/` and emitted into the manifest.
- [x] No `_locales/` directory (custom i18n module) → `default_locale` must stay absent. ✔ consistent.
- [x] Recording uses web APIs (`getDisplayMedia`/`getUserMedia` + WebCodecs) — `tabCapture`/`desktopCapture`/`offscreen` permissions are NOT needed and NOT declared.
- [x] Version consistent: `package.json` 0.4.2 = latest CHANGELOG entry (WXT takes the manifest version from `package.json`).
- [x] Descriptions unified between `package.json` and `wxt.config.ts` (≤132 chars).
- [x] **Privacy policy at a public HTTPS URL:** https://amigouk.github.io/UsrHelper/privacy.html (built from `PRIVACY.md` by `scripts/make-docs-html.mjs`; includes the Limited Use compliance statement).
- [x] No analytics/tracking; no data leaves the machine. Data-usage declaration to tick in the dashboard: *website content* (screenshots, page URL/title, JavaScript errors — `console.error` only on user-configured project domains) — processed locally only, not sold, not transferred, single-purpose only.
- [x] Store assets: five store screenshots 1280×800 in `docs/store-assets/screenshots/` (composed by `scripts/make-store-shots.mjs` from the guide shots in `docs/manual/images/`); promo tile 440×280 in `docs/store-assets/promo-tile-440x280.png`; store icon = `public/icon/128.png`.

## Dashboard submission checklist

1. Developer account: one-time $5 fee, 2-Step Verification enabled, developer email monitored (mail from `chromewebstore-noreply@google.com`, check spam).
2. **Trader / Non-Trader declaration** (EEA consumer law; applies regardless of UK residence). **Decision (2026-07-17): Non-Trader** — the extension is free, attv.uk generates no revenue, there is no registered business behind the distribution, and the purpose is a student portfolio / personal brand. Revisit and switch to Trader if UsrHelper ever promotes paid services, gains a paid tier, or a registered business (self-employed/Ltd) takes over distribution. Non-Trader means no public disclosure of personal contact details; EEA users see a consumer-rights notice; no effect on ranking or review.
3. Package: `npm run zip` → upload `.output/usrhelper-X.Y.Z-chrome.zip` (manifest at zip root, no comments, no sources/`node_modules`).
4. Store listing: title "UsrHelper" (≤75), summary ≤132 chars (no superlatives), detailed description from README features, category **Developer Tools**, language English.
5. Privacy practices tab: single-purpose sentence, permission justifications (table above), data-usage boxes + certifications, privacy policy URL (above).
6. Distribution: consider **Unlisted** for the first submission (same review, no public listing) → switch to Public after real-account testing (triggers re-review). Free.
7. Submit for review; optionally use **deferred publish** (staged submission stays publishable for 30 days, then reverts to draft). Expect >3 days up to ~2–3 weeks due to `<all_urls>`; contact developer support if pending >3 weeks.
8. If rejected: the email carries a "colour + element" violation code (e.g. Purple Potassium = perceived excessive permissions). Fix and resubmit, or file **one** substantiated appeal.
9. Updates: bump version, `npm run zip`, upload; avoid bundling permission changes with big listing changes; avoid Friday submissions. Gradual percentage rollout becomes available above 10k 7-day active users.

## Listing copy (draft)

Enable optional severity, reproducibility and build fields by project. Only field choices sync with the profile.

Pair two annotated PNGs with captions and a single JSON report.

Add optional time markers to a recording report and review labels before sharing.

Save screenshots as separate files or a local ZIP with the rendered PNGs, reviewed JSON and Markdown. In the reader select a local WebM and jump to a recording marker when seeking is supported. Open a saved screenshot ZIP or report JSON offline and copy the summary as Markdown. Choose default exclusions for each project and override them in Preview. Review a changed project before resuming a draft. Disabled answers stay local. Label drafts locally and find them by project and edit time. Save editable drafts locally for 24 hours or seven days. Drafts retain pixels under masks until cleanup.

Search up to 20 reports locally and check each attachment against Chrome downloads. Removing a report from the list keeps its files.

Review metadata locally and exclude reporter details, page title and URL, click history or console errors before saving a report.

**Short description (≤132 chars):**
"Deployment feedback made easy: annotated screenshots and screencasts with voice and camera, saved locally. No accounts, no cloud." (129 chars)

**Category:** Developer Tools · **Language:** English (Polish UI included)

**Support / homepage URL:** `https://attv.uk/projects/usrhelper.html` — carries the public roadmap
(vote on what gets built next) and a problem-report form that accepts screenshots. Pointing the
listing here gives users somewhere to go with a feature request instead of leaving a one-star review.
