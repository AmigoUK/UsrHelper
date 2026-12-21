// Exercise the built extension on a synthetic page containing fake secrets.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-sharing-'));
let context;
try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, deviceScaleFactor: 2, downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--disable-gpu'],
  });
  context.setDefaultTimeout(25000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const options = await context.newPage();
  await options.goto(new URL('options.html', sw.url()).href);
  await options.getByLabel('Stamp timestamp on screenshots').uncheck();
  await options.getByRole('button', { name: 'Save settings' }).first().click();
  await options.waitForSelector('.toast');
  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<title>QA</title><div style="position:absolute;left:160px;top:130px;width:200px;height:60px;font:24px monospace"></div>',
  }));
  await site.goto('https://qa.invalid/orders?token=hidden#private');
  const captures = [];
  for (const secret of ['ALPHA-123', 'BRAVO-456']) {
    await site.bringToFront();
    await site.locator('div').evaluate((el, value) => {
      el.textContent = value;
      el.style.background = value.startsWith('A') ? 'red' : 'blue';
    }, secret);
    await site.screenshot();
    await site.evaluate(() => window.dispatchEvent(new CustomEvent('usrhelper:consoleerror', {
      detail: { message: 'Synthetic failure', source: 'https://qa.invalid/app.js?key=example#location' },
    })));
    const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
    const editor = await ready;
    await editor.waitForFunction(() => document.querySelector('canvas')?.width === 1280);
    const canvas = editor.locator('canvas');
    const original = await canvas.evaluate(c => c.toDataURL());
    await editor.getByRole('button', { name: '200%' }).click();
    await canvas.evaluate(c => c.parentElement.scrollTo(100, 70));
    const box = await canvas.boundingBox();
    const at = (x, y) => [box.x + x * box.width / 1280, box.y + y * box.height / 720];
    const drag = async (tool, a, b) => {
      await editor.getByTitle(tool, { exact: true }).click();
      await editor.mouse.move(...at(...a));
      await editor.mouse.down();
      await editor.mouse.move(...at(...b), { steps: 4 });
      await editor.mouse.up();
    };
    await drag('Anonymize (mosaic)', [100, 142], [410, 142]);
    await drag('Redact', [364, 201], [156, 119]);
    const pixel = () => canvas.evaluate(c => Array.from(c.getContext('2d').getImageData(320, 150, 1, 1).data));
    assert.deepEqual(await pixel(), [0, 0, 0, 255]);
    await editor.getByText('Undo', { exact: false }).click();
    assert.notDeepEqual(await pixel(), [0, 0, 0, 255]);
    await editor.getByText('Redo', { exact: false }).click();
    assert.deepEqual(await pixel(), [0, 0, 0, 255]);
    const preview = editor.getByRole('button', { name: 'Preview export' });
    const dialog = editor.getByRole('dialog');
    assert.equal(await editor.getByText('Copy image', { exact: true }).count(), 0);
    await preview.click();
    assert.equal(JSON.parse(await dialog.locator('pre').innerText()).pageUrl, site.url());
    for (const name of ['Title and page URL', 'Console errors']) await dialog.getByLabel(name).check();
    const excluded = JSON.parse(await dialog.locator('pre').innerText());
    assert.equal(excluded.pageUrl, '');
    assert.equal(excluded.pageTitle, '');
    assert.deepEqual(excluded.consoleErrors, []);
    for (const name of ['Title and page URL', 'Console errors']) await dialog.getByLabel(name).uncheck();
    await editor.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await editor.getByLabel('Remove queries').check();
    await editor.locator('.editor-sidebar textarea').fill('Synthetic report');
    await preview.click();
    const privateReport = captures.length > 0;
    if (privateReport) {
      await dialog.getByLabel('Title and page URL').check();
      await dialog.getByLabel('Console errors').check();
    }
    const meta = JSON.parse(await dialog.locator('pre').innerText());
    assert.equal(meta.pageUrl, privateReport ? '' : 'https://qa.invalid/orders');
    assert.equal(meta.description, 'Synthetic report');
    if (privateReport) assert.deepEqual(meta.consoleErrors, []);
    else assert.equal(meta.consoleErrors.at(-1).source, 'https://qa.invalid/app.js');
    const zoom = dialog.getByRole('button', { name: 'Toggle full size' });
    await zoom.click();
    assert.equal(await zoom.getAttribute('aria-pressed'), 'true');
    await zoom.click();
    const rendered = await dialog.locator('img').evaluate(async img => {
      await img.decode();
      const bytes = await (await fetch(img.src)).blob();
      return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(bytes);
      });
    });
    assert(rendered !== original);
    assert.equal(await editor.evaluate(async () => (await chrome.downloads.search({})).length), captures.length * 2);
    await dialog.getByRole('button', { name: /Save \+ Copy/ }).click();
    await editor.waitForSelector('text=Saved to Downloads/');
    const history = await editor.evaluate(async () => (await chrome.storage.local.get('history')).history[0]);
    await editor.getByRole('button', { name: 'Show file', exact: true }).nth(1).waitFor();
    assert.equal(history.pageUrl, meta.pageUrl);
    assert.equal(history.pageTitle, meta.pageTitle);
    const paths = await editor.evaluate(ids => Promise.all(ids.map(async id =>
      (await chrome.downloads.search({ id }))[0].filename)), history.downloadIds);
    const png = await readFile(paths[0]);
    assert(rendered === 'data:image/png;base64,' + png.toString('base64'));
    assert.deepEqual(JSON.parse(await readFile(paths[1], 'utf8')), meta);
    // Paste into a disposable form instead of requesting clipboard read access.
    await editor.evaluate(() => {
      const input = document.createElement('textarea');
      input.id = 'paste-test';
      input.style.cssText = 'position:fixed;left:0;top:0';
      document.body.append(input);
      input.focus();
    });
    await editor.keyboard.press('Control+v');
    const markdown = await editor.locator('#paste-test').inputValue();
    if (privateReport) assert(!/qa.invalid|Synthetic failure|\bQA\b/.test(markdown));
    assert(markdown.includes(meta.pageUrl) && !markdown.includes('token=hidden') && !markdown.includes('#private'));

    const copy = editor.getByRole('button', { name: 'Copy image' });
    await copy.click();
    await editor.getByText('Saved PNG copied.').waitFor();
    await editor.evaluate(() => {
      const input = document.querySelector('#paste-test');
      input.focus();
      input.addEventListener('paste', async event => {
        const file = event.clipboardData.files[0];
        if (file?.type !== 'image/png') return;
        const bitmap = await createImageBitmap(file);
        const c = document.querySelector('canvas');
        const out = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
        out.drawImage(bitmap, 0, 0);
        const pixels = out.getImageData(0, 0, bitmap.width, bitmap.height).data;
        const expected = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        input.dataset.match = String(bitmap.width === c.width && bitmap.height === c.height &&
          pixels.every((v, i) => v === expected[i]));
      }, { once: true });
    });
    await editor.keyboard.press('Control+v');
    await editor.waitForFunction(() => document.querySelector('#paste-test').dataset.match);
    assert.equal(await editor.locator('#paste-test').getAttribute('data-match'), 'true');
    await editor.evaluate(() => {
      navigator.clipboard.write = async () => { throw new DOMException('Refused', 'NotAllowedError'); };
    });
    await copy.click();
    await editor.getByText(/Could not copy the image/).waitFor();
    assert((await readFile(paths[0])).equals(png));
    assert.deepEqual(JSON.parse(await readFile(paths[1], 'utf8')), meta);
    await editor.getByText('Undo', { exact: false }).click();
    assert.equal(await copy.count(), 0);
    captures.push({ original, png, thumbnail: history.thumbnailDataUrl });
    await editor.close();
  }
  assert(captures[0].original !== captures[1].original);
  assert(captures[0].png.equals(captures[1].png));
  assert(captures[0].thumbnail && captures[0].thumbnail === captures[1].thumbnail);
  console.log('PASS Pasted PNG pixels match the masked image, refusal keeps both files intact and edits invalidate Copy');
  console.log('PASS Distinct originals produce identical masked PNGs and thumbnails');
  console.log('PASS Preview matches saved files, sanitized history and Markdown');
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
