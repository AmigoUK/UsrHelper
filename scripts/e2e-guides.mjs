// Exercise the built extension on five synthetic marker layouts.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-guides-'));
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
  await options.getByLabel('Stamp timestamp on screenshots').uncheck();
  await options.getByRole('button', { name: 'Save settings' }).first().click();
  await options.waitForSelector('.toast');
  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html', body: '<title>Alignment</title><h1>Demo</h1>',
  }));
  for (let i = 0; i < 5; i++) {
    await site.bringToFront();
    await site.goto('https://qa.invalid/' + i);
    await site.locator('h1').evaluate((h, n) => { h.textContent = 'Case ' + n; }, i + 1);
    await site.screenshot();
    const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
    await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
    const editor = await ready;
    await editor.waitForFunction(() => document.querySelector('canvas')?.width === 1280);
    const canvas = editor.locator('canvas');
    const box = await canvas.boundingBox();
    const tool = name => editor.locator('.toolbar').getByTitle(name, { exact: true }).click();
    const snapshot = () => canvas.evaluate(c => c.toDataURL());
    const undo = () => editor.getByText('Undo', { exact: false }).click();
    const x = Math.round(box.x + box.width * (.15 + i * .13));
    const y = Math.round(box.y + box.height * (.60 + i * .045));
    const origin = [Math.round(box.x + box.width * .87), Math.round(box.y + box.height * .46)];
    const dx = [-4, 3, -2, 4, -3][i];
    const dy = [3, -4, 4, -2, 3][i];
    const start = async (from = origin) => {
      await editor.mouse.move(...from);
      await editor.mouse.down();
    };
    const near = () => editor.mouse.move(x + dx, y + dy, { steps: 4 });
    const deselect = () => editor.mouse.click(box.x + 40, box.y + 80);
    await tool('Step marker');
    await editor.mouse.click(x, box.y + 125);
    await editor.mouse.click(box.x + 70, y);
    await editor.mouse.click(...origin);
    await tool('Select');
    const toggle = editor.getByLabel('Snap to alignment guides');
    assert(!await toggle.isChecked(), 'New screenshots must start with free dragging');
    const before = await snapshot();

    if (i === 0) {
      const first = [x, box.y + 125];
      const second = [box.x + 70, y];
      const toggleItem = async point => {
        await editor.keyboard.down('Control');
        await editor.mouse.click(...point);
        await editor.keyboard.up('Control');
      };
      const selectPair = async () => {
        await editor.mouse.click(...first);
        await toggleItem(second);
        await editor.getByText('Align selection (2)').waitFor();
      };
      await start(first);
      await editor.mouse.move(second[0], first[1]);
      await editor.mouse.up();
      await deselect();
      const aligned = await snapshot();
      await undo();
      await selectPair();
      await toggleItem(origin);
      await editor.getByText('Align selection (3)').waitFor();
      await toggleItem(origin);
      await editor.getByRole('button', { name: 'Left', exact: true }).click();
      await editor.keyboard.press('Escape');
      assert.equal(await snapshot(), aligned, 'Only selected markers align');
      await undo();
      assert.equal(await snapshot(), before, 'Alignment takes one undo');
      await selectPair();
      await start(first);
      await editor.mouse.move(first[0] + 35, first[1] + 48);
      await editor.mouse.up();
      await editor.keyboard.press('Delete');
      await undo();
      assert(await snapshot() !== before);
      await undo();
      assert.equal(await snapshot(), before, 'Group drag and delete each take one undo');
      for (const name of ['Even row', 'Even column']) {
        await selectPair();
        assert.equal(await editor.getByRole('button', { name }).count(), 0);
        await toggleItem(origin);
        await editor.getByRole('button', { name }).click();
        await editor.keyboard.press('Escape');
        const arranged = await snapshot();
        assert(arranged !== before);
        await undo();
        assert.equal(await snapshot(), before);
        await editor.getByText('Redo', { exact: false }).click();
        assert.equal(await snapshot(), arranged);
        await undo();
        console.log('PASS', name, 'for three steps, undo and redo');
      }
      console.log('PASS Multiple selection, alignment, movement and deletion');
    }

    // Exact free placement is the reference for the snapped coordinates.
    await start();
    await editor.mouse.move(x, y);
    await editor.mouse.up();
    await deselect();
    const exact = await snapshot();
    assert(before !== exact);
    await undo();
    assert(await snapshot() === before);
    await start();
    const freeStart = performance.now();
    await near();
    const freeMs = Math.round(performance.now() - freeStart);
    const free = await snapshot();
    await editor.mouse.up();
    await deselect();
    assert(await snapshot() !== exact, 'Snapped by default');
    await undo();

    await toggle.check();
    await start();
    const guideStart = performance.now();
    await near();
    const guideMs = Math.round(performance.now() - guideStart);
    const guided = await snapshot();
    assert(guided !== free);
    await editor.keyboard.down('Shift');
    assert(await snapshot() === free, 'Shift should bypass even while stationary');
    await editor.keyboard.up('Shift');
    assert(await snapshot() === guided, 'Releasing Shift should restore the guides');
    await editor.mouse.move(x + 12, y + 12);
    const outside = await snapshot();
    await editor.keyboard.down('Shift');
    assert(await snapshot() === outside, 'Unwanted snap outside the threshold');
    await editor.keyboard.up('Shift');
    await near();
    await editor.mouse.up();
    assert(await snapshot() !== guided, 'Guide still visible after release');
    await deselect();
    assert(await snapshot() === exact, 'Guide did not land on both target axes');
    await undo();
    assert(await snapshot() === before, 'One drag should take one undo');
    await editor.mouse.click(...origin);
    await deselect();
    await editor.getByText('Redo', { exact: false }).click();
    assert(await snapshot() === exact);
    await editor.getByRole('button', { name: 'Preview export' }).click();
    const exported = await editor.locator('dialog img').evaluate(async img => {
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL();
    });
    assert(exported === exact, 'Export includes an overlay');
    await editor.keyboard.press('Escape');
    await start([x, y]);
    await editor.mouse.move(x + dx, y + dy);
    await editor.keyboard.down('Shift');
    await editor.mouse.up();
    await editor.keyboard.up('Shift');
    assert(await snapshot() === free, 'Releasing the mouse first should retain free placement');
    await undo();
    if (i === 0) {
      for (const name of ['Redact', 'Anonymize (mosaic)']) {
        await tool(name);
        await start([x + 90, y - 12]);
        await editor.mouse.move(x + 114, y + 12, { steps: 4 });
        await editor.mouse.up();
        await tool('Select');
        await start([x + 102, y]);
        await editor.mouse.move(x + 3, y - 85, { steps: 4 });
        const mask = await snapshot();
        await editor.keyboard.down('Shift');
        assert(await snapshot() === mask, name + ' snapped');
        await editor.keyboard.up('Shift');
        await editor.mouse.up();
        await undo();
        await undo();
      }
    }
    await editor.close();
    console.log('PASS Layout', i + 1, 'free movement, snapping, Shift, release, undo, redo and PNG', { freeMs, guideMs });
  }
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
