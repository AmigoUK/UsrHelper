// Exercise the built extension on a synthetic light/dark background.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-styles-'));
let context;
try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--disable-gpu'],
  });
  context.setDefaultTimeout(10000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const options = await context.newPage();
  await options.goto(new URL('options.html', sw.url()).href);
  const custom = options.getByLabel('Use custom annotation defaults');
  const save = options.getByRole('button', { name: 'Save settings' }).first();
  const settings = () => sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings);
  await custom.check();
  await custom.uncheck();
  assert(await save.isDisabled());
  await custom.check();
  await options.getByTitle('Dashed').click();
  await options.locator('.annotation-controls select').selectOption('serif');
  const range = (page, name, value) => page.locator(`input[name="${name}"]`).evaluate((el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await range(options, 'textSize', 36);
  await range(options, 'stepSize', 60);
  await options.getByTitle('Add profile').click();
  assert(!await custom.isChecked());
  await custom.check();
  await options.getByTitle('Dotted').click();
  await options.getByLabel('Contrast outline').uncheck();
  await options.getByRole('tab').first().click();
  assert(await options.getByLabel('Contrast outline').isChecked());
  assert.equal(await options.getByTitle('Dashed').getAttribute('aria-pressed'), 'true');
  await options.getByLabel('Stamp timestamp on screenshots').uncheck();
  assert.equal(await settings(), undefined);
  await save.click();
  await options.waitForSelector('.toast');
  const saved = await settings();
  assert.equal(saved.profiles[0].annotationStyle.font, 'serif');
  assert.equal(saved.profiles[1].annotationStyle.line, 'dotted');
  assert.equal(saved.profiles[1].annotationStyle.outline, false);
  console.log('PASS Project styles stay separate, use explicit save and support reverting the draft');

  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html', body: '<style>html{background:linear-gradient(to right, white 50%, #111 50%)}</style>',
  }));
  await site.goto('https://qa.invalid/');
  await site.bringToFront();
  const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
  const editor = await ready;
  const canvas = editor.locator('canvas');
  await editor.waitForFunction(() => document.querySelector('canvas')?.width > 600);
  const box = await canvas.boundingBox();
  const tool = name => editor.locator('.toolbar').getByTitle(name, { exact: true }).click();
  const at = (x, y) => [box.x + x * box.width, box.y + y * box.height];
  async function drag(x, y, x2, y2) {
    await editor.mouse.move(...at(x, y));
    await editor.mouse.down();
    await editor.mouse.move(...at(x2, y2), { steps: 5 });
    await editor.mouse.up();
  }
  const snapshot = () => canvas.evaluate(c => c.toDataURL());
  const runs = y => canvas.evaluate((c, y) => {
    const row = c.getContext('2d').getImageData(c.width * .12, c.height * y, c.width * .26, 1).data;
    let count = 0;
    for (let i = 1; i < row.length; i += 4) if (row[i] < 150 && !(row[i - 4] < 150)) count++;
    return count;
  }, y);
  await tool('Rectangle');
  assert.equal(await editor.getByTitle('Dashed').getAttribute('aria-pressed'), 'true');
  await drag(.1, .15, .4, .25);
  const dashed = await snapshot();
  const dashes = await runs(.15);
  assert(dashes > 3);
  await tool('Arrow');
  await editor.getByTitle('Dotted').click();
  await drag(.1, .35, .4, .35);
  assert(await runs(.35) > dashes);
  const dotted = await snapshot();
  await editor.getByText('Undo', { exact: false }).click();
  assert.equal(await snapshot() === dashed, true);
  await editor.getByText('Redo', { exact: false }).click();
  assert.equal(await snapshot() === dotted, true);
  console.log('PASS Distinct dashed and dotted strokes survive undo and redo');

  await range(editor, 'width', 10);
  await tool('Step marker');
  assert.equal(await editor.locator('[name=stepSize]').inputValue(), '60');
  await editor.mouse.click(...at(.2, .6));
  await tool('Text');
  assert.equal(await editor.locator('[name=textSize]').inputValue(), '36');
  assert.equal(await editor.locator('.annotation-controls select').inputValue(), 'serif');
  await editor.getByTitle('#ffffff').click();
  const beforeText = await snapshot();
  await editor.mouse.click(...at(.4, .55));
  await editor.locator('.editor-text-input').fill('Zażółć gęślą jaźń');
  await editor.keyboard.press('Enter');
  const labelled = await snapshot();
  assert(labelled !== beforeText);
  assert(await runs(.6) > 0);
  assert.deepEqual(await settings(), saved);
  console.log('PASS Independent sizes and local edits leave saved preferences intact');

  await tool('Crop');
  await drag(.05, .75, .45, .95);
  await editor.getByText('Apply crop').click();
  const blank = await canvas.evaluate(c => c.getContext('2d')
    .getImageData(4, 4, c.width - 8, c.height - 8).data.every(channel => channel === 255));
  assert(blank, 'A cropped-out label returned inside the new image');
  await editor.getByText('Undo', { exact: false }).click();
  assert(await snapshot() === labelled);
  await tool('Crop');
  await drag(.05, .05, .95, .9);
  await editor.getByText('Apply crop').click();
  await editor.waitForFunction(() => !document.querySelector('.toolbar [title=Crop].active'));
  const cropped = await snapshot();
  assert(cropped !== labelled);
  await editor.getByText('Undo', { exact: false }).click();
  assert(await snapshot() === labelled);
  await editor.getByText('Redo', { exact: false }).click();
  assert(await snapshot() === cropped);
  await editor.getByRole('button', { name: /💾 Save$/ }).click();
  await editor.waitForSelector('text=Saved to Downloads/');
  const png = await editor.evaluate(async () =>
    (await chrome.downloads.search({ state: 'complete' })).find(item => item.mime === 'image/png')?.filename);
  const bytes = await readFile(png);
  const matches = await canvas.evaluate(async (c, data) => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    if (bitmap.width !== c.width || bitmap.height !== c.height) return false;
    const out = new OffscreenCanvas(c.width, c.height).getContext('2d');
    out.drawImage(bitmap, 0, 0);
    const a = out.getImageData(0, 0, c.width, c.height).data;
    const b = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    return a.every((v, i) => v === b[i]);
  }, bytes.toString('base64'));
  assert(matches, 'PNG pixels differ from the cropped canvas');
  console.log('PASS Cropped PNG matches the preview pixel for pixel');

  // Optional manual test fixture. Use the actual editor and its PNG exporter.
  if (process.argv.includes('--sample')) {
    await site.bringToFront();
    await site.setContent(`<style>
      body { margin: 0; background: linear-gradient(to right, #f8fafc 50%, #182437 50%); }
      section { height: 20vh; margin-top: 40vh;
        background: repeating-linear-gradient(120deg,#dbeafe 0 28px,#45648c 28px 78px,#7892ac 78px 110px); }
      </style><section></section>`);
    await site.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const next = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
    const sample = await next;
    await sample.waitForFunction(() => document.querySelector('canvas')?.width > 600);
    const rect = await sample.locator('canvas').boundingBox();
    const click = (x, y) => sample.mouse.click(rect.x + x * rect.width, rect.y + y * rect.height);
    const labels = ['Zmień ilość', 'Wróć do listy', 'Błąd płatności', 'Wybierz źródło', 'Usuń pozycję',
      'Sprawdź kwotę', 'Szczegóły', 'Załącz plik', 'Żądanie nr 58', 'Zakończ próbę'];
    await sample.getByTitle('Step marker', { exact: true }).click();
    for (let i = 0; i < labels.length; i++) await click(.06 + (i % 2) * .5, .1 + Math.floor(i / 2) * .2);
    await sample.getByTitle('Text', { exact: true }).click();
    for (const [i, label] of labels.entries()) {
      await sample.locator('.annotation-controls select').selectOption(['sans', 'serif', 'mono'][i % 3]);
      await sample.getByTitle(['#2563eb', '#ffffff', '#0f172a', '#eab308', '#ffffff', '#0f172a'][i % 6]).click();
      await click(.105 + (i % 2) * .5, .06 + Math.floor(i / 2) * .2);
      await sample.locator('.editor-text-input').fill(label);
      await sample.keyboard.press('Enter');
    }
    await sample.getByRole('button', { name: /💾 Save$/ }).click();
    await sample.waitForSelector('text=Saved to Downloads/');
    const path = await sample.evaluate(async () =>
      (await chrome.downloads.search({ state: 'complete', orderBy: ['-startTime'] }))
        .find(item => item.mime === 'image/png')?.filename);
    assert(path && path !== png);
    await copyFile(path, 'docs/manual/images/readability.png');
  }
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
