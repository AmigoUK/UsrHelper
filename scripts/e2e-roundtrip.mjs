// Round trip of a 1600 × 15000 CSS px full-page capture at DPR 1: Preview export
// → Prepare ZIP → Save ZIP, then the saved archive opened in reader.html. Runs
// against the build USRHELPER_EXT points at (default .output/chrome-mv3):
//
//   xvfb-run -a node scripts/e2e-roundtrip.mjs
import JSZip from 'jszip';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// The viewport is as wide as the page, so the stitched capture keeps its full width.
const WIDTH = 1600, HEIGHT = 15000;
const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-roundtrip-'));
let context;

try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, viewport: { width: WIDTH, height: 1400 }, deviceScaleFactor: 1, downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--disable-gpu'],
  });
  context.setDefaultTimeout(90000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const ext = path => new URL(path, sw.url()).href;
  const site = await context.newPage();
  await site.route('https://qa.invalid/**', route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><title>UsrHelper round trip</title>` +
      `<style>body{margin:0;height:${HEIGHT}px;background:linear-gradient(#f00,#00f)}</style>`,
  }));
  await site.goto('https://qa.invalid/tall');
  assert.deepEqual(await site.evaluate(() => [devicePixelRatio, innerWidth, document.documentElement.scrollHeight]),
    [1, WIDTH, HEIGHT], 'synthetic page');
  const opts = await context.newPage();
  await opts.goto(ext('options.html'));
  await site.bringToFront();
  const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  assert((await opts.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'fullpage' }))).ok);
  const ed = await ready;
  // The click waits for the editor to hold the capture.
  await ed.getByText('Preview export', { exact: true }).click();
  await ed.locator('dialog').waitFor();
  assert.deepEqual(await ed.locator('.editor-canvas-area canvas').evaluate(c => [c.width, c.height]), [WIDTH, HEIGHT]);
  console.log(`PASS full-page capture stitches ${WIDTH}x${HEIGHT} CSS px at DPR 1`);
  await ed.getByText('Prepare ZIP', { exact: true }).click();
  await ed.getByText(/report\.md · .* B/).waitFor();
  const version = JSON.parse(await ed.locator('dialog pre').innerText()).extensionVersion;
  const saved = ed.waitForEvent('download');
  await ed.getByText('Save ZIP', { exact: true }).click();
  const bytes = await readFile(await (await saved).path());
  const archive = await JSZip.loadAsync(bytes, { checkCRC32: true });
  assert.deepEqual(Object.keys(archive.files), ['image-1.png', 'report.json', 'report.md']);
  const png = await archive.file('image-1.png').async('nodebuffer');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [WIDTH, HEIGHT]);
  console.log(`PASS Prepare ZIP and Save ZIP hold one ${WIDTH}x${HEIGHT} PNG (${bytes.length} B, extension ${version})`);
  const reader = await context.newPage();
  await reader.goto(ext('reader.html'));
  await reader.locator('input').setInputFiles({ name: 'capture.zip', mimeType: 'application/zip', buffer: bytes });
  // The reader answers with the report or with a status line.
  await reader.locator('img, [role=status]').first().waitFor({ state: 'attached' });
  await reader.waitForFunction(() => [...document.images].every(img => img.complete));
  const shown = await reader.locator('img').evaluateAll(imgs => imgs.map(img => `${img.naturalWidth}x${img.naturalHeight}`));
  assert.deepEqual(shown, [`${WIDTH}x${HEIGHT}`], (await reader.locator('[role=status]').allInnerTexts()).join(' '));
  console.log(`PASS reader opens the saved ZIP with one ${WIDTH}x${HEIGHT} image`);
  await reader.getByText('Print preview', { exact: true }).click();
  await reader.locator('.print-slice').first().waitFor();
  assert.equal(await reader.locator('.print-slice').count(), 10);
  for (const format of ['A4', 'Letter']) {
    const pdf = await reader.pdf({ format, printBackground: true });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    assert.equal(pages, 11);
    console.log('PASS', format, 'one summary and ten image pages');
  }
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
