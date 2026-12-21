/**
 * E2E for the recording start flow with a TAB capture (the countdown is shown on
 * the captured page, the badge blinks, the popup stops the recording) and for the
 * live camera bubble (dragged on the page, seen in the video where it was dropped,
 * back after a reload, gone after every way a recording ends).
 *
 *   npm run build && xvfb-run -a node scripts/e2e-tabcapture.mjs
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { rmSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXT_PATH = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const PORT = Number(process.env.USRHELPER_TEST_PORT || 8124);
const WORK = mkdtempSync(join(tmpdir(), `usrhelper-e2e-tab-`));
const DOWNLOADS = join(WORK, 'downloads');
mkdirSync(DOWNLOADS, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const PAGE = `<!doctype html><html><head><title>E2E Capture Page</title>
<style>body { margin: 0; background: #3366cc }</style></head><body></body></html>`;
const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html');
  res.end(PAGE);
});
let context;
try {
await new Promise((resolve, reject) => server.once('error', reject).listen(PORT, resolve));

// A fake camera, but NOT --use-fake-ui-for-media-stream: with that flag Chrome
// stops honouring --auto-select-tab-capture-source-by-title. Without the fake
// UI, grant access to both fake devices in this disposable profile so the
// unattended test never waits for a microphone or camera decision.
const PROFILE = join(WORK, 'profile');
const launch = () =>
  chromium.launchPersistentContext(PROFILE, {
    headless: false,
    viewport: { width: 1280, height: 800 },
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--auto-select-tab-capture-source-by-title=E2E Capture Page',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox',
      '--disable-gpu',
    ],
  });
const workerOf = async (ctx) => ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));

context = await launch();
const EXT_ID = new URL((await workerOf(context)).url()).host;
await context.close();
const prefsFile = join(PROFILE, 'Default', 'Preferences');
const prefs = JSON.parse(readFileSync(prefsFile, 'utf8'));
prefs.profile ??= {};
prefs.profile.content_settings ??= {};
prefs.profile.content_settings.exceptions ??= {};
const allow = { [`chrome-extension://${EXT_ID}/,*`]: { setting: 1 } };
prefs.profile.content_settings.exceptions.media_stream_camera = allow;
prefs.profile.content_settings.exceptions.media_stream_mic = allow;
writeFileSync(prefsFile, JSON.stringify(prefs));
context = await launch();
const sw = await workerOf(context);
console.log(`Extension loaded: ${EXT_ID}\n`);
const cdp = await context.browser()?.newBrowserCDPSession?.();
if (cdp) await cdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: DOWNLOADS, eventsEnabled: false }).catch(() => {});

const extUrl = (p) => `chrome-extension://${EXT_ID}/${p}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(condition, what, timeoutMs = 10000) {
  const start = Date.now();
  for (;;) {
    if (await condition()) return true;
    if (Date.now() - start > timeoutMs) {
      console.log(`  … timed out waiting for ${what}`);
      return false;
    }
    await sleep(100);
  }
}
const badgeText = () => sw.evaluate(() => chrome.action.getBadgeText({}));
const recState = () => sw.evaluate(() => chrome.storage.session.get('recordingState').then((v) => v.recordingState ?? null));
const completedDownloads = () =>
  sw.evaluate(
    () =>
      new Promise((r) =>
        chrome.downloads.search({ orderBy: ['-startTime'], limit: 50 }, (items) =>
          r(items.filter((d) => d.state === 'complete').map((d) => ({ id: d.id, mime: d.mime, filename: d.filename }))),
        ),
      ),
  );

async function openCapturePage() {
  const page = await context.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.bringToFront();
  return page;
}
async function openRecorder({ camera = true } = {}) {
  const recorder = await context.newPage();
  await recorder.goto(extUrl('recorder.html'));
  await recorder.waitForSelector('button:has-text("Start recording")');
  const box = recorder.locator('label:has-text("Camera bubble") input');
  if (camera) await box.check();
  else await box.uncheck();
  await recorder.waitForTimeout(500);
  return recorder;
}
const BUBBLE = '#usrhelper-camera-bubble';
/** The bubble's box on the page (CSS px) plus the viewport, or null when absent. */
const bubbleBox = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('usrhelper-camera-bubble');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, vw: window.innerWidth, vh: window.innerHeight };
  });
