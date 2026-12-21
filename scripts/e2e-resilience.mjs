// Run with npm run test:resilience. Only synthetic pages, recipients and media.
// Regression checks for settings, history, privacy and recording finalization.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-resilience-'));
let context;
let total = 0;
let failed = 0;
function check(id, description, ok, detail = '') {
  total++;
  if (!ok) failed++;
  console.log(ok ? 'PASS' : 'FAIL', id, description, detail);
}

async function waitUntil(read, label) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for ' + label);
}

async function captureData(page, id) {
  return page.evaluate(id => new Promise((resolve, reject) => {
    const db = indexedDB.open('usrhelper');
    db.onerror = () => reject(db.error);
    db.onsuccess = () => {
      const req = db.result.transaction('captures').objectStore('captures').get(id);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const r = req.result;
        resolve(r ? { bytes: r.blob.size, clicks: r.clickPath.length, errors: r.consoleErrors.length } : null);
      };
      db.result.close();
    };
  }), id);
}

try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false,
    downloadsPath: join(work, 'downloads'),
    args: [
      `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      '--auto-select-desktop-capture-source=Entire screen', '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream', '--disable-gpu',
    ],
  });
  context.setDefaultTimeout(15000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const ext = path => new URL(path, sw.url()).href;
  console.log('Chromium', context.browser().version(), 'extension', await sw.evaluate(() => chrome.runtime.getManifest().version));
  const options = await context.newPage();
  await options.goto(ext('options.html'));
  await options.waitForSelector('h1');
  const company = options.locator('label:has-text("Company") + input');
  const save = options.getByRole('button', { name: 'Save settings' }).first();
  await options.evaluate(() => {
    const original = chrome.storage.sync.set.bind(chrome.storage.sync);
    chrome.storage.sync.set = async data => {
      chrome.storage.sync.set = original;
      throw new Error('Simulated quota exceeded');
    };
  });
  await company.fill('Demo QA');
  await save.click();
  await options.locator('[role=alert]').first().waitFor();
  check('S1', 'Failed sync keeps an editable draft and warns', await save.isEnabled() &&
    await company.inputValue() === 'Demo QA' && !(await sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings)));
  await save.click();
  await options.waitForSelector('.toast');
  const stored = await sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings);
  check('S2', 'Retry persists the original value', stored.reporter.company === 'Demo QA');
  const legacy = { ...stored.profiles[0], emailTo: ['default@example.invalid'] };
  delete legacy.customerNo;
  await sw.evaluate(settings => chrome.storage.sync.set({ settings }), {
    ...stored, profiles: [legacy],
  });
  await options.reload();
  await options.waitForSelector('h1');
  const number = options.locator('label:has-text("Customer no. for this project") + input');
  await number.fill('Project A');
  await number.fill('');
  check('S3', 'Clearing an override on a pre-0.14 profile restores a clean draft', await save.isDisabled());

  for (const [id, raw, message] of [
    ['S4', '{bad', 'That file is not JSON'],
    ['S5', JSON.stringify({ kind: 'usrhelper-profile', version: 99 }), 'newer version of UsrHelper'],
  ]) {
    await options.locator('input[type=file]').setInputFiles({
      name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(raw),
    });
    await options.getByText(message, { exact: false }).waitFor();
    check(id, 'Invalid import leaves the profile list clean', await save.isDisabled() &&
      await options.getByRole('tab').count() === 1);
  }

  const clicks = options.getByLabel('Track click path for screenshots');
  const errors = options.getByLabel('Capture console errors');
  await clicks.uncheck();
  await errors.uncheck();
  const before = await sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings);
  check('S6', 'Privacy switches stay in the draft', before.trackClickPath && before.captureConsoleErrors);
  await save.click();
  await options.waitForSelector('.toast');
  await options.reload();
  check('S7', 'Saved privacy choices survive reload', !await clicks.isChecked() && !await errors.isChecked());

  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html', body: '<title>QA</title><button onclick="throw new Error(\'synthetic\')">Trigger</button>',
  }));
  await site.goto('https://qa.invalid/report?demo=1');
  await site.getByText('Trigger').click();
  async function takeScreenshot() {
    await site.bringToFront();
    const editorReady = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
    const page = await editorReady;
    await page.waitForSelector('canvas');
    return page;
  }
  const editor = await takeScreenshot();
  const id = new URL(editor.url()).searchParams.get('id');
  const record = await captureData(options, id);
  assert(record?.bytes > 0, 'Fixture needs a real capture');
  check('P1', 'Disabled context is absent from temporary storage', !record.clicks && !record.errors, record);
  check('P2', 'Disabled click path cannot be stamped', !await editor.getByText('Add click path', { exact: false }).isVisible());
  await editor.reload();
  await editor.waitForSelector('canvas');
  check('P5', 'Reload keeps the active capture', !!(await captureData(options, id))?.bytes);
  await editor.close();
  check('P6', 'Closing the editor discards its original',
    await waitUntil(async () => !await captureData(options, id), 'editor cleanup'));

  const exported = await takeScreenshot();
  const exportId = new URL(exported.url()).searchParams.get('id');
  assert((await captureData(options, exportId))?.bytes > 0);
  await exported.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Refused', 'NotAllowedError'); };
  });
  await exported.locator('.editor-sidebar textarea').first().fill('Synthetic QA report');
  await exported.locator('button:has-text("📋")').click();
  await exported.waitForSelector('text=Saved to Downloads/');
  const fallback = await exported.locator('.clipboard-fallback').inputValue();
  check('C1', 'Clipboard refusal offers a manual copy of the saved report',
    fallback.includes('Synthetic QA report') && fallback.includes('.png') && !fallback.includes('Error: synthetic'));
  const screenshot = await exported.evaluate(async () => (await chrome.downloads.search({ state: 'complete' }))
    .find(d => d.mime === 'application/json'));
  const metadata = JSON.parse(await readFile(screenshot.filename, 'utf8'));
  assert.equal(metadata.kind, 'screenshot');
  check('P3', 'Screenshot JSON omits disabled context',
    metadata.clickPath.length === 0 && metadata.consoleErrors.length === 0);
  await exported.waitForTimeout(500);
  check('P4', 'Successful save removes the temporary original', !await captureData(options, exportId));
  await exported.close();

  const originalHistory = await sw.evaluate(async () => (await chrome.storage.local.get('history')).history);
  assert(originalHistory[0].recipientFingerprint);
  await sw.evaluate(() => chrome.storage.local.set({ history: [{
    id: 'test', profileId: 'removed', kind: 'screenshot', description: 'Demo A',
    pageTitle: 'Demo', pageUrl: 'https://qa.invalid/', createdAt: new Date().toISOString(),
    files: ['demo.png'], downloadIds: [1],
  }] }));
  const popup = await context.newPage();
  await popup.goto(ext('popup.html'));
  await popup.evaluate(() => {
    window.mailDrafts = [];
    chrome.tabs.create = async ({ url }) => { window.mailDrafts.push(url); };
  });
  await popup.getByText('Email again').click();
  const choose = popup.getByRole('combobox');
  const compose = popup.getByRole('button', { name: 'Open draft' });
  await compose.waitFor();
  check('H1', 'Deleted profile requires explicit selection', await compose.isDisabled() &&
    await choose.inputValue() === '' && await popup.evaluate(() => window.mailDrafts.length === 0));
  await choose.selectOption(legacy.id);
  check('H2', 'Review shows the new address', await popup.getByText('To: default@example.invalid').isVisible());
  await compose.click();
  check('H3', 'Only confirmation opens the selected draft', await popup.evaluate(() =>
    window.mailDrafts.length === 1 && window.mailDrafts[0].startsWith('mailto:default@example.invalid?')));
  await sw.evaluate(async history => {
    const { settings } = await chrome.storage.sync.get('settings');
    settings.profiles[0].emailCc = ['changed@example.invalid'];
    await chrome.storage.sync.set({ settings });
    await chrome.storage.local.set({ history });
  }, originalHistory);
  await popup.reload();
  await popup.evaluate(() => {
    window.mailDrafts = [];
    chrome.tabs.create = async ({ url }) => { window.mailDrafts.push(url); };
  });
  await popup.getByText('Email again').click();
  await compose.waitFor();
  check('H4', 'Changed CC requires review before opening a draft',
    await popup.getByText('CC: changed@example.invalid').isVisible() &&
    await popup.evaluate(() => window.mailDrafts.length === 0));
  await popup.getByRole('button', { name: 'Cancel' }).click();
  check('H5', 'Cancelling review creates no draft', await popup.evaluate(() => !window.mailDrafts.length));
  await popup.close();

  const cancelled = await context.newPage();
  await cancelled.addInitScript(() => {
    const denied = async () => { throw new DOMException('Refused', 'NotAllowedError'); };
    navigator.mediaDevices.getUserMedia = denied;
    navigator.mediaDevices.getDisplayMedia = denied;
  });
  await cancelled.goto(ext('recorder.html'));
  await cancelled.getByText('Microphone access denied', { exact: false }).waitFor();
  check('M1', 'Mic denial leaves screen recording available',
    await cancelled.getByText('Start recording', { exact: false }).isEnabled());
  await cancelled.getByText('Start recording', { exact: false }).click();
  await cancelled.getByText('Screen capture was cancelled', { exact: false }).waitFor();
  await cancelled.locator('button').click();
  await cancelled.getByText('Start recording', { exact: false }).waitFor();
  check('M2', 'Cancelling the picker permits retry without an active session', await sw.evaluate(async () =>
    !(await chrome.storage.session.get('recordingState')).recordingState && !await chrome.action.getBadgeText({})));
  await cancelled.close();

  const recorder = await context.newPage();
  await recorder.goto(ext('recorder.html'));
  await recorder.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    chrome.downloads.download = async options => {
      if (options.filename.endsWith('.webm')) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        window.videoId = await download(options);
        return window.videoId;
      }
      return download(options);
    };
  });
  await recorder.getByText('Start recording', { exact: false }).click();
  await recorder.locator('button:has-text("Pause")').waitFor();
  await recorder.waitForTimeout(1250);
  await recorder.locator('button:has-text("Stop")').click();
  const reportButton = recorder.locator('button:has-text("💾")');
  await reportButton.waitFor();
  await recorder.waitForTimeout(500);
  check('R3', 'All report actions stay locked during the slow write',
    await recorder.locator('button.primary:disabled').count() === 3 &&
    !await recorder.getByText('Recording saved', { exact: false }).isVisible());
  await reportButton.click();
  const json = await waitUntil(() => recorder.evaluate(async previousId => {
    const items = await chrome.downloads.search({ state: 'complete' });
    const report = items.find(d => d.id !== previousId && d.mime === 'application/json');
    return items.some(d => d.id === window.videoId) && report?.filename;
  }, screenshot.id), 'video and new JSON download');
  const report = JSON.parse(await readFile(json, 'utf8'));
  assert.equal(report.kind, 'screencast');
  check('R1', 'Earliest report includes the delayed clip', report.files.length === 1 &&
    report.files[0].endsWith('_part-01.webm'), report.files);
  await waitUntil(() => recorder.evaluate(async () =>
    (await chrome.storage.local.get('history')).history[0]?.kind === 'screencast'), 'history entry');
  const history = await sw.evaluate(async () => (await chrome.storage.local.get('history')).history);
  check('R2', 'History includes the delayed clip', history[0].kind === 'screencast' &&
    history[0].files.some(path => path.endsWith('_part-01.webm')), history[0].files);
  await recorder.close();

  const interrupted = await context.newPage();
  await interrupted.goto(ext('recorder.html'));
  await interrupted.evaluate(() => {
    window.attempts = 0;
    const download = chrome.downloads.download.bind(chrome.downloads);
    chrome.downloads.download = async options => {
      if (options.filename.endsWith('.webm') && ++window.attempts === 1) throw new Error('Interrupted');
      return download(options);
    };
  });
  await interrupted.getByText('Start recording', { exact: false }).click();
  await interrupted.locator('button:has-text("Pause")').waitFor();
  await interrupted.waitForTimeout(1200);
  await interrupted.locator('button:has-text("Stop")').click();
  await interrupted.getByRole('alert').waitFor();
  check('R4', 'Failed clip blocks report exports and shows its index',
    await interrupted.locator('button.primary:disabled').count() === 3 &&
    (await interrupted.getByRole('alert').textContent()).includes('1'));
  await interrupted.getByRole('button', { name: 'Retry' }).click();
  await interrupted.getByText('Recording saved', { exact: false }).waitFor();
  check('R5', 'Retry restores the clip and unlocks report actions',
    await interrupted.evaluate(() => window.attempts === 2) &&
    await interrupted.locator('button.primary:enabled').count() === 3 &&
    (await interrupted.locator('li').textContent()).includes('_part-01.webm'));
  console.log(`${total - failed}/${total} checks passed`);
  if (failed) process.exitCode = 1;
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
