// Report history in a disposable Chromium profile: two synthetic screenshot
// reports are seeded into chrome.storage.local, so nothing is captured or
// downloaded. The full list on reports.html finds a report by its affected build,
// and a ticket reference saved from a report's row survives a reload and is found
// by the same search. Runs against the build USRHELPER_EXT points at
// (default .output/chrome-mv3):
//
//   xvfb-run -a node scripts/e2e-history.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extension = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const work = await mkdtemp(join(tmpdir(), 'usrhelper-history-'));
let context;

// The builds and the ticket reference below appear in no title, URL, description
// or filename, so a search hit can only come from that field.
const seeded = [
  {
    id: 'history-login', profileId: 'default', kind: 'screenshot', createdAt: '2026-12-20T09:30:00.000Z',
    pageTitle: 'Login page', pageUrl: 'https://qa.invalid/login', description: 'Synthetic report about the login form',
    files: ['UsrHelper/UsrHelper_2026-12-20_09-30-00.png'], downloadIds: [900001], build: '9.8.712',
  },
  {
    id: 'history-checkout', profileId: 'default', kind: 'screenshot', createdAt: '2026-12-21T15:45:00.000Z',
    pageTitle: 'Checkout page', pageUrl: 'https://qa.invalid/checkout', description: 'Synthetic report about the checkout total',
    files: ['UsrHelper/UsrHelper_2026-12-21_15-45-00.png'], downloadIds: [900002], build: '10.0.305',
  },
];
const ticket = 'QA-4821';

try {
  context = await chromium.launchPersistentContext(join(work, 'profile'), {
    headless: false, downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--disable-gpu'],
  });
  context.setDefaultTimeout(20000);
  const sw = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  await sw.evaluate(history => chrome.storage.local.set({ history }), seeded);
  const reports = await context.newPage();
  await reports.goto(new URL('reports.html', sw.url()).href);
  const row = title => reports.locator('.card').filter({ hasText: title });
  const count = n => reports.waitForFunction(n => document.querySelectorAll('.card').length === n, n);
  const reference = title => row(title).getByLabel('Ticket reference', { exact: true });
  const search = reports.getByRole('searchbox');
  await count(2);
  // Both reports belong to the default project.
  await reports.getByLabel('All projects').selectOption('id:default');
  await count(2);
  await reports.getByLabel('All projects').selectOption('');
  for (const entry of seeded) {
    await search.fill(entry.build);
    await count(1);
    assert.equal(await row(entry.pageTitle).count(), 1, entry.build + ' lists its own report only');
    await search.fill('');
    await count(2);
  }
  console.log('PASS full history search lists only the report with the searched build');
  // Nothing holds the reference before it is saved.
  await search.fill(ticket);
  await count(0);
  await search.fill('');
  await count(2);
  await reference(seeded[0].pageTitle).fill(ticket);
  await row(seeded[0].pageTitle).getByRole('button', { name: 'Save reference', exact: true }).click();
  await reports.waitForFunction(async ([id, ticket]) => (await chrome.storage.local.get('history')).history
    .some(entry => entry.id === id && entry.ticket === ticket), [seeded[0].id, ticket]);
  const stored = await reports.evaluate(async () => (await chrome.storage.local.get('history')).history);
  // The reference is stored on the edited report only, and every seeded field of both reports stays as it was.
  assert.deepEqual(stored.map(entry => entry.ticket === ticket), [true, false]);
  assert.deepEqual(stored.map((entry, i) => Object.fromEntries(Object.keys(seeded[i]).map(key => [key, entry[key]]))), seeded);
  assert.equal(await reference(seeded[0].pageTitle).inputValue(), ticket);
  assert.equal(await reference(seeded[1].pageTitle).inputValue(), '');
  console.log('PASS Save reference stores the ticket on its own report and leaves the other report unchanged');
  await reports.reload();
  await count(2);
  await search.fill(ticket);
  await count(1);
  assert.equal(await row(seeded[0].pageTitle).count(), 1);
  assert.equal(await reference(seeded[0].pageTitle).inputValue(), ticket);
  console.log('PASS reloaded history search lists the report by its saved ticket reference');
  // A filtered-out original can still be paired. The local reference and free
  // text must stay out of the explicitly copied comparison.
  const followUp = row(seeded[0].pageTitle);
  await followUp.locator('summary').click();
  await followUp.getByLabel('Original report').selectOption(seeded[1].id);
  await followUp.getByLabel('Outcome').selectOption('fixed');
  await followUp.getByText('Save retest').click();
  await reports.waitForFunction(async () => (await chrome.storage.local.get('history')).history[0].retest?.outcome === 'fixed');
  const copy = followUp.getByText('Copy comparison');
  if (!await copy.isVisible()) await followUp.locator('summary').click();
  await reports.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async text => { window.comparison = text; } },
  }));
  await copy.click();
  const comparison = await reports.evaluate(() => window.comparison);
  for (const entry of seeded) {
    assert(comparison.includes(entry.build) && comparison.includes(entry.files[0]));
    assert(!comparison.includes(entry.description));
  }
  assert(!comparison.includes(ticket));
  await search.fill('');
  await count(2);
  reports.once('dialog', dialog => dialog.accept());
  await row(seeded[1].pageTitle).getByText('Remove from history').click();
  await count(1);
  assert.equal(await reports.evaluate(async () => (await chrome.storage.local.get('history')).history[0].retest), undefined);
  console.log('PASS retest comparison and automatic unlink after original removal');
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