/** State of the camera <video> inside the bubble's iframe (camera.html). */
async function bubbleVideo(page) {
  for (const frame of page.frames()) {
    if (!frame.url().includes('/camera.html')) continue;
    return frame
      .evaluate(() => {
        const v = document.getElementById('cam');
        return { readyState: v?.readyState ?? -1, width: v?.videoWidth ?? 0, notice: document.getElementById('msg')?.textContent ?? '' };
      })
      .catch(() => null);
  }
  return null;
}
/** Every open http(s) tab that still holds a bubble. */
async function tabsWithBubble() {
  const out = [];
  for (const page of context.pages()) {
    if (!/^https?:/.test(page.url())) continue;
    if (await page.evaluate(() => !!document.getElementById('usrhelper-camera-bubble')).catch(() => false)) out.push(page.url());
  }
  return out;
}
/** Mean 8-bit RGB of a w×h crop centred on (cx, cy) of a PNG. */
const meanRgb = (png, cx, cy, w = 100, h = 100) =>
  execFileSync(
    'convert',
    [png, '-crop', `${w}x${h}+${Math.round(cx - w / 2)}+${Math.round(cy - h / 2)}`, '+repage', '-scale', '1x1!', '-depth', '8', '-format', '%[fx:int(255*r+0.5)] %[fx:int(255*g+0.5)] %[fx:int(255*b+0.5)]', 'info:'],
    { encoding: 'utf8' },
  )
    .trim()
    .split(' ')
    .map(Number);
const BLUE = [0x33, 0x66, 0xcc];
/** Click Start on the recorder, then move focus to the capture page like a real user. */
async function startRecording(recorder, capture) {
  await recorder.bringToFront();
  await recorder.locator('button:has-text("Start recording")').click();
  await sleep(300);
  await capture.bringToFront();
}

// ----------------------------------------------------- 1. normal recording
console.log('— Tab capture: countdown, REC badge, stop from popup —');
const capture = await openCapturePage();
const recorder = await openRecorder();
const before = new Set((await completedDownloads()).map((d) => d.id));
await startRecording(recorder, capture);

const countdownSeen = await capture
  .waitForSelector('#usrhelper-countdown', { timeout: 10_000 })
  .then(() => true)
  .catch(() => false);
const countdownText = countdownSeen ? await capture.evaluate(() => document.getElementById('usrhelper-countdown')?.textContent ?? '') : '';
check('Countdown box appears on the captured page with a digit', countdownSeen && /[123]/.test(countdownText), JSON.stringify(countdownText));
if (!countdownSeen) {
  console.log('  Chrome did not pick the tab (or the countdown never showed) — cannot continue.');
}

// Camera bubble: shown with the countdown at the default spot, dragged before recording starts.
const bubbleShown = await capture
  .waitForSelector(BUBBLE, { timeout: 3000 })
  .then(() => true)
  .catch(() => false);
const home = bubbleShown ? await bubbleBox(capture) : null;
const stillCounting = await capture.evaluate(() => !!document.getElementById('usrhelper-countdown'));
check(
  'Bubble on the captured page during the countdown at the default spot (left 16, bottom 16)',
  !!home && stillCounting && Math.abs(home.left - 16) <= 0.5 && Math.abs(home.vh - home.bottom - 16) <= 0.5,
  home ? `left=${home.left} bottom=${home.vh - home.bottom} countdown=${stillCounting}` : 'no bubble',
);
const live = await waitFor(async () => ((await bubbleVideo(capture))?.readyState ?? 0) >= 2, 'bubble camera video', 4000);
const liveInfo = await bubbleVideo(capture);
check('Bubble shows the live camera (video readyState >= 2)', live, JSON.stringify(liveInfo));
let dropped = null;
if (home) {
  await capture.mouse.move((home.left + home.right) / 2, (home.top + home.bottom) / 2);
  await capture.mouse.down();
  await capture.mouse.move(1000, 150, { steps: 12 });
  await capture.mouse.up();
  dropped = await bubbleBox(capture);
}
const droppedCentre = dropped ? [(dropped.left + dropped.right) / 2, (dropped.top + dropped.bottom) / 2] : null;
const storedPos = await waitFor(
  async () => (await sw.evaluate(() => chrome.storage.local.get('cameraBubblePosition'))).cameraBubblePosition?.fx > 0.8,
  'saved bubble position',
  2000,
);
const savedPos = (await sw.evaluate(() => chrome.storage.local.get('cameraBubblePosition'))).cameraBubblePosition;
check(
  'Dragging the bubble saves cameraBubblePosition (fx > 0.8, fy < 0.2)',
  storedPos && savedPos?.fy < 0.2,
  `${JSON.stringify(savedPos)} centre=${droppedCentre?.map((n) => n.toFixed(1)).join(',')}`,
);

