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
  await opts.getByText('Capture shortcuts', { exact: true }).waitFor();
  assert.deepEqual(await opts.evaluate(async () => (await chrome.commands.getAll())
    .filter(x => x.name.startsWith('capture-')).map(x => [x.name, x.shortcut]).sort()),
    [['capture-region', ''], ['capture-visible', '']]);
  console.log('PASS both Chrome shortcuts start unassigned');
  const admin = await context.newPage();
  await admin.goto('chrome://extensions/shortcuts');
  const id = new URL(sw.url()).hostname;
  await admin.evaluate(id => {
    for (const [commandName, keybinding] of [['capture-visible','Ctrl+Shift+8'], ['capture-region','Ctrl+Shift+9']])
      chrome.developerPrivate.updateExtensionCommand({extensionId:id,commandName,keybinding});
  },id);
  await site.bringToFront();
  await site.waitForTimeout(450);
  console.log(await opts.evaluate(() => chrome.commands.getAll()));
  const {execFileSync} = await import('node:child_process');
  const press = n => execFileSync('python3',[new URL('./test-keys.py',import.meta.url).pathname, n]);
  press('9');
  await site.locator('[style*="cursor: crosshair"]').waitFor({timeout:10000});
  await site.keyboard.press('Escape');
  await site.locator('[style*="cursor: crosshair"]').waitFor({state:'detached'});
  console.log('PASS region command, cancel');
  const ready = context.waitForEvent('page', {predicate:p=>p.url().includes('editor.html'),timeout:12000});
  press('8');
  const ed = await ready;
  await ed.locator('canvas').waitFor();
  await ed.getByText(/Project profile.*Default/).waitFor();
  console.log('PASS visible command');
  await ed.close();
  await site.bringToFront();
  await site.waitForTimeout(300);
  press('9');
  await site.locator('[style*="cursor: crosshair"]').waitFor();
  await opts.bringToFront();
  await site.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'})));
  await admin.bringToFront();
  await admin.waitForTimeout(300);
  press('8');
  await opts.evaluate(async () => {
    for (let i = 0; i < 60; i++) {
      if ((await chrome.storage.session.get('captureFailed')).captureFailed) return;
      await new Promise(r => setTimeout(r, 100));
    }
    throw Error('Missing capture failure');
  });
  const popup = await context.newPage();
  await popup.goto(ext('popup.html'));
  await popup.getByText(/Capture cancelled/).waitFor();
  assert(!context.pages().some(page => page.url().includes('editor.html')));
  console.log('PASS restricted command warns without opening editor');
} finally {await context?.close(); await rm(work,{recursive:true,force:true});}
