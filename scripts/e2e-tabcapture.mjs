/**
 * E2E for the recording start flow with a TAB capture (the countdown is shown on
 * the captured page, the badge blinks, the popup stops the recording).
 *
 *   npm run build && xvfb-run -a node scripts/e2e-tabcapture.mjs
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXT_PATH = resolve('.output/chrome-mv3');
const PORT = 8124;
const WORK = join(tmpdir(), `usrhelper-e2e-tab-${Date.now()}`);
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
await new Promise((r) => server.listen(PORT, r));

const context = await chromium.launchPersistentContext(join(WORK, 'profile'), {
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--auto-select-tab-capture-source-by-title=E2E Capture Page',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
    '--disable-gpu',
  ],
});
const cdp = await context.browser()?.newBrowserCDPSession?.();
if (cdp) await cdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: DOWNLOADS, eventsEnabled: false }).catch(() => {});

let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent('serviceworker');
const EXT_ID = new URL(sw.url()).host;
console.log(`Extension loaded: ${EXT_ID}\n`);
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
async function openRecorder() {
  const recorder = await context.newPage();
  await recorder.goto(extUrl('recorder.html'));
  await recorder.waitForSelector('button:has-text("Start recording")');
  await recorder.waitForTimeout(500);
  return recorder;
}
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
await recorder.close();
await capture.close();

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
await capture2.close();
const backToSetup = await recorder2
  .waitForSelector('button:has-text("Start recording")', { timeout: 10_000 })
  .then(() => true)
  .catch(() => false);
await sleep(500);
check('Closing the shared tab during the countdown returns the recorder to setup', backToSetup);
check('Badge empty and no recordingState after the aborted start', (await badgeText()) === '' && (await recState()) === null, `badge=${JSON.stringify(await badgeText())} state=${JSON.stringify(await recState())}`);
await recorder2.close();

// ---------------------------------- 3. Review Focus 2: recorder tab closed while recording
console.log('— Tab capture: recorder tab closed while recording —');
const capture3 = await openCapturePage();
const recorder3 = await openRecorder();
await startRecording(recorder3, capture3);
const rec3 = await waitFor(async () => (await badgeText()) === 'REC', 'REC badge (3rd run)', 12_000);
check('Third run reaches REC', rec3);
await recorder3.close();
const cleared = await waitFor(async () => (await badgeText()) === '', 'badge cleared', 2000);
check('Closing the recorder tab clears the badge within 2 s', cleared);
await capture3.close().catch(() => {});

// ------------------------------------------------------------------- summary
console.log('\n================= SUMMARY =================');
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
}
await context.close();
server.close();
process.exit(failed.length ? 1 : 0);