const countdownGone = await waitFor(() => capture.evaluate(() => !document.getElementById('usrhelper-countdown')), 'countdown removal', 10_000);
check('Countdown is removed after it ends', countdownGone);
const badgeOn = await waitFor(async () => (await badgeText()) === 'REC', 'REC badge', 5000);
check('Badge shows REC while recording', badgeOn);

await sleep(3000); // record a few seconds of the plain blue page

const popup = await context.newPage();
await popup.goto(extUrl('popup.html'));
await popup.waitForSelector('button:has-text("Stop recording")', { timeout: 5000 }).catch(() => {});
await popup.locator('button:has-text("Stop recording")').click().catch(() => {});
const saved = await recorder
  .waitForSelector('text=Recording saved', { timeout: 20_000 })
  .then(() => true)
  .catch(() => false);
check('Stopping from the popup ends the recording ("Recording saved")', saved);
const recorderActive = await waitFor(async () => (await recorder.evaluate(() => document.visibilityState)) === 'visible', 'recorder visible', 5000);
check('Recorder tab is brought to the front after stop', recorderActive);
check('Badge cleared and recordingState removed after stop', (await badgeText()) === '' && (await recState()) === null);
await popup.close().catch(() => {});

// First frame: no countdown box burned in.
const clips = [];
const start = Date.now();
while (Date.now() - start < 20_000) {
  const items = (await completedDownloads()).filter((d) => !before.has(d.id) && (d.mime === 'video/webm' || d.filename.endsWith('.webm')));
  if (items.length) {
    clips.push(...items);
    break;
  }
  await sleep(500);
}
let frameOk = false;
let frameDetail = 'no clip';
if (clips.length) {
  try {
    const frame = join(WORK, 'first.png');
    execFileSync('ffmpeg', ['-y', '-ss', '0', '-i', clips[0].filename, '-frames:v', '1', frame], { stdio: 'ignore' });
    const rgb = execFileSync('convert', [frame, '-gravity', 'center', '-crop', '200x200+0+0', '+repage', '-scale', '1x1!', '-depth', '8', '-format', '%[fx:int(255*r+0.5)] %[fx:int(255*g+0.5)] %[fx:int(255*b+0.5)]', 'info:'], { encoding: 'utf8' })
      .trim()
      .split(' ')
      .map(Number);
    const want = [0x33, 0x66, 0xcc];
    frameOk = rgb.length === 3 && rgb.every((v, i) => Math.abs(v - want[i]) <= 20);
    frameDetail = `centre mean rgb=${rgb.join(',')} expected ~${want.join(',')}`;
  } catch (err) {
    frameDetail = String(err).slice(0, 100);
  }
}
check('First clip frame is the plain page (no countdown burned in)', frameOk, frameDetail);

