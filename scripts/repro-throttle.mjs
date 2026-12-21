/**
 * Repro: record ~12 s with the recorder tab HIDDEN (real-Chrome conditions —
 * Playwright's throttling-disabling flags removed). Before the worker-
 * compositor fix the clip freezes (few frames); after it, frames flow.
 */
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXT_PATH = resolve(process.env.USRHELPER_EXT ?? process.env.EXT_PATH ?? '.output/chrome-mv3');
const WORK = mkdtempSync(join(tmpdir(), 'usrhelper-repro-'));
let context;
try {
mkdirSync(join(WORK, 'downloads'), { recursive: true });

context = await chromium.launchPersistentContext(join(WORK, 'profile'), {
  headless: false,
  viewport: { width: 1280, height: 800 },
  ignoreDefaultArgs: [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
  ],
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--auto-select-desktop-capture-source=Entire screen',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--no-sandbox',
    '--disable-gpu',
  ],
});
const cdp = await context.browser()?.newBrowserCDPSession?.();
if (cdp) await cdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: join(WORK, 'downloads'), eventsEnabled: false }).catch(() => {});

let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent('serviceworker');
const EXT_ID = new URL(sw.url()).host;

const recorder = await context.newPage();
recorder.on('console', (m) => console.log(`[page:${m.type()}] ${m.text()}`));
recorder.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await recorder.goto(`chrome-extension://${EXT_ID}/recorder.html`);
await recorder.waitForSelector('button:has-text("Start recording")');

// Pipeline probe: does worker-composited generator produce frames at all?
if (!process.env.SKIP_PROBE) {
const probeResult = await recorder.evaluate(async () => {
  try {
    const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const track = display.getVideoTracks()[0];
    const processor = new MediaStreamTrackProcessor({ track });
    const generator = new MediaStreamTrackGenerator({ kind: 'video' });
    const worker = new Worker(chrome.runtime.getURL('/compositor-worker.js'));
    const errors = [];
    worker.onerror = (e) => errors.push(`worker error: ${e.message}`);
    worker.postMessage(
      { readable: processor.readable, writable: generator.writable, timestamp: true },
      [processor.readable, generator.writable],
    );
    const counter = new MediaStreamTrackProcessor({ track: generator });
    const reader = counter.readable.getReader();
    let frames = 0;
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const result = await Promise.race([
        reader.read(),
        new Promise((r) => setTimeout(() => r({ value: null, done: false }), 500)),
      ]);
      if (result.done) break;
      if (!result.value) continue; // timed out — no frame in 500 ms
      result.value.close();
      frames++;
    }
    worker.postMessage({ type: 'stop' });
    track.stop();
    return { frames, errors };
  } catch (err) {
    return { frames: -1, errors: [String(err)] };
  }
});
console.log(`RESULT: probe frames in 3s = ${JSON.stringify(probeResult)}`);
}
await recorder.locator('button:has-text("Start recording")').click();
await recorder.locator('button:has-text("Pause")').waitFor({ timeout: 20000 });

// Hide the recorder tab for the whole recording — like a real user demoing an app.
const other = await context.newPage();
await other.setContent('<style>@keyframes changing{to{background:#ff9900}}body{background:#2255cc;animation:changing 1.7s linear infinite alternate}</style>');
// Playwright emulates focus even in background tabs. Allow real visibility events.
// The override is session-scoped, so a separate CDP connection cannot clear it.
const recorderSession = recorder._connection.toImpl(recorder).delegate._mainFrameSession._client;
await recorderSession.send("Emulation.setFocusEmulationEnabled", { enabled: false });
await other.bringToFront();
await recorder.waitForFunction(() => document.hidden, undefined, { polling: 100, timeout: 5000 });
assert.equal(await recorder.evaluate(() => document.hidden), true);
const badgeMinutes = Number(process.env.BADGE_MINUTES ?? 0);
if (badgeMinutes > 0) {
  // Blink check: sample the REC badge colour every 5 s while the recorder is
  // hidden (intensive timer throttling starts after 5 min hidden).
  const samples = [];
  const end = Date.now() + badgeMinutes * 60_000;
  while (Date.now() < end) {
    const color = JSON.stringify(await sw.evaluate(() => chrome.action.getBadgeBackgroundColor({})));
    const text = await sw.evaluate(() => chrome.action.getBadgeText({}));
    samples.push(`${text}:${color}`);
    await other.waitForTimeout(5000);
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < samples.length; i++) {
    run = samples[i] === samples[i - 1] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  console.log(`RESULT: badge samples=${samples.length} distinct=${new Set(samples).size} longest identical run=${longest}`);
  console.log(`RESULT: badge sequence=${samples.map((x) => ({ 220: 'R', 127: 'D', 107: 'G' })[x.match(/\[(\d+)/)?.[1]] ?? '?').join('')}`);
  console.log(`RESULT: badge blink ${longest <= 2 ? 'PASS' : 'FAIL'} (pass = no identical run longer than 2 samples)`);
} else {
  await other.waitForTimeout(12000);
}

assert.equal(await recorder.evaluate(() => document.hidden), true);
await recorder.bringToFront();
await recorder.locator('button:has-text("Stop")').click();
await recorder.waitForSelector('text=Recording saved', { timeout: 20000 });
await recorder.waitForTimeout(1500);

const allDownloads = await sw.evaluate(
  () => new Promise((r) => chrome.downloads.search({ orderBy: ['-startTime'], limit: 10 }, (i) => r(i.map((d) => ({ state: d.state, filename: d.filename, error: d.error, bytes: d.bytesReceived, total: d.totalBytes }))))),
);
console.log(`RESULT: all downloads = ${JSON.stringify(allDownloads)}`);
// Playwright renames downloads to bare GUIDs — identify the video by probing.
const items = allDownloads.filter((d) => d.state === 'complete' && d.bytes > 5000).map((d) => d.filename);
assert(items.length, 'No recording downloaded');
for (const file of items) {
  // Check decoded timestamps and changing pixels. A stream of identical frames
  // must not pass just because its timestamps or packet count advance.
  const times = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'frame=best_effort_timestamp_time', '-of', 'csv=p=0', file],
    { encoding: 'utf8' }).trim().split('\n').map(Number).filter(Number.isFinite);
  const hashes = execFileSync('ffmpeg', ['-v', 'error', '-threads', '2', '-i', file, '-an',
    '-vf', 'fps=1,scale=64:36', '-f', 'framemd5', '-'], { encoding: 'utf8' })
    .split('\n').filter(line => line.startsWith('0,')).map(line => line.split(',').at(-1).trim());
  const seconds = new Set(times.map(Math.floor)).size;
  const distinct = new Set(hashes).size;
  console.log('Hidden recording', { frames: times.length, seconds, distinct });
  assert(times.length >= 30 && seconds >= 9 && distinct >= 6, 'Hidden recording stalled');
}
console.log('PASS hidden recorder produces advancing decoded frames');
} finally {
  try { await context?.close(); }
  finally { rmSync(WORK, { recursive: true, force: true, maxRetries: 3 }); }
}
