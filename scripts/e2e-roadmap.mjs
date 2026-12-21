// Real extension pages, disposable profile and locally fulfilled synthetic sites.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const ext = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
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
  await editor.close();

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
} finally {
  await context.close();
}
