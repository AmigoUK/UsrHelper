// Exercise recovery in an isolated profile with synthetic completed downloads.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-recovery-'));
let context;
try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const page = await context.newPage();
  const ext = path => new URL(path, worker.url()).href;
  await page.goto(ext('reports.html'));
  await page.evaluate(async () => {
    const clips = [];
    for (const index of [3, 2, 1]) {
      const name = 'video' + index + '.webm';
      const url = URL.createObjectURL(new Blob(['sample'], { type: 'video/webm' }));
      const downloadId = await chrome.downloads.download({ url, filename: name });
      clips.push({ name, downloadId, index });
    }
    await chrome.storage.local.set({
      unfinishedRecordings: [{ id: 'interrupted', startedAt: new Date().toISOString(), clips }],
    });
  });
  await page.waitForFunction(async () => (await chrome.downloads.search({ state: 'complete' })).length === 3);
  await page.evaluate(async () => {
    const [session] = (await chrome.storage.local.get('unfinishedRecordings')).unfinishedRecordings;
    await chrome.downloads.erase({ id: session.clips[1].downloadId });
  });
  await page.goto(ext('reports.html?recover=interrupted'));
  await page.getByText(/Parts are missing/).waitFor();
  const project = page.getByRole('combobox');
  await project.selectOption('default');
  await page.locator('textarea').fill('Recovered details');
  const save = page.getByText('Save report JSON', { exact: true });
  // The confirmation may follow an asynchronous file check. Finish cancelling
  // before installing the handler that approves later attempts.
  await Promise.all([
    page.waitForEvent('dialog').then(dialog => dialog.dismiss()),
    save.click(),
  ]);
  assert.equal(await page.evaluate(async () => (await chrome.storage.local.get('history')).history), undefined);
  page.on('dialog', d => d.accept());
  await page.evaluate(async () => {
    await chrome.storage.sync.set({ settings: { profiles: [
      { id: 'another', name: 'New project', emailTo: [], emailCc: [], subfolder: 'Reports' },
    ] } });
  });
  await save.click();
  await page.getByText(/Files or settings changed/).waitFor();
  assert.equal(await project.inputValue(), '');
  await project.selectOption('another');
  await page.evaluate(() => {
    const download = chrome.downloads.download.bind(chrome.downloads);
    let fail = true;
    chrome.downloads.download = async arg => {
      if (fail) {
        fail = false;
        throw Error('Simulated download failure');
      }
      window.meta = await (await fetch(arg.url)).json();
      return download(arg);
    };
  });
  await save.click();
  await page.getByText(/Could not finish/).waitFor();
  await save.click();
  await page.getByText('Report saved in history.').waitFor();
  const data = await page.evaluate(async () => ({
    meta: window.meta, ...await chrome.storage.local.get(['history', 'unfinishedRecordings']),
  }));
  assert.equal(data.history.length, 1);
  assert.equal(data.history[0].profileId, 'another');
  assert.equal(data.unfinishedRecordings, undefined);
  assert.deepEqual(data.meta.files, ['video1.webm', 'video3.webm']);
  assert.match(data.meta.description, /Recovered details[\s\S]*#3/);
  assert.equal(data.meta.reporter, undefined);
  await page.goto(ext('reader.html'));
  await page.locator('input').setInputFiles({
    name: 'report.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data.meta)),
  });
  await page.getByRole('combobox').selectOption('2');
  assert.equal(await page.locator('strong').innerText(), 'video3.webm');
  console.log('PASS missing clip, cancel, removed project, retry, single history entry and clip order');
} finally {
  try { await context?.close(); }
  finally { await rm(work, { recursive: true, force: true }); }
}
