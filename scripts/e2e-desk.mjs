// Manual routing in a disposable profile. Block external requests and intercept tab and clipboard actions.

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
    headless: false,
    downloadsPath: join(work, 'downloads'),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  context.setDefaultTimeout(45000);
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const ext = (path) => new URL(path, sw.url()).href;
  const opts = await context.newPage();
  await opts.goto(ext('options.html'));
  const page = await context.newPage();
  await page.goto(ext('reader.html'));
  const minor = await opts.evaluate(() => Number(chrome.runtime.getManifest().version.split('.')[1]));
  const external = [];
  await context.route(/^https?:/, async (r) => {
    external.push(r.request().url());
    await r.abort();
  });
  await page.evaluate(() => {
    chrome.tabs.create = async ({ url }) => (window.target = url);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (v) => (window.clip = v) } });
  });
  const ticket = {
    reporter: { firstName: 'secret-reporter' },
    kind: 'screenshot',
    extensionVersion: '0.55.0',
    files: ['example.png'],
    description: 'Reviewed details',
    pageTitle: 'secret',
    fields: { build: 'QA-57' },
  };
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'qa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(ticket)) });
  await page.locator('pre').waitFor();
  for (const box of await page.locator('fieldset input[type=checkbox]').all()) await box.check();
  await page.getByText('Prepare ticket', { exact: true }).click();
  for (const [i, url] of [
    'https://support.freshdesk.com/support/tickets/new',
    'https://support.zendesk.com/hc/en-us/requests/new',
    'https://codedoers.atlassian.net/servicedesk/customer/portal/1/group/1/create/1',
  ].entries()) {
    const provider = ['freshdesk', 'zendesk', 'jira'][i];
    await opts.bringToFront();
    await opts.getByLabel('Help desk provider').selectOption(provider);
    await opts.getByLabel('Portal form URL').fill(url);
    if (provider === 'freshdesk' && minor >= 58)
      await opts.getByLabel('Freshdesk mailbox (optional)').fill('desk@example.invalid');
    if (provider === 'jira')
      await opts
        .locator('fieldset')
        .filter({ has: opts.getByText('Jira form fields', { exact: true }) })
        .last()
        .locator('input')
        .nth(2)
        .fill('Release');
    assert.notEqual(
      await opts.evaluate(async () => (await chrome.storage.local.get('desks')).desks?.default?.url),
      url,
    );
    await opts.getByRole('button', { name: 'Save settings' }).first().click();
    await opts.waitForFunction(() => document.querySelector(".toast, [role=alert]"));
    assert.equal(await opts.locator("[role=alert]").count(), 0);
    await opts.waitForFunction(
      async (url) => (await chrome.storage.local.get('desks')).desks?.default?.url === url,
      url,
    );
    await page.bringToFront();
    await page.getByLabel('Ticket body').waitFor({ state: 'detached' });
    await page.getByLabel('Help desk project').selectOption('default');
    await page.getByText('Copy ticket text', { exact: true }).click();
    assert.match(await page.evaluate(() => window.clip), /Reviewed details/);
    assert.doesNotMatch(await page.evaluate(() => window.clip), /secret/);
    await page.getByText('Open portal', { exact: true }).click();
    assert.equal(await page.evaluate(() => window.target), url);
    if (provider === 'jira') {
      await page.getByText('Copy for Summary', { exact: true }).click();
      assert.doesNotMatch(await page.evaluate(() => window.clip), /secret/);
      await page.getByText('Copy for Release', { exact: true }).click();
      assert.equal(await page.evaluate(() => window.clip), 'QA-57');
    }
    if (provider === 'freshdesk' && minor >= 58) {
      const send = page.getByText('Open email app', { exact: true });
      assert(await send.isDisabled());
      await page.getByLabel(/Prepare an email to/).check();
      assert(await send.isEnabled());
      await page.getByLabel('Email subject').fill('Revised');
      assert(await send.isDisabled());
      await page.getByText('Copy full email').click();
      assert.match(await page.evaluate(() => window.clip), /^desk@example.invalid\nRevised/);
    }
    console.log('PASS', provider, url);
  }
  if (minor >= 59) {
    await page.evaluate(() =>
      chrome.storage.local.set({
        history: ['new', 'original'].map((id, i) => ({
          id,
          kind: 'screenshot',
          profileId: 'default',
          pageTitle: id,
          pageUrl: '',
          description: 'QA',
          files: [id + '.png'],
          downloadIds: [],
          createdAt: new Date().toISOString(),
          ...(i ? { ticket: 'QA-59' } : { retest: { originalId: 'original', outcome: 'fixed' } }),
        })),
      }),
    );
    await page.goto(ext('reports.html'));
    await page.evaluate(() => {
      chrome.tabs.create = async ({ url }) => (window.target = url);
    });
    const url = page.getByLabel('Existing ticket URL');
    await url.fill('https://other.atlassian.net/ticket/QA-59');
    const link = page.getByText('Link ticket', { exact: true });
    assert(await link.isDisabled());
    const ticketURL = 'https://codedoers.atlassian.net/servicedesk/customer/portal/1/QA-59';
    await url.fill(ticketURL);
    await link.click();
    await page.getByText('Open linked ticket', { exact: true }).waitFor();
    await page.locator('.card').first().locator('summary').click();
    await page.getByText('Open original to paste update').click();
    await page.waitForFunction((target) => window.target === target, ticketURL);
    await page.evaluate(() =>
      chrome.storage.local.set({
        desks: { default: { provider: 'jira', url: 'https://other.atlassian.net/portal' } },
      }),
    );
    await page
      .getByText(/Portal changed/)
      .first()
      .waitFor();
    assert.equal(await page.getByText('Open linked ticket', { exact: true }).count(), 0);
    console.log('PASS linked retest and changed destination');
  }
  assert.deepEqual(external, []);
} finally {
  await context?.close();
  await rm(work, { recursive: true, force: true });
}
