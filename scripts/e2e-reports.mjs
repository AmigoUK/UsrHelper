// Report editing and export in a disposable Chromium profile.
import JSZip from 'jszip';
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
  const changes = opts.getByRole('link', { name: 'What’s new' });
  const updated = context.waitForEvent('page');
  await changes.click();
  const notes = await updated;
  await notes.waitForFunction(() => document.body.textContent.includes('CO NOWEGO'));
  await notes.close();
  const privacy = opts.locator('fieldset').filter({ has: opts.getByText('Exclude by default for this project') });
  await privacy.getByLabel('Title and page URL').check();
  await opts.getByLabel('Affected build', { exact: true }).check();
  await opts.getByRole('button', { name: 'Save settings' }).first().click();
  await opts.waitForFunction(async () => (await chrome.storage.sync.get('settings')).settings?.profiles[0].reportFields?.includes('build'));
  await site.bringToFront();
  const ready = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  await opts.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
  const ed = await ready;
  const input = ed.locator('.editor-sidebar textarea');
  const dirty = page => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await input.click();
  assert(!await dirty(ed));
  const canvas = ed.locator('.editor-canvas-area canvas');
  for (const scale of [1, 2]) {
    await ed.getByRole('button', { name: scale * 100 + '%' }).click();
    assert.equal(await canvas.evaluate(el => el.getBoundingClientRect().width / el.width), scale);
  }
  await ed.getByText('Pan', { exact: true }).click();
  await ed.mouse.move(400, 300);
  await ed.mouse.down();
  await ed.mouse.move(100, 120, { steps: 4 });
  await ed.mouse.up();
  assert(await canvas.evaluate(el => el.parentElement.scrollLeft > 0));
  await ed.getByText('Pan', { exact: true }).click();
  await ed.getByText('Fit', { exact: true }).click();
  assert(!await dirty(ed));
  console.log('PASS pixel zoom and pan leave report clean');
  await ed.getByText('Preview export', { exact: true }).click();
  const pageToggle = ed.locator('dialog').getByLabel('Title and page URL');
  assert(await pageToggle.isChecked());
  assert.equal(JSON.parse(await ed.locator('dialog pre').innerText()).pageUrl, '');
  await pageToggle.uncheck();
  assert.match(JSON.parse(await ed.locator('dialog pre').innerText()).pageUrl, /qa.invalid/);
  await pageToggle.check();
  await ed.keyboard.press('Escape');
  assert(!await dirty(ed));
  console.log('PASS project privacy default and one-report override');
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
  await ed.getByLabel('Affected build', { exact: true }).fill('TestBuild');
  await input.fill('Private draft');
  await ed.getByText('Local drafts', { exact: true }).click();
  await ed.getByText('Save draft', { exact: true }).click();
  await ed.getByText('Draft saved until', { exact: false }).waitFor();
  assert(!await dirty(ed));
  const setProject = fields => opts.evaluate(async fields => {
    const { settings } = await chrome.storage.sync.get('settings');
    Object.assign(settings.profiles[0], fields);
    await chrome.storage.sync.set({ settings });
  }, fields);
  await setProject({ customerNo: 'QA-NEW', reportFields: [] });
  await ed.reload();
  await ed.getByRole('button', { name: /QA-NEW/ }).click();
  await ed.getByText('Preview export', { exact: true }).click();
  assert(!(await ed.locator('dialog pre').innerText()).includes('TestBuild'));
  await ed.keyboard.press('Escape');
  await ed.getByText('Local drafts', { exact: true }).click();
  await ed.getByText('Save draft', { exact: true }).click();
  await ed.getByText(/Draft saved until/).waitFor();
  await setProject({ reportFields: ['build'] });
  await ed.reload();
  await ed.getByRole('button', { name: /QA-NEW/ }).click();
  assert.equal(await ed.getByLabel('Affected build', { exact: true }).inputValue(), 'TestBuild');
  console.log('PASS review changed customer and restore hidden answer');
  const changeRecipient = (key, value) => opts.evaluate(async ([key, value]) => {
    const { settings } = await chrome.storage.sync.get('settings');
    settings.profiles[0][key] = [value];
    await chrome.storage.sync.set({ settings });
  }, [key, value]);
  await changeRecipient('emailTo', 'new@example.invalid');
  await ed.reload();
  await ed.getByRole('button', { name: /new@example.invalid/ }).click();
  await ed.waitForFunction(() => document.querySelector('.editor-sidebar textarea')?.value === 'Private draft');
  assert(!await dirty(ed));
  assert.equal(await ed.getByLabel('Affected build', { exact: true }).inputValue(), 'TestBuild');
  assert(!await opts.evaluate(async () => JSON.stringify(await chrome.storage.sync.get('settings')).includes('TestBuild')));
  console.log('PASS store changelog and project fields with local-only answers');
  console.log('PASS draft preserves description across reload');
  const stale = await context.newPage();
  await stale.goto(ed.url());
  await stale.getByRole('button', { name: /new@example.invalid/ }).click();
  await stale.locator('.editor-sidebar textarea').fill('Second writer');
  await input.fill('First writer');
  await ed.getByText('Local drafts', { exact: true }).click();
  await ed.getByText('Save draft', { exact: true }).click();
  await ed.getByText('Draft saved until', { exact: false }).waitFor();
  await stale.getByText('Local drafts', { exact: true }).click();
  await stale.getByText('Save draft', { exact: true }).click();
  await stale.getByText('Keep editing', { exact: true }).click();
  assert(await dirty(stale));
  await stale.getByText('Save draft', { exact: true }).click();
  await stale.getByText('Save as separate draft').click();
  await stale.getByText('Draft saved until', { exact: false }).waitFor();
  assert.notEqual(ed.url(), stale.url());
  await stale.reload();
  await stale.waitForFunction(() => document.querySelector('.editor-sidebar textarea')?.value === 'Second writer');
  stale.once('dialog', dialog => dialog.accept());
  await Promise.all([stale.waitForEvent('close'), stale.locator('button.danger').last().click()]);
  await ed.reload();
  await ed.waitForFunction(() => document.querySelector('.editor-sidebar textarea')?.value === 'First writer');
  console.log('PASS explicit separate draft keeps both writers');
  await input.fill('Retry me');
  await ed.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    let fail = true;
    chrome.downloads.download = async arg => {
      if (fail && arg.filename.endsWith('.json')) {
        fail = false;
        throw new Error('Simulated companion failure');
      }
      return download(arg);
    };
  });
  await ed.getByRole('button', { name: /💾 Save$/ }).click();
  const retry = ed.getByRole('button', { name: 'Retry', exact: true });
  await retry.waitFor();
  assert(await dirty(ed));
  await retry.click();
  await ed.waitForFunction(async () => (await chrome.storage.local.get('history')).history?.length === 1);
  await ed.waitForFunction(() => !document.querySelector('.editor-layout').inert);
  assert.deepEqual(await ed.evaluate(async () => (await chrome.downloads.search({})).map(x => x.mime).sort()),
    ['application/json', 'image/png']);
  assert(!await dirty(ed));
  console.log('PASS retry keeps exactly one PNG and JSON');
  await ed.evaluate(() => {
    window.open = url => { window.mail = url; };
    navigator.clipboard.writeText = async () => { throw new Error('denied'); };
  });
  await ed.getByRole('button', { name: /Copy report/ }).click();
  await ed.locator('.clipboard-fallback').waitFor();
  await changeRecipient('emailTo', 'final@example.invalid');
  ed.once('dialog', dialog => dialog.accept());
  await ed.getByRole('button', { name: /Email report/ }).click();
  await ed.waitForFunction(() => decodeURIComponent(window.mail || '').includes('final@example.invalid'));
  assert.deepEqual(await ed.evaluate(async () => [
    (await chrome.storage.local.get('history')).history.length, (await chrome.downloads.search({})).length,
  ]), [1, 2]);
  await ed.evaluate(async () => {
    const search = chrome.downloads.search.bind(chrome.downloads);
    chrome.downloads.search = q => q.id ? Promise.resolve([]) : search(q);
  });
  await ed.getByRole('button', { name: /Copy report/ }).click();
  await ed.getByText(/A download is unavailable/).waitFor();
  console.log('PASS one export for copy and email, missing file blocks reuse');
  await ed.close();
  const rec = await context.newPage();
  await rec.goto(ext('recorder.html'));
  await rec.getByRole('meter').waitFor();
  await rec.getByText('Start recording', { exact: false }).click();
  await site.bringToFront();
  await rec.locator('button:has-text("Pause")').waitFor();
  await opts.evaluate(() => chrome.runtime.sendMessage({ type: 'recording:command', command: 'mark' }).catch(() => {}));
  await rec.waitForTimeout(1300);
  await rec.bringToFront();
  await rec.locator('button:has-text("Stop")').click();
  await rec.getByText('Recording saved', { exact: false }).waitFor();
  await rec.getByLabel('Marker label').fill('Price mismatch');
  await rec.getByText('Preview export', { exact: true }).click();
  const marker = JSON.parse(await rec.locator('pre').innerText()).moments[0];
  assert.equal(marker.label, 'Price mismatch');
  assert.equal(marker.clip, 1);
  assert(marker.offsetMs >= 0 && marker.offsetMs <= marker.elapsedMs);
  console.log('PASS recording marker reaches reviewed JSON');
  await rec.locator('textarea').first().fill('Video description');
  assert(await dirty(rec));
  await rec.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    chrome.downloads.download = async arg => {
      await new Promise(resolve => setTimeout(resolve, 600));
      return download(arg);
    };
  });
  const save = rec.getByRole('button', { name: /💾 Save$/ });
  await save.dblclick({ delay: 55 });
  await rec.waitForFunction(async () => (await chrome.storage.local.get('history')).history.length >= 2);
  await rec.waitForTimeout(800);
  assert(!await dirty(rec));
  assert.deepEqual(await rec.evaluate(async () => [
    (await chrome.storage.local.get('history')).history.length, (await chrome.downloads.search({})).length,
  ]), [2, 4]);
  console.log('PASS delayed double-click saves a single recording report');
  await changeRecipient('emailCc', 'review@example.invalid');
  await rec.evaluate(() => { window.open = url => { window.mail = url; }; });
  rec.once('dialog', dialog => dialog.dismiss());
  await rec.getByRole('button', { name: /Save.*Email/ }).click();
  await rec.waitForFunction(() => !document.querySelector('button.primary:disabled'));
  assert(!await rec.evaluate(() => window.mail));
  rec.once('dialog', dialog => dialog.accept());
  await rec.getByRole('button', { name: /Save.*Email/ }).click();
  await rec.waitForFunction(() => decodeURIComponent(window.mail || '').includes('review@example.invalid'));
  console.log('PASS CC change requires approval for recording');
  await rec.close();
  const imported = await context.newPage();
  await imported.goto(ext('editor.html?import=1'));
  const picker = imported.locator('input[type=file]');
  await imported.waitForFunction(() => document.querySelector('input[type=file]')?.disabled === false);
  await picker.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('broken') });
  await imported.getByRole('alert').waitFor();
  await picker.setInputFiles({ name: 'private-client-name.jpg', mimeType: 'image/jpeg', buffer: await site.screenshot({ type: 'jpeg' }) });
  await imported.getByText('Preview export', { exact: true }).click();
  const raw = await imported.locator('dialog pre').innerText();
  const report = JSON.parse(raw);
  assert.equal(report.source, 'import');
  assert(!report.environment && !report.capturedAt && !report.pageUrl && !report.pageTitle);
  assert(!raw.includes('private-client-name') && !raw.includes('qa.invalid'));
  console.log('PASS reject corrupt image, import JPEG without tab, device or source name');
  await imported.keyboard.press('Escape');
  await imported.locator('input[type=file]').setInputFiles({
    name: 'second.png', mimeType: 'image/png', buffer: await site.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } }),
  });
  await imported.getByLabel('Caption 1').fill('Before');
  await imported.getByLabel('Caption 2').fill('After');
  await imported.getByText('Reverse order').click();
  await imported.getByText('Preview export', { exact: true }).click();
  const pair = JSON.parse(await imported.locator('dialog pre').innerText());
  await imported.getByText(/Different dimensions/).waitFor();
  assert.deepEqual(pair.images.map(i => i.caption), ['After', 'Before']);
  assert.equal(await imported.locator('dialog img').count(), 2);
  await imported.keyboard.press('Escape');
  await imported.getByText('Local drafts', { exact: true }).click();
  await imported.getByLabel('Local label').fill('Pair QA');
  await imported.getByText('Save draft', { exact: true }).click();
  await imported.getByText('Draft saved until', { exact: false }).waitFor();
  await imported.close();
  const popup = await context.newPage();
  await popup.goto(ext('popup.html'));
  const reports = await context.newPage();
  await reports.goto(ext('reports.html'));
  await reports.getByText('Default · Pair QA').waitFor();
  await reports.getByText(/Last edited/).waitFor();
  const reading = context.waitForEvent('page', { predicate: p => p.url().includes('reader.html') });
  await reports.getByText('Open report JSON').click();
  const reader = await reading;
  const pick = obj => reader.locator('input[type=file]').first().setInputFiles({
    name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)),
  });
  const previousHistory = await reader.evaluate(async () => (await chrome.storage.local.get('history')).history);
  const requests = [];
  reader.on('request', request => requests.push(request.url()));
  await pick({ ...pair, description: '<img src=https://qa.invalid/never>', fields: { build: 'QA-97' } });
  await reader.getByText(/QA-97/).waitFor();
  assert.equal(await reader.locator('img,a').count(), 0);
  assert.match(await reader.locator('pre').innerText(), /After/);
  await pick({ ...pair, extensionVersion: '1.0.0' });
  await reader.locator('h2').filter({ hasText: '1.0.0' }).waitFor();
  await pick({ ...pair, schemaVersion: 42 });
  await reader.getByText(/unsupported format version/).waitFor();
  const profile = await opts.evaluate(async () => (await chrome.storage.sync.get('settings')).settings.profiles[0]);
  delete profile.id;
  await pick({ kind: 'usrhelper-profile', version: 1, profile });
  await reader.getByText(/Invalid, unsupported/).waitFor();
  assert.equal(await reader.locator('pre').count(), 0);
  await pick(pair);
  await reader.locator('pre').waitFor();
  await pick({ ...pair, description: 'a'.repeat(2 * 1024 * 1024) });
  await reader.getByText(/Invalid, unsupported/).waitFor();
  assert.equal(await reader.locator('pre').count(), 0);
  assert.deepEqual(await reader.evaluate(async () => (await chrome.storage.local.get('history')).history), previousHistory);
  assert.deepEqual(requests.filter(url => /^https?:/.test(url)), []);
  const clips = { kind: 'screencast', files: ['one.webm', 'middle.webm', 'last.webm'],
    description: 'Legacy', extensionVersion: '0.40.0' };
  await pick(clips);
  const parts = reader.getByRole('combobox');
  await parts.selectOption('2');
  assert.equal(await reader.locator('strong').innerText(), 'middle.webm');
  await reader.getByLabel('Choose local WebM').setInputFiles({
    name: 'one.webm', mimeType: 'video/webm', buffer: Buffer.from('wrong'),
  });
  await reader.getByText(/belongs to another/).waitFor();
  await reader.locator('input').first().setInputFiles({ name: 'marked.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...clips, moments: [{ clip: 3, label: 'End', offsetMs: 0, elapsedMs: 1000 }] })) });
  await reader.locator('strong').filter({ hasText: 'last.webm' }).waitFor();
  assert.equal(await parts.inputValue(), '3');
  await parts.selectOption('2');
  await reader.getByRole('button', { name: /#3/ }).click();
  assert.equal(await parts.inputValue(), '3');
  console.log('PASS marker-free clips and switching back to a marked clip');
  await reader.close();
  console.log('PASS offline report as text, invalid file clears prior report');
  await reports.close();
  const resume = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  await popup.getByText('Resume', { exact: true }).click();
  const reopened = await resume;
  await reopened.getByLabel('Caption 1').waitFor();
  assert.equal(await reopened.getByLabel('Caption 1').inputValue(), 'After');
  await reopened.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    let n = 0;
    chrome.downloads.download = async arg => {
      if (++n === 2) throw new Error('Synthetic write failure on second image');
      return download(arg);
    };
  });
  const before = await reopened.evaluate(async () => (await chrome.downloads.search({})).length);
  await reopened.getByRole('button', { name: /💾 Save$/ }).click();
  await reopened.getByRole('button', { name: 'Retry', exact: true }).click();
  await reopened.waitForFunction(async () => (await chrome.storage.local.get('history')).history?.[0]?.files?.length === 3);
  await reopened.waitForFunction(() => !document.querySelector('.editor-layout').inert);
  assert.equal(await reopened.evaluate(async () => (await chrome.downloads.search({})).length), before + 3);
  console.log('PASS paired draft reopened, failed second image retried without duplication');
  await reopened.getByText('Preview export', { exact: true }).click();
  await reopened.locator('dialog').getByLabel('Reporter details').check();
  await reopened.getByText('Prepare ZIP', { exact: true }).click();
  await reopened.getByText(/report.md · .* B/).waitFor();
  const previewJSON = JSON.parse(await reopened.locator('dialog pre').innerText());
  assert(!previewJSON.reporter);
  const rendered = await reopened.locator('dialog img').evaluateAll(images => Promise.all(images.map(async img =>
    Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())))));
  const zipCount = await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history.length);
  await reopened.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    let fail = true;
    chrome.downloads.download = async arg => {
      if (fail) { fail = false; throw Error('simulate failed archive'); }
      window.packageBytes = Array.from(new Uint8Array(await (await fetch(arg.url)).arrayBuffer()));
      return download(arg);
    };
  });
  await reopened.getByText('Save ZIP', { exact: true }).click();
  await reopened.getByText('Retry', { exact: true }).click();
  await reopened.waitForFunction(() => !document.querySelector('.editor-layout').inert && !!window.packageBytes);
  await reopened.getByText(/\.zip/).first().waitFor();
  const zipped = await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history);
  assert.equal(zipped.length, zipCount + 1);
  assert.equal(zipped[0].files.length, 1);
  const archive = await JSZip.loadAsync(Buffer.from(await reopened.evaluate(() => window.packageBytes)), { checkCRC32: true });
  assert.deepEqual(Object.keys(archive.files), ['image-1.png','image-2.png','report.json','report.md']);
  assert.deepEqual(JSON.parse(await archive.file('report.json').async('string')), previewJSON);
  for (const [i, bytes] of rendered.entries()) {
    assert.deepEqual(await archive.file(previewJSON.files[i]).async('nodebuffer'), Buffer.from(bytes));
  }
  console.log('PASS retried ZIP matches reviewed PNGs and JSON with one history entry');
  const local = await context.newPage();
  await local.goto(ext('reader.html'));
  const outgoing = [];
  local.on('request', r => outgoing.push(r.url()));
  const bytes = Buffer.from(await reopened.evaluate(() => window.packageBytes));
  const loadZip = buffer => local.locator('input').setInputFiles({ name: 'pair.zip', mimeType: 'application/zip', buffer });
  await loadZip(bytes);
  await local.waitForFunction(() => document.images.length === 2 && [...document.images].every(i => i.naturalWidth > 0));
  assert.match(await local.locator('pre').innerText(), /After/);
  await local.getByText('Close report').click();
  await loadZip(bytes.subarray(0, 65));
  await local.getByText(/Invalid, unsupported/).waitFor();
  assert.equal(await local.locator('img').count(), 0);
  assert.deepEqual(outgoing.filter(x => /^https?:/.test(x)), []);
  await local.close();
  console.log('PASS local archive opens two reviewed PNGs and rejects damaged input');
  assert(!(await archive.file('report.md').async('string')).includes('QA-NEW'));
  await reopened.evaluate(() => {
    const search = chrome.downloads.search.bind(chrome.downloads);
    chrome.downloads.search = async q => (await search(q)).map(item => item.mime === 'application/zip'
      ? { ...item, filename: '/tmp/collision (1).zip' } : item);
  });
  await reopened.getByRole('button', { name: /Save another ZIP/ }).click();
  await reopened.waitForFunction(() => !document.querySelector('.editor-layout').inert &&
    document.body.textContent.includes('collision (1).zip'));
  const again = await reopened.evaluate(async () => (await chrome.storage.local.get('history')).history);
  assert.equal(again.length, zipCount + 2);
  assert.deepEqual(again[0].files, ['UsrHelper/collision (1).zip']);
  assert.equal(again[1].files.length, 1);
  console.log('PASS ZIP repeat, name collision and reporter exclusion');
  await reopened.getByText('Edit image 1').click();
  await reopened.getByText('Edit image 2').click();
  reopened.once('dialog', d => d.accept());
  await reopened.getByText('Remove active image').click();
  await reopened.getByText('Preview export', { exact: true }).click();
  await reopened.locator('dialog img').first().waitFor();
  assert.equal(await reopened.locator('dialog img').count(), 1);
  assert(!(await reopened.locator('dialog pre').innerText()).includes('Before'));
  assert.equal(await reopened.locator('canvas').evaluate(c => c.width), 300);
  console.log('PASS ordered pair, captions and removal of original');
  await reopened.keyboard.press('Escape');
  await reopened.locator('input[type=file]').setInputFiles({
    name: 'equal.png', mimeType: 'image/png', buffer: await site.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } }),
  });
  await reopened.getByLabel('Caption 1').waitFor();
  await reopened.getByText('Preview export', { exact: true }).click();
  await reopened.getByText('Compare with slider').click();
  const divider = reopened.getByRole('slider', { name: 'Image divider' });
  await divider.press('ArrowRight');
  assert.equal(await divider.inputValue(), '51');
  await reopened.getByText('Side by side', {exact: true}).click();
  console.log('PASS equal-size keyboard comparison');
  await setProject({ descriptionTemplate: 'Steps:\n\nExpected:\n\nActual:' });
  await site.bringToFront();
  const waiting = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
  await opts.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
  const guided = await waiting;
  await guided.getByText('Use separate fields').click();
  await guided.getByLabel('Steps:', { exact: true }).fill('Open invoice');
  await guided.getByText('Use free text for this report').click();
  assert.equal(await guided.locator('#report-description').inputValue(), 'Steps: Open invoice');
  await guided.getByText('Use separate fields').click();
  await guided.getByText('Preview export', { exact: true }).click();
  assert.equal(JSON.parse(await guided.locator('dialog pre').innerText()).description, 'Steps: Open invoice');
  console.log('PASS optional guided sections preserve text without empty headings');
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
