// Run with npm run test:resilience. Only synthetic pages, recipients and media.
// Regression checks for settings, history, privacy and recording finalization.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
  const launch = () => chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false,
    downloadsPath: join(work, 'downloads'),
    args: [
      `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      '--auto-select-desktop-capture-source=Entire screen', '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream', '--disable-gpu',
    ],
  });
  context = await launch();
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
  const legacySettings = { ...stored, profiles: [legacy] };
  delete legacySettings.captureRetentionDays;
  await sw.evaluate(settings => chrome.storage.sync.set({ settings }), legacySettings);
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
  const retention = options.locator('#capture-retention');
  check('D1', 'Legacy profiles keep automatic cleanup off', await retention.inputValue() === '0');

  // Synthetic leftovers simulate a crashed browser, without changing the OS clock.
  async function seedAges(ages) {
    await options.evaluate(({ id, ages }) => new Promise((resolve, reject) => {
      const db = indexedDB.open('usrhelper');
      db.onerror = () => reject(db.error);
      db.onsuccess = () => {
        const tx = db.result.transaction('captures', 'readwrite');
        const store = tx.objectStore('captures');
        const original = store.get(id);
        original.onsuccess = () => {
          for (const [key, days] of Object.entries(ages)) {
            const capturedAt = new Date(Date.now() - days * 86400000).toISOString();
            store.put({ ...original.result, id: key, capturedAt });
          }
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        db.result.close();
      };
    }), { id, ages });
  }

  await seedAges({ [id]: 40, old: 40, recent: 2 });
  await retention.selectOption('7');
  await options.evaluate(() => chrome.runtime.sendMessage({ type: 'captures:cleanup' }));
  check('D2', 'Unsaved selection cannot delete a leftover', !!await captureData(options, 'old'));
  await save.click();
  await waitUntil(async () => !await captureData(options, 'old'), 'expired capture');
  check('D3', 'Saved interval removes old leftovers only', !!await captureData(options, 'recent') &&
    !!await captureData(options, id));
  await editor.reload();
  await editor.waitForSelector('canvas');
  await seedAges({ abandoned: 10 });
  await sw.evaluate(id => chrome.storage.session.remove('editorCapture:' + id), await editor.evaluate(async () =>
    (await chrome.tabs.getCurrent()).id));
  const cleanupPopup = await context.newPage();
  await cleanupPopup.goto(ext('popup.html'));
  await waitUntil(async () => !await captureData(options, 'abandoned'), 'popup cleanup');
  check('D4', 'Popup cleanup protects a restored tab without a session entry', !!await captureData(options, id));
  await cleanupPopup.close();
  await editor.reload();
  await editor.getByText('Discard screenshot', { exact: true }).waitFor();
  await editor.waitForFunction(() => document.querySelector('canvas').width > 600);
  const duplicate = await context.newPage();
  await duplicate.goto(editor.url());
  await duplicate.waitForFunction(() => document.querySelector('canvas')?.width > 600);
  await duplicate.locator('#report-description').fill('Keep this draft');
  const discard = duplicate.getByRole('button', { name: 'Discard screenshot' });
  duplicate.once('dialog', dialog => dialog.dismiss());
  await discard.click();
  check('D5', 'Cancel keeps the draft and temporary original',
    await duplicate.locator('#report-description').inputValue() === 'Keep this draft' &&
    !!await captureData(options, id));
  duplicate.once('dialog', dialog => dialog.accept());
  await Promise.all([duplicate.waitForEvent('close'), discard.click()]);
  await editor.reload();
  await editor.waitForFunction(() => document.querySelector('canvas')?.width > 600);
  check('D6', 'Discarding a duplicate keeps the other editor reloadable', !!await captureData(options, id));
  const staleUrl = editor.url();
  await editor.close();
  check('P6', 'Closing the editor discards its original',
    await waitUntil(async () => !await captureData(options, id), 'editor cleanup'));

  const stale = await context.newPage();
  await stale.goto(staleUrl);
  await stale.getByText(/temporary screenshot is no longer available/).waitFor();
  check('D7', 'Expired link offers an explanation', await stale.locator('canvas').count() === 0);
  await stale.close();
  const abandoned = await takeScreenshot();
  const abandonedId = new URL(abandoned.url()).searchParams.get('id');
  const discardLast = abandoned.getByRole('button', { name: 'Discard screenshot' });
  abandoned.once('dialog', dialog => dialog.accept());
  await Promise.all([abandoned.waitForEvent('close'), discardLast.click()]);
  check('D8', 'Explicit discard removes the last copy without creating files or history',
    !await captureData(options, abandonedId) && await options.evaluate(async () =>
      (await chrome.downloads.search({})).length === 0 && !(await chrome.storage.local.get('history')).history?.length));
  await retention.selectOption('0');
  await save.click();
  await options.waitForFunction(async () =>
    (await chrome.storage.sync.get('settings')).settings.captureRetentionDays === 0 &&
    window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await options.reload();
  // Read storage and the rehydrated form in one sample, including the clean state.
  const cleanupState = await options.waitForFunction(async () => {
    const stored = (await chrome.storage.sync.get('settings')).settings;
    const select = document.querySelector('#capture-retention');
    if (!select || !document.querySelector('button.primary')?.disabled) return false;
    return { days: stored.captureRetentionDays, value: select.value };
  });
  const result = await cleanupState.jsonValue();
  check('D9', 'Cleanup can be disabled again', result.days === 0 && result.value === '0', result);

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
  check('A1', 'Denial explicitly indicates video only without a misleading meter',
    await cancelled.getByText('Video only.', { exact: false }).isVisible() && !await cancelled.getByRole('meter').count());
  check('M1', 'Mic denial leaves screen recording available',
    await cancelled.getByText('Start recording', { exact: false }).isEnabled());
  await cancelled.getByText('Start recording', { exact: false }).click();
  await cancelled.getByText('Screen capture was cancelled', { exact: false }).waitFor();
  await cancelled.locator('button').click();
  await cancelled.getByText('Start recording', { exact: false }).waitFor();
  check('M2', 'Cancelling the picker permits retry without an active session', await sw.evaluate(async () =>
    !(await chrome.storage.session.get('recordingState')).recordingState && !await chrome.action.getBadgeText({})));
  await cancelled.close();

  const device = await context.newPage();
  await device.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async opts => {
      const stream = await gum(opts);
      if (opts.audio) window.track = stream.getAudioTracks()[0];
      return stream;
    };
  });
  await device.goto(ext('recorder.html'));
  await device.getByRole('meter').waitFor();
  await device.evaluate(() => {
    Object.defineProperty(window.track, 'muted', { value: true, configurable: true });
    window.track.dispatchEvent(new Event('mute'));
  });
  await device.getByText('Microphone muted.', { exact: false }).waitFor();
  check('A2', 'Muted input hides the meter', !await device.getByRole('meter').count());
  await device.evaluate(() => {
    delete window.track.muted;
    window.track.dispatchEvent(new Event('unmute'));
  });
  await device.getByRole('meter').waitFor();
  check('A3', 'Restored input returns to microphone only', await device.getByText('Audio from microphone only').isVisible());
  await device.getByText('Start recording', { exact: false }).click();
  await device.locator('button:has-text("Pause")').waitFor();
  await device.evaluate(() => {
    window.track.stop();
    window.track.dispatchEvent(new Event('ended'));
  });
  await device.getByText('Microphone disconnected', { exact: false }).waitFor();
  await waitUntil(() => sw.evaluate(async () =>
    (await chrome.storage.session.get('recordingState')).recordingState?.mic === 'lost'), 'microphone disconnect');
  check('A4', 'Losing the microphone keeps screen recording active and removes the meter',
    await device.locator('button:has-text("Pause")').isVisible() && !await device.getByRole('meter').count());
  await device.close();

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
  const pending = page => page.evaluate(async () =>
    (await chrome.storage.local.get('unfinishedRecordings')).unfinishedRecordings ?? []);
  check('V1', 'Reported recording leaves no recovery entry', !(await pending(sw)).length);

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

  check('V2', 'Retry indexes the successful download only once',
    (await pending(sw))[0]?.clips.length === 1);
  await interrupted.close();
  const recovery = await context.newPage();
  await recovery.goto(ext('popup.html'));
  await recovery.locator('details summary').click();
  await recovery.locator('details button:has-text("Show file")').waitFor();
  const firstId = (await pending(sw))[0].clips[0].downloadId;
  await recovery.evaluate(id => chrome.downloads.removeFile(id), firstId);
  await recovery.getByText('File unavailable', { exact: false }).waitFor();
  check('V3', 'Deleted clip loses its Show file action',
    !await recovery.locator('details button:has-text("Show file")').count());
  await recovery.getByText('Remove from list').click();
  await recovery.locator('details').waitFor({ state: 'detached' });

  // Keep completed downloads on disk across the Playwright context restart.
  const multi = await context.newPage();
  const cdp = await context.newCDPSession(multi);
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: join(work, 'clips') });
  await sw.evaluate(async () => {
    const { settings } = await chrome.storage.sync.get('settings');
    settings.profiles[0].clipMinutes = 2 / 60;
    await chrome.storage.sync.set({ settings });
  });
  await multi.goto(ext('recorder.html'));
  await multi.getByText('Start recording', { exact: false }).click();
  await multi.locator('button:has-text("Pause")').waitFor();
  await waitUntil(async () => (await pending(sw))[0]?.clips.length >= 2, 'two completed clips');
  await recovery.reload();
  await recovery.getByText('Recording in progress', { exact: false }).waitFor();
  check('V4', 'Active session is hidden from recovery',
    !await recovery.getByText('Clips without a report').count());
  await multi.close();
  const clips = (await pending(sw))[0].clips;
  const kept = await sw.evaluate(async id => (await chrome.downloads.search({ id }))[0].filename, clips[0].downloadId);
  await sw.evaluate(id => chrome.downloads.removeFile(id), clips[1].downloadId);
  await waitUntil(() => sw.evaluate(async id => !(await chrome.downloads.search({id}))[0]?.exists, clips[1].downloadId), 'file deletion');

  // The two-day-old synthetic leftover survived a seven-day sweep before
  // cleanup was disabled. Verify the preference and local DB across launches.
  const optionsUrl = ext('options.html');
  const popupUrl = ext('popup.html');
  await context.close();
  context = await launch();
  const reopened = await context.newPage();
  await reopened.goto(popupUrl);
  await reopened.waitForSelector('button.primary');
  await reopened.evaluate(() => chrome.runtime.sendMessage({ type: 'captures:cleanup' }));
  check('D10', 'A restart with cleanup disabled preserves the leftover',
    !!(await captureData(reopened, 'recent'))?.bytes);
  await reopened.locator('details summary').click();
  await reopened.locator('details button:has-text("Show file")').first().waitFor();
  await reopened.getByText('File unavailable', { exact: false }).first().waitFor();
  const recovered = await reopened.locator('details').innerText();
  check('V5', 'Restart lists completed clips in order and marks the deleted file',
    recovered.includes(clips[0].name) && recovered.indexOf(clips[1].name) > recovered.indexOf(clips[0].name)
    && await reopened.locator('details button:has-text("Show file")').count() === clips.length - 1, recovered);
  await reopened.evaluate(() => {
    chrome.downloads.show = async id => { window.revealed = id; };
  });
  await reopened.locator('details button:has-text("Show file")').first().click();
  await reopened.waitForFunction(() => window.revealed !== undefined);
  check('V6', 'Show file targets the surviving download', await reopened.evaluate(() => window.revealed) === clips[0].downloadId);
  await reopened.evaluate(id => chrome.downloads.erase({ id }), clips[0].downloadId);
  await reopened.getByText('File unavailable', { exact: false }).nth(1).waitFor();
  check('V7', 'Erasing a download record keeps its clip name visible',
    (await reopened.locator('details').innerText()).includes(clips[0].name));
  await reopened.getByText('Remove from list').click();
  await reopened.locator('details').waitFor({ state: 'detached' });
  check('V8', 'Dismissal keeps downloaded video and report history',
    !(await pending(reopened)).length && (await readFile(kept)).length > 0 &&
    JSON.stringify(await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history)) === JSON.stringify(history));
  await reopened.goto(optionsUrl);
  const beforeCleanup = await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history);
  await reopened.locator('#capture-retention').selectOption('1');
  await reopened.getByRole('button', { name: 'Save settings' }).last().click();
  await waitUntil(async () => !await captureData(reopened, 'recent'), 'cleanup after restart');
  const afterCleanup = await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history);
  check('D11', 'Shorter interval deletes the expired original without altering report history',
    beforeCleanup.length > 0 && JSON.stringify(beforeCleanup) === JSON.stringify(afterCleanup));
  const silent = await context.newPage();
  await silent.addInitScript(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = opts => new Promise(resolve => {
      window.grant = async () => {
        const stream = await gum(opts);
        window.lateTrack = stream.getAudioTracks()[0];
        resolve(stream);
      };
    });
    const share = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getDisplayMedia = opts => {
      window.displayAudio = opts.audio;
      return share(opts);
    };
  });
  await silent.goto(ext('recorder.html'));
  const start = silent.getByText('Start recording', { exact: false });
  await silent.getByText('Checking microphone access', { exact: false }).waitFor();
  check('A5', 'Pending access requires a decision before starting', await start.isDisabled());
  await silent.getByText('Continue without microphone').click();
  await silent.evaluate(() => window.grant());
  await silent.waitForFunction(() => window.lateTrack.readyState === 'ended');
  check('A6', 'Late permission releases the track after skipping the mic',
    await silent.getByText('Video only. Microphone skipped.').isVisible() && !await silent.getByRole('meter').count());
  await start.click();
  await silent.locator('button:has-text("Pause")').waitFor();
  check('A7', 'Silent recording requests no display audio and stays labelled',
    await silent.evaluate(() => window.displayAudio === false) &&
    await silent.getByText('Video only. Microphone skipped.').isVisible());
  await silent.waitForTimeout(1200);
  await silent.locator('button:has-text("Stop")').click();
  await silent.getByText('Recording saved', { exact: false }).waitFor();
  const videoId = (await pending(silent))[0].clips[0].downloadId;
  const path = await silent.evaluate(async id => (await chrome.downloads.search({ id }))[0].filename, videoId);
  const types = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type',
    '-of', 'csv=p=0', path], { encoding: 'utf8' }).trim();
  check('A8', 'Video-only WebM has no audio track', types === 'video', types);
  console.log(`${total - failed}/${total} checks passed`);
  if (failed) process.exitCode = 1;
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
