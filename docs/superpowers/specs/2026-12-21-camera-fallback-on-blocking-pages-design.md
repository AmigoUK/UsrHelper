# Camera fallback on pages that block the bubble (v0.13.0)

## Problem

Since v0.12.0 the camera is a live bubble: an extension frame (`camera.html`) on
the recorded page. Facebook and Instagram send
`Permissions-Policy: camera=(self "https://www.fbsbx.com")`. Chrome applies the
top page's policy to every frame in it, and an `allow` attribute can only narrow it,
so `getUserMedia` fails in the bubble and the recording has no camera. Browser pages
and the recorder panel never had a bubble either.

## Decision

1. **Say why.** Before opening the camera the frame checks
   `document.featurePolicy.allowsFeature('camera')`. When it is false, the bubble shows
   "This site blocks the camera here. It is still in your recording, burned into the
   video." and hides after 4 s, as other failures already did.
2. **Burn the camera in where no page shows it.** The session in
   `chrome.storage.session` gains `cameraBlocked`. The frame reports `camera:status`
   (live or not) and the background stores it, but only for the current host tab. A
   new host starts out unblocked. An unreachable host (no content script) counts as
   blocked. `burnsCamera(session)` is true when the camera is on and either no tab
   hosts the bubble (`hostTabId === null`) or the host is blocked.
   The recorder watches the session. While `burnsCamera` holds, it opens the camera
   itself, from the extension origin that already holds the permission. The
   compositor worker draws it as a circle at the bubble's stored position
   (`frameBubbleRect`). With the camera on, the compositor runs even without the
   timestamp overlay.
3. **Corner setting.** Settings → "Camera bubble position" writes the same
   `cameraBubblePosition` (in `chrome.storage.local`) that dragging writes. It
   shows "Where you last dragged it" when the stored position is not a corner. The
   burned-in camera uses the same position.

## Constraints learned

- **Never cancel a `MediaStreamTrackProcessor` stream for the camera.** In Chrome,
  cancelling it stalls the device for every other consumer, including the bubble on
  another page: the track stays `live`, but no frames arrive. The worker reads the
  camera stream until the recording ends and only toggles drawing.
- **A tab that becomes active while blank** (a new tab) cannot host the bubble.
  `tabs.onUpdated` for the focused active tab now re-runs `follow`, so the bubble
  appears once the tab loads a page. This was a v0.12 bug that the new e2e test
  exposed.

## Rejected

- **Stripping the page's header with `declarativeNetRequest`.** It needs a new
  permission and weakens the site's protection for the user.
- **Drawing camera frames into a page canvas.** Page scripts could then read the
  picture.

## Permissions and privacy

No manifest change and no new permission. The camera picture still goes only into
the recording the tester saves. PRIVACY.md and docs/STORE_LISTING.md say so.