// WYSIWYG: the last frame shows the bubble where it was dropped, not at the default spot.
let movedOk = false;
let homeOk = false;
let wysiwygDetail = 'no clip';
if (clips.length && dropped && droppedCentre) {
  try {
    const frame = join(WORK, 'last.png');
    execFileSync('ffmpeg', ['-y', '-sseof', '-0.5', '-i', clips[0].filename, '-frames:v', '1', frame], { stdio: 'ignore' });
    const [w, h] = execFileSync('identify', ['-format', '%w %h', frame], { encoding: 'utf8' }).trim().split(' ').map(Number);
    // The captured surface can differ from the emulated viewport by a few px: map CSS px to video px.
    const sx = w / dropped.vw;
    const sy = h / dropped.vh;
    const atDrop = meanRgb(frame, droppedCentre[0] * sx, droppedCentre[1] * sy);
    const atHome = meanRgb(frame, 116 * sx, (dropped.vh - 116) * sy);
    movedOk = atDrop.some((v, i) => Math.abs(v - BLUE[i]) > 40);
    homeOk = atHome.every((v, i) => Math.abs(v - BLUE[i]) <= 20);
    wysiwygDetail = `video ${w}x${h} viewport ${dropped.vw}x${dropped.vh}; drop rgb=${atDrop.join(',')} default-spot rgb=${atHome.join(',')}`;
  } catch (err) {
    wysiwygDetail = String(err).slice(0, 100);
  }
}
check('Last frame: the bubble is at the drop point (100x100 crop differs from #3366cc by > 40)', movedOk, wysiwygDetail);
check('Last frame: the default spot is plain page (100x100 crop within ±20 of #3366cc)', homeOk, wysiwygDetail);
check('Bubble removed from the captured page after the recording', await waitFor(async () => (await tabsWithBubble()).length === 0, 'bubble removal', 3000));
await recorder.close();
await capture.close();

// ------------------------- Review Focus 3: captured page reloaded mid-recording
console.log('— Tab capture: captured page reloaded while recording —');
const captureR = await openCapturePage();
const recorderR = await openRecorder();
await startRecording(recorderR, captureR);
const recR = await waitFor(async () => (await badgeText()) === 'REC', 'REC badge (reload run)', 12_000);
const beforeReload = recR ? await bubbleBox(captureR) : null;
check('Reload run: bubble at the saved spot before the reload', !!beforeReload && !!dropped && Math.abs(beforeReload.left - dropped.left) <= 2, beforeReload ? `left=${beforeReload.left} saved=${dropped?.left}` : 'no bubble');
await captureR.reload();
const backAfterReload = await captureR
  .waitForSelector(BUBBLE, { timeout: 3000 })
  .then(() => true)
  .catch(() => false);
const afterReload = backAfterReload ? await bubbleBox(captureR) : null;
check(
  'Reloaded captured page gets the bubble back within 3 s at the saved position (|left - savedLeft| <= 2)',
  !!afterReload && !!beforeReload && Math.abs(afterReload.left - beforeReload.left) <= 2,
  afterReload ? `left=${afterReload.left} savedLeft=${beforeReload?.left}` : 'no bubble within 3 s',
);
await recorderR.bringToFront();
await recorderR.locator('button:has-text("Stop")').click().catch(() => {});
const savedR = await recorderR
  .waitForSelector('text=Recording saved', { timeout: 20_000 })
  .then(() => true)
  .catch(() => false);
check('Reload run stops normally and the bubble is removed', savedR && (await waitFor(async () => (await tabsWithBubble()).length === 0, 'bubble removal (reload run)', 3000)));
await recorderR.close();
await captureR.close();

// ------------------------------- 2. Review Focus 1: capture page closed in countdown
console.log('— Tab capture: capture page closed during the countdown —');
const capture2 = await openCapturePage();
const recorder2 = await openRecorder();
await startRecording(recorder2, capture2);
const seen2 = await capture2
  .waitForSelector('#usrhelper-countdown', { timeout: 10_000 })
  .then(() => true)
  .catch(() => false);
check('Countdown reached before closing the shared tab', seen2);
check('Bubble shown on the shared tab before it is closed', await capture2.waitForSelector(BUBBLE, { timeout: 3000 }).then(() => true).catch(() => false));
await capture2.close();
const backToSetup = await recorder2
  .waitForSelector('button:has-text("Start recording")', { timeout: 10_000 })
  .then(() => true)
  .catch(() => false);
await sleep(500);
check('Closing the shared tab during the countdown returns the recorder to setup', backToSetup);
check('No camera bubble left on any tab after the aborted start', await waitFor(async () => (await tabsWithBubble()).length === 0, 'no bubble (abort)', 3000), (await tabsWithBubble()).join(' '));
check('Badge empty and no recordingState after the aborted start', (await badgeText()) === '' && (await recState()) === null, `badge=${JSON.stringify(await badgeText())} state=${JSON.stringify(await recState())}`);
await recorder2.close();

