/**
 * Generates the user-guide screenshots (docs/manual/images/) from the real
 * extension in Chromium. Rerun after UI changes:
 *
 *   npm run build && xvfb-run -a node scripts/make-docs-shots.mjs
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXT_PATH = resolve('.output/chrome-mv3');
const OUT = resolve('docs/manual/images');
mkdirSync(OUT, { recursive: true });
const WORK = join(tmpdir(), `usrhelper-shots-${Date.now()}`);
const PORT = 8124;

const DEMO_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>ACME Orders — Demo App</title><style>
  body { font: 15px/1.5 system-ui, sans-serif; margin: 0; background: #f1f5f9; color: #0f172a; }
  header { background: #1d4ed8; color: #fff; padding: 14px 28px; font-size: 19px; font-weight: 600; }
  main { max-width: 860px; margin: 28px auto; background: #fff; border-radius: 10px; padding: 24px 28px; box-shadow: 0 1px 4px rgba(0,0,0,.1); }
  table { width: 100%; border-collapse: collapse; margin-top: 14px; }
  th, td { text-align: left; padding: 9px 12px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f8fafc; }
  .btn { background: #1d4ed8; color: #fff; border: 0; border-radius: 7px; padding: 9px 18px; font-size: 14px; cursor: pointer; }
  .total { font-weight: 700; color: #dc2626; }
</style></head><body>
<header>ACME Orders — internal panel</header>
<main>
  <h2 style="margin:0">Orders — July 2026</h2>
  <table>
    <tr><th>#</th><th>Customer</th><th>Product</th><th>Amount</th><th>Status</th></tr>
    <tr><td>1041</td><td>Novak Ltd</td><td>Licence PRO</td><td>£1,200.00</td><td>Paid</td></tr>
    <tr><td>1042</td><td>Baker &amp; Co</td><td>Support 12m</td><td>£640.00</td><td>Pending</td></tr>
    <tr><td>1043</td><td>Kowalski JDG</td><td>Licence PRO</td><td class="total">£−320.00</td><td>Error</td></tr>
  </table>
  <p style="margin-top:18px"><button class="btn">Generate invoice</button></p>
</main>
<script>
  // The demo app's own bug, so the report file shows a captured error.
  setTimeout(() => { throw new TypeError('InvoiceService: total must not be negative (order 1043)'); }, 200);
</script>
</body></html>`;

const server = createServer((_, res) => {
  res.setHeader('content-type', 'text/html');
  res.end(DEMO_PAGE);
});
await new Promise((r) => server.listen(PORT, r));

// Tab capture (the countdown and the camera bubble appear on the shared page):
// Chrome picks the demo tab by title. --use-fake-ui-for-media-stream is NOT used,
// it stops Chrome honouring --auto-select-tab-capture-source-by-title. So the
// camera and microphone are granted to the extension origin in the profile
// Preferences between a first launch (to learn the id) and the real launch,
// the same approach as scripts/e2e-tabcapture.mjs.
const PROFILE = join(WORK, 'profile');

// The camera bubble shows an illustrated stand-in (scripts/assets/fake-camera.svg)
// instead of Chrome's built-in test pattern: rendered to PNG here and turned into a
// short Y4M clip that Chrome loops as the fake camera. Needs ffmpeg; without it the
// shots fall back to the test pattern.
async function fakeCameraClip() {
  try {
    const png = join(WORK, 'fake-camera.png');
    const y4m = join(WORK, 'fake-camera.y4m');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
    await page.setContent(`<body style="margin:0">${readFileSync(resolve('scripts/assets/fake-camera.svg'), 'utf8')}</body>`);
    await page.screenshot({ path: png });
    await browser.close();
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-i', png, '-t', '1', '-r', '10', '-pix_fmt', 'yuv420p', y4m]);
    return y4m;
  } catch (error) {
    console.warn(`Fake camera picture unavailable, using Chrome's test pattern: ${error.message}`);
    return null;
  }
}
mkdirSync(WORK, { recursive: true });
const CAMERA_CLIP = await fakeCameraClip();
const launch = () =>
  chromium.launchPersistentContext(PROFILE, {
    headless: false,
    viewport: { width: 1280, height: 800 },
    downloadsPath: join(WORK, 'downloads'),
    args: [
      // The demo app gets a plausible address (it lands in the report file).
      '--host-resolver-rules=MAP orders.acme.test 127.0.0.1',
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
      '--auto-select-tab-capture-source-by-title=ACME Orders', // a substring; the em dash of the full title does not match through argv
      '--use-fake-device-for-media-stream',
      ...(CAMERA_CLIP ? [`--use-file-for-fake-video-capture=${CAMERA_CLIP}`] : []),
      '--autoplay-policy=no-user-gesture-required',
      '--no-sandbox',
      '--disable-gpu',
    ],
  });
const workerOf = async (ctx) => ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
let context = await launch();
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
await workerOf(context);
const extUrl = (p) => `chrome-extension://${EXT_ID}/${p}`;
const shot = (page, name) => page.screenshot({ path: join(OUT, name) });
console.log(`Extension: ${EXT_ID}`);

// ---- 1. chrome://extensions card (installation section)
const extPage = await context.newPage();
await extPage.goto('chrome://extensions');
await extPage.waitForTimeout(800);
await shot(extPage, 'install-extensions-page.png');
await extPage.close();

// ---- 2. Settings, filled with sample data
const options = await context.newPage();
await options.goto(extUrl('options.html'));
await options.waitForSelector('h1');
const setField = async (label, value) => {
  const input = options.locator(`label:has-text("${label}")`).first().locator('xpath=following-sibling::*[self::input or self::textarea][1]');
  await input.fill(String(value));
};
await setField('Customer no.', 'C-102');
await setField('Company', 'ACME Ltd');
await setField('First name', 'Jan');
await setField('Last name', 'Kowalski');
await setField('AnyDesk no.', '123 456 789');
await setField('Email to', 'dev@yourcompany.com');
await setField('CC', 'pm@yourcompany.com');
await setField('Subfolder in Downloads', 'UsrHelper/my-project');
await setField('Profile name', 'ACME');
await setField('Customer no. for this project', 'QA-42');
await options.getByRole('button', { name: 'Add bug report template' }).click();
await options.getByTitle('Add profile').click();
await setField('Profile name', 'Staging');
await options.getByRole('tab').first().click();
await options.getByRole('button', { name: 'Save settings' }).first().click();
await options.evaluate(() => window.scrollTo(0, 0));
await options.waitForTimeout(1800); // let the "saved" toast disappear
await shot(options, 'settings.png');
await options.getByRole('tabpanel').screenshot({ path: join(OUT, 'project-template.png') });
// The recording card: toggles and the camera bubble's corner.
const recCard = options.locator('h2', { hasText: 'Record screencast' }).locator('xpath=following-sibling::div[1]');
await recCard.scrollIntoViewIfNeeded();
await recCard.screenshot({ path: join(OUT, 'settings-recording.png') });

await options.locator('#capture-retention').locator('..').screenshot({ path: join(OUT, 'capture-retention.png') });

// ---- 3. Demo page + visible capture → editor with annotations
const site = await context.newPage();
await site.goto(`http://orders.acme.test:${PORT}/`);
await site.waitForTimeout(400);
await site.mouse.click(640, 420);
await site.bringToFront();
const editorPromise = context.waitForEvent('page', { predicate: (p) => p.url().includes('editor.html'), timeout: 15000 });
await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
const editor = await editorPromise;
await editor.waitForSelector('canvas');
await editor.waitForTimeout(800);

const box = await editor.locator('canvas').boundingBox();
const at = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
const drag = async (from, to) => {
  await editor.mouse.move(from.x, from.y);
  await editor.mouse.down();
  for (let i = 1; i <= 8; i++) await editor.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  await editor.mouse.up();
};
const tool = (name) => editor.locator(`.toolbar button[title="${name}"]`).click();

// Coordinates are fractions of the captured viewport. Mark the total in row 1043.
await tool('Rectangle');
await editor.getByTitle('Dashed').click();
await drag(at(0.58, 0.352), at(0.66, 0.399)); // around the wrong amount
await tool('Arrow');
await editor.getByTitle('Solid', { exact: true }).click();
await drag(at(0.71, 0.448), at(0.655, 0.399));
await tool('Step marker');
await editor.mouse.click(at(0.125, 0.273).x, at(0.125, 0.273).y);
await editor.mouse.click(at(0.125, 0.377).x, at(0.125, 0.377).y);
// Show the overlay during a drag, before the guides disappear on release.
await tool('Select');
const guides = editor.getByLabel('Snap to alignment guides');
await guides.check();
const marker = at(0.125, 0.377);
await editor.mouse.move(marker.x, marker.y);
await editor.mouse.down();
await editor.mouse.move(marker.x + 3, marker.y + 2);
await shot(editor, 'alignment-guides.png');
await editor.mouse.up();
await guides.uncheck();

// Show group controls without changing the final sample report.
await tool('Step marker');
const third = at(0.125, 0.325);
await editor.mouse.click(third.x, third.y);
await tool('Select');
await editor.mouse.click(third.x, third.y);
await editor.keyboard.down('Control');
await editor.mouse.click(marker.x, marker.y);
await editor.mouse.click(at(0.125, 0.273).x, at(0.125, 0.273).y);
await editor.keyboard.up('Control');
await editor.getByRole('button', { name: 'Even column' }).waitFor();
await shot(editor, 'group-alignment.png');
await editor.keyboard.press('Control+z');
await tool('Text');
await editor.mouse.click(at(0.655, 0.46).x, at(0.655, 0.46).y);
await editor.waitForSelector('.editor-text-input');
await editor.keyboard.type('Negative total?!');
await editor.keyboard.press('Enter');
await tool('Sticky note');
await editor.mouse.click(at(0.6, 0.6).x, at(0.6, 0.6).y);
await editor.waitForSelector('.editor-text-input');
await editor.waitForTimeout(200);
await editor.keyboard.type('Discount is applied twice — reproduced on 3 orders.');
await editor.keyboard.press('Control+Enter');
await editor.waitForTimeout(200);
await tool('Redact');
await drag(at(0.252, 0.36), at(0.345, 0.393));
await editor.getByLabel('Remove queries').check();
await editor.locator('#report-description').fill('Steps: Discount order #1043.\n\nExpected: £320 total.\n\nActual: −£320 total.');
await editor.waitForTimeout(300);
await shot(editor, 'editor.png');

await editor.getByRole('button', { name: 'Preview export' }).click();
await editor.locator('dialog img').evaluate(img => img.decode());
await shot(editor, 'export-preview.png');

// Save so the popup history has an entry.
await editor.keyboard.press('Escape');
await editor.getByRole('button', { name: /💾 Save$/ }).click();
await editor.waitForSelector('text=Saved to Downloads/', { timeout: 15000 }).catch(() => {});
await editor.getByRole('button', { name: 'Copy image' }).scrollIntoViewIfNeeded();
await shot(editor, 'editor-saved.png');
// Keep the report file this save produced: the store screenshots show it.
// Playwright stores downloads under random names, so it is found by content.
for (const name of readdirSync(join(WORK, 'downloads'))) {
  try {
    const report = JSON.parse(readFileSync(join(WORK, 'downloads', name), 'utf8'));
    if (report.kind === 'screenshot') {
      writeFileSync(resolve('docs/store-assets/report-sample.json'), `${JSON.stringify(report, null, 2)}\n`);
    }
  } catch {
    // not the report (the PNG)
  }
}
await editor.close();

// ---- 4. Recorder: setup + recording states
const recorder = await context.newPage();
await recorder.goto(extUrl('recorder.html'));
await recorder.waitForSelector('h1');
const cam = recorder.locator('label:has-text("Camera bubble") input');
await cam.check();
await recorder.getByLabel('Include shared tab audio').check();
await recorder.waitForTimeout(1200);
await shot(recorder, 'recorder-setup.png');

await recorder.locator('button:has-text("Start recording")').click();
await recorder.waitForTimeout(300);
await site.bringToFront();
// The 3-2-1 countdown is drawn on the shared page; the bubble appears with it.
await site.waitForSelector('#usrhelper-countdown', { timeout: 10000 });
await site.waitForSelector('#usrhelper-camera-bubble', { timeout: 5000 });
await site.waitForTimeout(1200); // let the camera frame arrive
await shot(site, 'recording-countdown.png');

// Drag the bubble to a tidy spot: top-right, outside the table.
const bb = await site.evaluate(() => {
  const r = document.getElementById('usrhelper-camera-bubble').getBoundingClientRect();
  return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
});
await site.mouse.move(bb.x, bb.y);
await site.mouse.down();
await site.mouse.move(1160, 170, { steps: 12 });
await site.mouse.up();
await site.waitForFunction(() => !document.getElementById('usrhelper-countdown'), null, { timeout: 10000 });
await site.waitForTimeout(1500);

await recorder.bringToFront();
await recorder.waitForTimeout(1500);
await shot(recorder, 'recorder-recording.png');

// Overlay on the demo page while recording (bubble + ripple + key caption).
await site.bringToFront();
await site.waitForTimeout(600);
await site.mouse.click(500, 340);
await site.keyboard.press('Control+s');
await site.waitForTimeout(350);
await shot(site, 'recording-overlay.png');

// Popup recording panel (opened as a tab at popup size).
const recPopup = await context.newPage();
await recPopup.setViewportSize({ width: 360, height: 640 });
await recPopup.goto(extUrl('popup.html'));
await recPopup.waitForSelector('.rec-dot', { timeout: 5000 });
// Docs-only, as for popup.png below: no restricted-page notice, buttons enabled.
await recPopup.evaluate(() => {
  document.querySelectorAll('button[disabled]').forEach((b) => b.removeAttribute('disabled'));
  document.querySelectorAll('.hint').forEach((h) => {
    if (h.textContent?.includes('cannot be captured')) h.remove();
  });
});
await recPopup.waitForTimeout(1200);
await shot(recPopup, 'popup-recording.png');
await recPopup.close();

await recorder.bringToFront();
await recorder.waitForTimeout(1000);
await recorder.locator('button:has-text("Stop")').click();
await recorder.waitForSelector('text=Recording saved', { timeout: 20000 });
await recorder.locator('.card textarea').fill('Short walkthrough of the order error.');
await recorder.bringToFront();
await recorder.waitForTimeout(1000);
await shot(recorder, 'recorder-done.png');
await recorder.close();

// ---- 5. Popup with history (narrow viewport like the real popup)
const popup = await context.newPage();
await popup.setViewportSize({ width: 360, height: 640 });
await popup.goto(extUrl('popup.html'));
await popup.waitForTimeout(800);
// Docs-only: restore the state the user sees over a normal page (the popup is
// opened here as an extension tab, which triggers the restricted-page notice).
await popup.evaluate(() => {
  document.querySelectorAll('button[disabled]').forEach((b) => b.removeAttribute('disabled'));
  document.querySelectorAll('.hint').forEach((h) => {
    if (h.textContent?.includes('cannot be captured')) h.remove();
  });
});
await popup.waitForTimeout(200);
await shot(popup, 'popup.png');

await context.close();
server.close();
console.log(`Screenshots written to ${OUT}`);
