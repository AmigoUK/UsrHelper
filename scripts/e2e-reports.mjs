// Report editing and export in a disposable Chromium profile.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-reports-'));
let context;


try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, downloadsPath: join(work, 'downloads'),
    args: [
      `--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      '--auto-select-tab-capture-source-by-title=UsrHelper audio test',
      '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-gpu',
    ],
  });
  context.setDefaultTimeout(20000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const ext = path => new URL(path, sw.url()).href;
  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html', body: '<title>UsrHelper audio test</title><h1>880 Hz</h1>',
  }));
  await site.goto('https://qa.invalid/audio');
  const opts = await context.newPage();
  await opts.goto(ext('options.html'));
  await site.bringToFront();
  const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  await opts.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
  const ed = await ready;
  const input = ed.locator('.editor-sidebar textarea');
  const dirty = page => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await input.click();
  assert(!await dirty(ed));
  await input.fill('Synthetic draft');
  let warned = false;
  ed.once('dialog', async dialog => {
    warned = dialog.type() === 'beforeunload';
    await dialog.dismiss();
  });
  await ed.reload({ timeout: 2500 }).catch(() => {});
  assert(warned && await input.inputValue() === 'Synthetic draft');
  await input.fill('');
  assert(!await dirty(ed));
  console.log('PASS cancelled reload preserves edits and reverting clears warning');
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
