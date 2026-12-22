// Real extension pages, disposable profile and locally fulfilled synthetic sites.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const ext = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
assert(!JSON.parse(readFileSync(resolve(ext, "manifest.json"), "utf8")).chrome_url_overrides, "Keep native browser pages");
const context = await chromium.launchPersistentContext('', {
  headless: false, viewport: { width: 1000, height: 600 },
  args: [`--load-extension=${ext}`, `--disable-extensions-except=${ext}`, '--disable-gpu',
    '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
context.setDefaultTimeout(15000);
try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const extensionPage = async name => {
    const page = await context.newPage();
    await page.goto(new URL(name + '.html', worker.url()).href);
    return page;
  };
  const options = await extensionPage('options');
  const site = async color => {
    const page = await context.newPage();
    await page.route('https://qa.invalid/**', route => route.fulfill({ contentType: 'text/html',
      body: `<title>${color}</title><style>body{margin:0;height:1800px;background:${color}}</style>` }));
    await page.goto('https://qa.invalid/' + color);
    return page;
  };
  const red = await site('red'), blue = await site('blue');
  const capture = (mode = 'visible') => options.evaluate(mode =>
    chrome.runtime.sendMessage({ type: 'capture', mode }), mode);
  const editorReady = () => context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  for (const change of ['switch', 'return', 'reload']) {
    await red.bringToFront();
    await red.evaluate(() => scrollTo(0, 50));
    const pending = capture('fullpage');
    await red.waitForFunction(() => scrollY > 100);
    if (change === 'reload') await red.reload();
    else await blue.bringToFront();
    if (change === 'return') await red.bringToFront();
    assert.equal((await pending).error, 'cancelled');
    if (change !== 'reload') assert.equal(await red.evaluate(() => scrollY), 50);
    assert(!context.pages().some(p => p.url().includes('editor.html')));
    console.log('PASS cancel full page on', change);
  }
  await red.bringToFront();
  await red.waitForTimeout(700);
  const ready = editorReady();
  assert((await capture('fullpage')).ok);
  const editor = await ready;
  await editor.waitForFunction(() => document.querySelector('canvas')?.height === 1800);
  assert(await editor.evaluate(() => [300,900,1500].every(y =>
    document.querySelector('canvas').getContext('2d').getImageData(300, y, 1, 1).data[0] === 255)));
  console.log('PASS clean retry after source changes');
  const canvas = editor.locator('canvas');
  const box = await canvas.boundingBox();
  const position = { x: box.width * 0.2, y: box.height * 0.1 };
  const input = editor.locator('.editor-text-input');
  await editor.getByTitle('Text', { exact: true }).click();
  await canvas.click({ position });
  await input.fill('Zażółć');
  await input.press('Enter');
  await editor.getByTitle('Select', { exact: true }).click();
  position.x += 3;
  position.y += 3;
  await canvas.dblclick({ position });
  assert.equal(await input.inputValue(), 'Zażółć');
  await input.fill('Gęślą');
  await input.press('Enter');
  await editor.keyboard.press('Control+z');
  await canvas.click({ position });
  await editor.keyboard.press('Enter');
  assert.equal(await input.inputValue(), 'Zażółć');
  await input.press('Escape');
  console.log('PASS edit text, undo, keyboard and cancel');
  const paper = { x: box.width * 0.6, y: box.height * 0.16 };
  await editor.getByTitle('Sticky note', { exact: true }).click();
  await canvas.click({ position: paper });
  await input.fill('Pierwszy wiersz');
  await input.press('Control+Enter');
  await editor.getByTitle('Select', { exact: true }).click();
  await canvas.dblclick({ position: paper });
  assert.equal(await input.inputValue(), 'Pierwszy wiersz');
  await input.fill('Pierwszy wiersz\nŁódź');
  await input.press('Control+Enter');
  await editor.getByRole('button', { name: 'Preview export' }).click();
  const result = JSON.parse(await editor.locator('dialog pre').innerText());
  assert.equal(result.notes.length, 1);
  assert.equal(result.notes[0].text, 'Pierwszy wiersz\nŁódź');
  console.log('PASS edited multiline note in JSON');
  await editor.close();

  await red.bringToFront();
  const delayed = delay => options.evaluate(delay => chrome.runtime.sendMessage({
    type: 'capture', mode: 'visible', delay,
  }), delay);
  const started = () => options.waitForFunction(async () => !!(await chrome.storage.session.get('captureUntil')).captureUntil);
  const cancelled = delayed(5);
  await started();
  await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture:cancel' }));
  assert((await cancelled).cancelled);
  const switched = delayed(3);
  await started();
  await blue.bringToFront();
  assert.equal((await switched).error, 'cancelled');
  await red.bringToFront();
  const menuReady = editorReady();
  const menu = delayed(3);
  await started();
  await red.evaluate(() => {
    document.body.innerHTML = '<button>Menu</button><aside>Tooltip</aside>';
    document.head.insertAdjacentHTML('beforeend', '<style>aside{display:none}button:hover+aside{display:block;position:fixed;inset:100px;background:lime}</style>');
  });
  await red.hover('button');
  assert((await menu).ok);
  const delayedEditor = await menuReady;
  await delayedEditor.waitForFunction(() => document.querySelector('canvas')?.getContext('2d').getImageData(250,250,1,1).data[1] === 255 &&
    document.querySelector('canvas').getContext('2d').getImageData(250,250,1,1).data[0] === 0);
  await delayedEditor.close();
  console.log('PASS delayed screenshot, cancel, tab switch and hover menu');

  const other = await extensionPage('options');
  const field = (p, label) => p.locator('label:has-text("' + label + '") + input').first();
  const save = p => p.getByRole('button', { name: 'Save settings' }).first();
  await field(other, 'First name').fill('Tester');
  await field(options, 'Company').fill('Changed');
  await save(options).click();
  await other.getByText('Settings changed elsewhere.', { exact: false }).waitFor();
  assert(await save(other).isDisabled());
  assert.equal(await field(other, 'First name').inputValue(), 'Tester');
  await other.getByText('Load saved settings').click();
  assert.equal(await field(other, 'Company').inputValue(), 'Changed');
  await field(other, 'First name').fill('Retained');
  await save(other).click();
  await options.waitForFunction(() => [...document.querySelectorAll('input')].some(i => i.value === 'Retained'));
  assert.equal(await field(options, 'Company').inputValue(), 'Changed');
  console.log('PASS blocked stale settings and refreshed clean tab');
  await field(other, 'First name').fill('Pending writer');
  await options.evaluate(async () => {
    const acquired = Promise.withResolvers();
    void navigator.locks.request('usrhelper-settings', () => new Promise(resolve => {
      window.releaseSettings = resolve;
      acquired.resolve();
    }));
    await acquired.promise;
  });
  await save(other).click();
  await options.evaluate(async () => {
    const { settings } = await chrome.storage.sync.get('settings');
    settings.profiles[0].customerNo = 'During-save';
    await chrome.storage.sync.set({ settings });
    window.releaseSettings();
  });
  await other.getByText('Settings changed elsewhere.', { exact: false }).waitFor();
  assert.equal(await field(other, 'First name').inputValue(), 'Pending writer');
  await other.getByText('Load saved settings').click();
  assert.equal(await other.evaluate(async () => (await chrome.storage.sync.get('settings')).settings.profiles[0].customerNo), 'During-save');
  console.log('PASS sync update while Save waits for settings lock');
  await options.evaluate(() => chrome.storage.local.set({ history: Array.from({ length: 20 }, (_, i) => ({
    build: i === 19 ? 'BUILD-123abc' : undefined,
    id: String(i), kind: i % 2 ? 'screenshot' : 'screencast',
    profileId: i < 18 ? 'default' : i === 18 ? 'deleted' : undefined,
    createdAt: new Date(2026, 10, 20 - i, 12).toISOString(), pageTitle: 'Issue ' + i,
    pageUrl: '', description: 'Example', files: ['clip.webm'], downloadIds: [999999],
  })) }));
  const history = await extensionPage('reports');
  const count = n => history.waitForFunction(n => document.querySelectorAll('.card').length === n, n);
  await count(20);
  await history.getByRole('searchbox').fill('build-123AbC');
  await count(1);
  await history.getByText('Results 1 / 20').waitFor();
  await history.getByText('Clear filters').click();
  await count(20);
  await history.getByLabel('All projects').selectOption('unknown');
  await count(2);
  await history.getByLabel('All types').selectOption('screenshot');
  await count(1);
  await history.getByLabel('Report date').fill('2026-11-01');
  await history.getByRole('searchbox').fill('Issue 19');
  await history.getByText('Attachments (1)').click();
  await history.getByText('File unavailable', { exact: false }).waitFor();
  history.once('dialog', d => d.accept());
  await history.getByText('Remove from history').click();
  await count(0);
  await history.getByText('Clear filters').click();
  await count(19);
  console.log('PASS history limit, unknown projects, filters, missing file and removal');
} finally {
  await context.close();
}