// ---------------------------------- 3. Review Focus 2: recorder tab closed while recording
console.log('— Tab capture: recorder tab closed while recording —');
const capture3 = await openCapturePage();
const recorder3 = await openRecorder();
await startRecording(recorder3, capture3);
const rec3 = await waitFor(async () => (await badgeText()) === 'REC', 'REC badge (3rd run)', 12_000);
check('Third run reaches REC', rec3);
check('Bubble on the captured page while recording (third run)', !!(await bubbleBox(capture3)));
await recorder3.close();
const cleared = await waitFor(async () => (await badgeText()) === '', 'badge cleared', 2000);
check('Closing the recorder tab clears the badge within 2 s', cleared);
const bubbleGone3 = await waitFor(async () => (await tabsWithBubble()).length === 0, 'no bubble (recorder closed)', 3000);
check('Closing the recorder tab removes the camera bubble from the captured page', bubbleGone3, (await tabsWithBubble()).join(' '));
await capture3.close().catch(() => {});

// ---------------------------------- 4. A page that embeds camera.html itself cannot turn the camera on
console.log('— camera.html embedded by a page, no recording running —');
const rogue = await openCapturePage();
const camUrl = await sw.evaluate(() => `chrome-extension://${chrome.runtime.dynamicId ?? chrome.runtime.id}/camera.html`);
await rogue.evaluate((src) => {
  const f = document.createElement('iframe');
  f.setAttribute('allow', 'camera *');
  f.src = src;
  f.style.cssText = 'width:200px;height:200px';
  document.body.append(f);
}, camUrl);
await sleep(2500);
const rogueVideo = await bubbleVideo(rogue);
const rogueStream = await (async () => {
  for (const frame of rogue.frames()) {
    if (!frame.url().includes('/camera.html')) continue;
    return frame.evaluate(() => document.getElementById('cam')?.srcObject != null).catch(() => null);
  }
  return null;
})();
check(
  'Embedded camera.html outside a recording leaves the camera off',
  rogueVideo !== null && rogueStream === false && rogueVideo.readyState === 0,
  JSON.stringify({ rogueVideo, rogueStream }),
);
await rogue.close().catch(() => {});

// ---------------------------------- 5. A page's own copy of the frame, made during a recording, lets go at Stop
console.log('— camera.html copy made by the page during a recording —');
const capture5 = await openCapturePage();
const recorder5 = await openRecorder();
await startRecording(recorder5, capture5);
check('Fifth run reaches REC', await waitFor(async () => (await badgeText()) === 'REC', 'REC badge (5th run)', 12_000));
await capture5.evaluate((src) => {
  const f = document.createElement('iframe');
  f.id = 'page-own-camera';
  f.setAttribute('allow', 'camera *');
  f.src = src;
  f.style.cssText = 'width:120px;height:120px';
  document.body.append(f);
}, camUrl);
await sleep(2500);
const copyStream = async () => {
  for (const frame of capture5.frames()) {
    if (!frame.url().includes('/camera.html')) continue;
    if (!(await frame.frameElement().then((el) => el.evaluate((e) => e.id === 'page-own-camera')).catch(() => false))) continue;
    return frame.evaluate(() => document.getElementById('cam')?.srcObject != null).catch(() => null);
  }
  return null;
};
const copyLiveDuring = await copyStream();
await recorder5.locator('button:has-text("Stop")').click().catch(() => {});
await recorder5.waitForSelector('text=Recording saved', { timeout: 20_000 }).catch(() => {});
const copyOff = await waitFor(async () => (await copyStream()) === false, 'page copy released', 3000);
check('Page-made camera.html copy is released when the recording stops', copyOff, `during=${copyLiveDuring} after=${await copyStream()}`);
await recorder5.close().catch(() => {});
await capture5.close().catch(() => {});

// ------------------------------------------------------------------- summary
console.log('\n================= SUMMARY =================');
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
}
process.exitCode = failed.length ? 1 : 0;
} finally {
  try { await context?.close(); }
  finally {
    server.close();
    rmSync(WORK, { recursive: true, force: true, maxRetries: 3 });
  }
}
