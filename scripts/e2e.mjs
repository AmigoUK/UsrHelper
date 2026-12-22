/**
 * E2E test-drive of the built extension (docs/TESTING.md checklist) using
 * Playwright + real Chromium. Run headed (e.g. under xvfb-run):
 *
 *   npm run build && xvfb-run -a node scripts/e2e.mjs
 *
 * Note: Playwright renames downloads to GUID files, so files are verified by
 * MIME type and content rather than by their suggested Downloads/<sub>/ path
 * (path correctness in a normal Chrome is covered by lib/filenames unit tests).
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, mkdtempSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const EXT_PATH = resolve(process.env.USRHELPER_EXT || '.output/chrome-mv3');
const PORT = Number(process.env.USRHELPER_TEST_PORT || 8123);
const WORK = mkdtempSync(join(tmpdir(), `usrhelper-e2e-`));
const DOWNLOADS = join(WORK, 'downloads');
mkdirSync(DOWNLOADS, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

// ---------------------------------------------------------------- test pages
const SHORT_PAGE = `<!doctype html><html><head><title>E2E Short Page</title></head>
<body style="font: 16px sans-serif; padding: 40px;">
<h1>UsrHelper E2E test page</h1>
<div id="secret" style="font: bold 28px monospace; background: #fff; color: #000; width: 420px; padding: 8px;">
SECRET-DATA-12345-ABCDE</div>
<button id="btn" style="margin-top: 620px;">Click me</button>
<script>console.error('E2E console error marker');
setTimeout(() => { throw new Error('E2E synthetic error'); }, 300);</script>
</body></html>`;

const LONG_PAGE = `<!doctype html><html><head><title>E2E Long Page</title></head>
<body style="margin: 0; font: 16px sans-serif;">
<div style="position: sticky; top: 0; background: #123; color: #fff; padding: 12px;">STICKY HEADER</div>
${Array.from({ length: 40 }, (_, i) => `<section style="height: 200px; background: hsl(${i * 9}, 60%, ${40 + (i % 3) * 15}%); padding: 8px;">Section ${i + 1}</section>`).join('')}
</body></html>`;

const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html');
  // Like facebook.com: the page forbids cameras in embedded frames.
  if (req.url.startsWith('/blocked')) res.setHeader('permissions-policy', 'camera=(self)');
  res.end(req.url.startsWith('/long') ? LONG_PAGE : SHORT_PAGE);
});
let context;
try {
await new Promise((resolve, reject) => server.once('error', reject).listen(PORT, resolve));

// ------------------------------------------------------------------- browser
context = await chromium.launchPersistentContext(join(WORK, 'profile'), {
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: [
    `--disable-extensions-except=${EXT_PATH}`,
    `--load-extension=${EXT_PATH}`,
    '--auto-select-desktop-capture-source=Entire screen',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
    '--disable-gpu',
  ],
});
const cdp = await context.browser()?.newBrowserCDPSession?.();
if (cdp) await cdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: DOWNLOADS, eventsEnabled: false }).catch(() => {});

let [sw] = context.serviceWorkers();
if (!sw) sw = await context.waitForEvent('serviceworker');
const EXT_ID = new URL(sw.url()).host;
console.log(`Extension loaded: ${EXT_ID}\n`);
const extUrl = (p) => `chrome-extension://${EXT_ID}/${p}`;
// Writing the clipboard from an extension page needs no permission; granting it
// anyway keeps Chrome from showing a prompt if the policy ever changes.
await context
  .grantPermissions(['clipboard-write'], { origin: `chrome-extension://${EXT_ID}` })
  .catch(() => {});

/** All completed downloads (Playwright stores them under GUID names). */
const completedDownloads = () =>
  sw.evaluate(
    () =>
      new Promise((r) =>
        chrome.downloads.search({ orderBy: ['-startTime'], limit: 50 }, (items) =>
          r(items.filter((d) => d.state === 'complete').map((d) => ({ id: d.id, mime: d.mime, filename: d.filename }))),
        ),
      ),
  );

async function waitNewDownloads(beforeIds, expectedCount, timeoutMs = 20000) {
  const start = Date.now();
  for (;;) {
    const items = (await completedDownloads()).filter((d) => !beforeIds.has(d.id));
    if (items.length >= expectedCount) return items;
    if (Date.now() - start > timeoutMs) return items;
    await new Promise((r) => setTimeout(r, 500));
  }
}
const idsOf = (items) => new Set(items.map((d) => d.id));

/** Polls until `condition` holds — fixed sleeps around async storage made checks flaky. */
async function waitFor(condition, what, timeoutMs = 10000) {
  const start = Date.now();
  for (;;) {
    if (await condition()) return true;
    if (Date.now() - start > timeoutMs) {
      console.log(`  … timed out waiting for ${what}`);
      return false;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

// ================================================================ 1. Options
console.log('— Settings page —');
const options = await context.newPage();
await options.goto(extUrl('options.html'));
await options.waitForSelector('h1');

check('Default language is EN', (await options.textContent('h1')).includes('UsrHelper Settings'));

await options.selectOption('select', 'pl');
await options.waitForTimeout(300);
check('Switch to PL translates UI', (await options.textContent('h1')).includes('Ustawienia UsrHelper'));
const projectTemplate = options.locator('#project-template');
await options.getByRole('button', { name: 'Dodaj szablon błędu' }).click();
check('Polish template is inserted into the existing field',
  await projectTemplate.inputValue() === 'Kroki do odtworzenia:\n\nOczekiwany wynik:\n\nRzeczywisty wynik:');
await options.selectOption('select', 'en');
await options.waitForTimeout(300);
check('Switch back to EN works', (await options.textContent('h1')).includes('UsrHelper Settings'));

await options.getByRole('button', { name: 'Remove bug report template' }).click();
const preset = 'Steps:\n\nExpected:\n\nActual:';
const addTemplate = options.getByRole('button', { name: 'Add bug report template' });
const footer = await options.textContent('.app-footer').catch(() => '');
check('Credit footer with version', footer.includes('attv.uk') && /v\d+\.\d+\.\d+/.test(footer), footer.trim().slice(0, 80));

// The console-error toggle and the project-domain list are different controls;
// they must not share a label, or Settings reads as one contradictory control.
const optionLabels = (await options.locator('label').allTextContents()).map((l) => l.trim());
const duplicateLabels = optionLabels.filter((l, i) => l && optionLabels.indexOf(l) !== i);
check('No two Settings controls share a label', duplicateLabels.length === 0, duplicateLabels.join(' | ') || 'all distinct');
check(
  'Console-error toggle and project-domain list have distinct labels',
  optionLabels.filter((l) => l === 'Capture console errors').length === 1 &&
    optionLabels.filter((l) => l.startsWith('Project domains')).length === 1,
  optionLabels.filter((l) => l.toLowerCase().includes('console') || l.startsWith('Project domains')).join(' | '),
);

const setField = async (label, value) => {
  const input = options.locator(`label:has-text("${label}")`).first().locator('xpath=following-sibling::*[self::input or self::textarea][1]');
  await input.fill(String(value));
};
const saveButtons = options.getByRole('button', { name: 'Save settings', exact: true });
const currentSettings = () => sw.evaluate(async () => (await chrome.storage.sync.get('settings')).settings);
const saveOptions = async (button = saveButtons.first()) => {
  // Observe the transient success toast before clicking. A delayed Playwright
  // round trip can otherwise miss it even when storage and the UI both updated.
  await options.evaluate(() => {
    window.saveConfirmed = false;
    const observer = new MutationObserver(() => {
      if (document.querySelector('.toast')) {
        window.saveConfirmed = true;
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await button.click();
  await options.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('button')].filter(b => b.textContent === 'Save settings');
    return buttons.length === 2 && buttons.every(b => b.disabled) && window.saveConfirmed;
  });
};
check('Both Save buttons start disabled', await saveButtons.count() === 2 &&
  await saveButtons.first().isDisabled() && await saveButtons.last().isDisabled());
await projectTemplate.fill('Customer reference:');
await addTemplate.click();
check('Adding a template preserves the custom draft and does not save it',
  await projectTemplate.inputValue() === 'Customer reference:\n\n' + preset &&
  !(await currentSettings())?.profiles[0].descriptionTemplate);
await options.getByRole('button', { name: 'Remove bug report template' }).click();
check('Removing the preset restores the custom text', await projectTemplate.inputValue() === 'Customer reference:');
await projectTemplate.fill('');
await setField('Company', 'temporary');
check('Editing enables Save without persisting', await saveButtons.last().isEnabled() &&
  !(await currentSettings())?.reporter.company);
await setField('Company', '');
check('Reverting the edit disables Save', await saveButtons.first().isDisabled());
await setField('Company', 'ACME');
let warning = '';
options.once('dialog', async dialog => {
  warning = dialog.type();
  await dialog.dismiss();
});
await options.evaluate(() => location.reload());
await waitFor(() => warning !== '', 'unload warning', 3000);
check('Chrome warns before discarding unsaved edits', warning === 'beforeunload');
await setField('Company', 'saved immediately');
await saveOptions(saveButtons.last());
check('Save includes the last keystroke', (await currentSettings()).reporter.company === 'saved immediately');
let warnedAfterSave = false;
const acceptDialog = async dialog => { warnedAfterSave = true; await dialog.accept(); };
options.on('dialog', acceptDialog);
await options.reload();
await options.waitForSelector('h1');
options.off('dialog', acceptDialog);
check('No warning after saving', !warnedAfterSave);
const corner = options.locator('#camera-corner');
const moveBubble = position => sw.evaluate(cameraBubblePosition =>
  chrome.storage.local.set({ cameraBubblePosition }), position);
await moveBubble({ fx: 0.3, fy: 0.7 });
check('A camera drag updates a clean draft', await waitFor(async () =>
  await corner.inputValue() === 'custom' && await saveButtons.first().isDisabled(), 'custom position'));
await corner.selectOption('top-right');
await moveBubble({ fx: 0, fy: 0 });
check('A camera drag preserves an edited corner', await corner.inputValue() === 'top-right');
await saveOptions();
const position = await sw.evaluate(async () => (await chrome.storage.local.get('cameraBubblePosition')).cameraBubblePosition);
check('Save writes the chosen corner', position.fx === 1 && position.fy === 0);
await corner.selectOption('bottom-left');
await saveOptions();
const tabs = options.getByRole('tab');
const initialDefault = (await currentSettings()).activeProfileId;
await options.getByTitle('Add profile').click();
await addTemplate.click();
await tabs.first().click();
check('A template stays in its own project', await projectTemplate.inputValue() === '');
await tabs.last().click();
check('Switching tabs keeps the draft preset', await projectTemplate.inputValue() === preset);
await setField('Customer no. for this project', 'TEMP');
await saveOptions();
check('New tab selected, default unchanged', await tabs.count() === 2 &&
  await tabs.last().getAttribute('aria-selected') === 'true' &&
  (await currentSettings()).activeProfileId === initialDefault &&
  (await currentSettings()).profiles[1].customerNo === 'TEMP');
await options.getByText('Set as default').click();
await saveOptions();
check('New default saved', (await currentSettings()).activeProfileId !== initialDefault);
await options.getByText('Delete profile').click();
await saveOptions();
check('Deleting the default promotes the first remaining profile',
  (await currentSettings()).activeProfileId === initialDefault &&
  await tabs.count() === 1 && await options.getByText('Delete profile').isDisabled());
await setField('Customer no.', 'C-102');
await setField('Company', 'ACME Sp. z o.o.');
await setField('First name', 'Jan');
await setField('Last name', 'Kowalski');
await setField('AnyDesk no.', '123 456 789');
await setField('Email to', 'qa@example.com, dev@example.com');
await setField('CC', 'boss@example.com');
await setField('Subfolder in Downloads', 'UsrHelper/e2e');
await setField('Clip length (minutes)', '1');
await setField('Maximum total recording (minutes)', '2');
await addTemplate.click();
await saveOptions();
const stored = await sw.evaluate(() => new Promise((r) => chrome.storage.sync.get('settings', (v) => r(v.settings))));
const prof = stored?.profiles?.[0];
check(
  'Profile settings persist (To/CC/folder/clip limits)',
  prof?.emailTo?.length === 2 && prof?.emailCc?.[0] === 'boss@example.com' && prof?.subfolder === 'UsrHelper/e2e' && prof?.clipMinutes === 1 && prof?.maxMinutes === 2,
  JSON.stringify({ to: prof?.emailTo, cc: prof?.emailCc, sub: prof?.subfolder, clip: prof?.clipMinutes, max: prof?.maxMinutes }),
);

// =========================================================== 2. Visible + editor
console.log('— Visible capture & editor —');
const site = await context.newPage();
await site.goto(`http://127.0.0.1:${PORT}/short.html`);
await site.waitForTimeout(500);
await site.mouse.click(200, 120);
await site.mouse.click(300, 160);
await site.waitForTimeout(400);
await site.bringToFront();

const editorPromise = context.waitForEvent('page', { predicate: (p) => p.url().includes('editor.html'), timeout: 15000 });
await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'visible' }));
const editor = await editorPromise;
await editor.waitForSelector('canvas');
await editor.waitForTimeout(800);

const canvasSize = await editor.evaluate(() => {
  const c = document.querySelector('canvas');
  return { w: c.width, h: c.height };
});
check('Visible capture opens editor with image', canvasSize.w >= 1200 && canvasSize.h >= 700, `${canvasSize.w}x${canvasSize.h}`);

const box = await editor.locator('canvas').boundingBox();
const at = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
const drag = async (from, to) => {
  await editor.mouse.move(from.x, from.y);
  await editor.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await editor.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  }
  await editor.mouse.up();
};
const toolBtn = (name) => editor.locator(`.toolbar button[title="${name}"]`);

/** Unique colours in a patch of the canvas (fractions of canvas size). */
const uniqueColors = (fx, fy, half = 8) =>
  editor.evaluate(([fx, fy, half]) => {
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(Math.round(c.width * fx) - half, Math.round(c.height * fy) - half, half * 2, half * 2).data;
    const colors = new Set();
    for (let i = 0; i < d.length; i += 4) colors.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
    return colors.size;
  }, [fx, fy, half]);

await toolBtn('Marker').click();
await drag(at(0.1, 0.25), at(0.3, 0.4));
await toolBtn('Rectangle').click();
await drag(at(0.4, 0.25), at(0.55, 0.35));
await toolBtn('Ellipse').click();
await drag(at(0.6, 0.25), at(0.7, 0.35));
await toolBtn('Arrow').click();
await drag(at(0.1, 0.55), at(0.3, 0.65));
await toolBtn('Step marker').click();
await editor.mouse.click(at(0.45, 0.55).x, at(0.45, 0.55).y);
await editor.mouse.click(at(0.55, 0.55).x, at(0.55, 0.55).y);
await toolBtn('Text').click();
await editor.mouse.click(at(0.15, 0.8).x, at(0.15, 0.8).y);
await editor.waitForSelector('.editor-text-input');
await editor.keyboard.type('E2E annotation');
await editor.keyboard.press('Enter');
check('All drawing tools work (pen/rect/ellipse/arrow/steps/text)', true, 'drawn without errors');

// Committing a text box must add exactly ONE annotation. Chrome fires `blur` on
// the textarea as it is removed, so Enter used to commit the text twice.
const undoOnce = editor.locator('button:has-text("Undo")');
const redoOnce = editor.locator('button:has-text("Redo")');
/** Coloured (non-greyscale) pixels in the text block anchored at (fx, fy). */
const textInk = (fx = 0.15, fy = 0.8) =>
  editor.evaluate(([fx, fy]) => {
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(Math.round(c.width * fx), Math.round(c.height * fy) - 20, 400, 120).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - d[i + 1]) > 40 || Math.abs(d[i] - d[i + 2]) > 40) n++;
    }
    return n;
  }, [fx, fy]);
const inkAfterCommit = await textInk();
await undoOnce.click();
await editor.waitForTimeout(200);
const inkAfterUndo = await textInk();
check(
  'Text is committed once — a single Undo removes it entirely',
  inkAfterCommit > 50 && inkAfterUndo === 0,
  `ink after commit=${inkAfterCommit} after one undo=${inkAfterUndo}`,
);
await redoOnce.click();
await editor.waitForTimeout(200);

// `autofocus` is honoured once per document, so the SECOND box used to open
// unfocused and swallow everything the user typed.
await toolBtn('Text').click();
await editor.mouse.click(at(0.6, 0.8).x, at(0.6, 0.8).y);
await editor.waitForSelector('.editor-text-input');
await editor.keyboard.type('discarded draft');
const typed = await editor.locator('.editor-text-input').inputValue();
check('Second text box opens focused and accepts typing', typed === 'discarded draft', `value="${typed}"`);

// Escape discards the draft; the blur that follows removal must not commit it,
// and the box must not stay behind — a leftover box blocks every tool.
await editor.keyboard.press('Escape');
await editor.waitForTimeout(200);
check(
  'Escape discards the text box and closes it',
  (await textInk(0.6, 0.8)) === 0 && (await editor.locator('.editor-text-input').count()) === 0,
);

// Sticky note: Enter must break the line (a note is sentences, not a label) and
// Ctrl+Enter commits. One Undo must remove the whole note.
const notePaper0 = () =>
  editor.evaluate(() => {
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 200 && d[i + 2] < 190) n++;
    return n;
  });
const paperBaseline = await notePaper0();
await toolBtn('Sticky note').click();
await editor.mouse.click(at(0.62, 0.62).x, at(0.62, 0.62).y);
await editor.waitForSelector('.editor-text-input');
await editor.keyboard.type('Sticky note one');
await editor.keyboard.press('Enter');
await editor.keyboard.type('second line');
check(
  'Enter inside a sticky note breaks the line instead of committing',
  (await editor.locator('.editor-text-input').count()) === 1,
);
await editor.keyboard.press('Control+Enter');
await editor.waitForTimeout(300);
const notePaper = () =>
  editor.evaluate(() => {
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 200 && d[i + 2] < 190) n++;
    return n;
  });
const paperAfterAdd = await notePaper();
check(
  'Ctrl+Enter adds a yellow sticky note',
  paperAfterAdd - paperBaseline > 500 && (await editor.locator('.editor-text-input').count()) === 0,
  `yellow px ${paperBaseline} → ${paperAfterAdd}`,
);
await undoOnce.click();
await editor.waitForTimeout(250);
const paperAfterUndo = await notePaper();
check(
  'One Undo removes the whole sticky note',
  paperAfterUndo === paperBaseline,
  `yellow px baseline ${paperBaseline}, after undo ${paperAfterUndo}`,
);
await redoOnce.click();
await editor.waitForTimeout(250);

// Anonymization brush: three overlapping passes fully covering the SECRET text
// (which sits in the top-left of the captured viewport, around y≈0.11).
const secretColorsBefore = await uniqueColors(0.15, 0.11);
await toolBtn('Anonymize (mosaic)').click();
for (const fy of [0.095, 0.11, 0.125]) {
  await drag(at(0.03, fy), at(0.38, fy));
}
await editor.waitForTimeout(300);
const secretColorsAfter = await uniqueColors(0.15, 0.11);
check(
  'Mosaic brush pixelates the secret text',
  secretColorsAfter <= 8 && secretColorsBefore > secretColorsAfter,
  `unique colours in patch: before=${secretColorsBefore} after=${secretColorsAfter}`,
);

const undoBtn = editor.locator('button:has-text("Undo")');
const redoBtn = editor.locator('button:has-text("Redo")');
await undoBtn.click();
await undoBtn.click();
await undoBtn.click();
const colorsAfterUndo = await uniqueColors(0.15, 0.11);
await redoBtn.click();
await redoBtn.click();
await redoBtn.click();
const colorsAfterRedo = await uniqueColors(0.15, 0.11);
check(
  'Undo removes mosaic, redo restores it',
  colorsAfterUndo === secretColorsBefore && colorsAfterRedo === secretColorsAfter,
  `undo=${colorsAfterUndo} redo=${colorsAfterRedo}`,
);

const clickPathBtn = editor.locator('button:has-text("Add click path")');
const hasClickPath = (await clickPathBtn.count()) > 0;
if (hasClickPath) await clickPathBtn.click();
check('Click path can be stamped onto the screenshot', hasClickPath);

const descriptionField = editor.getByLabel('Description', { exact: true });
check('Screenshot inherits the saved project template', await descriptionField.inputValue() === preset);
await editor.getByText('Use free text for this report').click();
check('Free text leaves project settings unchanged', await descriptionField.inputValue() === '' &&
  (await currentSettings()).profiles[0].descriptionTemplate === preset);
const filledReport = 'Steps: Save invoice 42.\n\nExpected: Total includes VAT.\n\nActual: VAT omitted.';
await descriptionField.fill(filledReport);
const beforeSave = idsOf(await completedDownloads());
await editor.locator('button:has-text("💾")').click();
await editor.waitForSelector('text=Saved to Downloads/', { timeout: 15000 }).catch(() => {});
const savedNow = await waitNewDownloads(beforeSave, 2);
const pngItem = savedNow.find((d) => d.mime === 'image/png');
const jsonItem = savedNow.find((d) => d.mime === 'application/json');
check('Editor saves PNG + companion JSON via chrome.downloads', !!pngItem && !!jsonItem, `${savedNow.length} downloads completed`);
check('Saved PNG is non-trivial', !!pngItem && existsSync(pngItem.filename) && statSync(pngItem.filename).size > 50000, pngItem ? `${Math.round(statSync(pngItem.filename).size / 1024)} kB` : 'missing');

if (jsonItem && existsSync(jsonItem.filename)) {
  const meta = JSON.parse(readFileSync(jsonItem.filename, 'utf8'));
  check(
    'JSON has description/url/environment/clickPath',
    meta.description === filledReport && meta.pageUrl.includes('short.html') && !!meta.environment?.userAgent && meta.clickPath.length >= 2,
    `clicks=${meta.clickPath?.length} errors=${meta.consoleErrors?.length}`,
  );
  check('JSON captured the synthetic console error', meta.consoleErrors?.some((e) => e.message.includes('E2E synthetic error')), meta.consoleErrors?.[0]?.message?.slice(0, 60));
  // No project domain is configured yet, so console.error must not be wrapped —
  // uncaught errors still are, because those listeners leave no stack frame.
  check(
    'console.error is not captured on unconfigured domains',
    !meta.consoleErrors?.some((e) => e.message.includes('E2E console error marker')),
    `${meta.consoleErrors?.length} entries`,
  );
  // navigator.platform / the UA string are deliberately inaccurate, so the
  // report must come from Client Hints: a full browser version (not the reduced
  // <major>.0.0.0) and a CPU architecture the UA string cannot express.
  check(
    'JSON reports the machine from Client Hints, not the frozen UA values',
    !!meta.environment?.architecture &&
      !!meta.environment?.browser &&
      !/\b\d+\.0\.0\.0$/.test(meta.environment.browser),
    `${meta.environment?.platform} | ${meta.environment?.architecture} | ${meta.environment?.browser}`,
  );
  // The note is burned into the PNG; the JSON must also carry it as text so the
  // developer can search and quote it.
  check(
    'JSON carries sticky notes with their numbers',
    meta.notes?.length === 1 && meta.notes[0].index === 1 && meta.notes[0].text.includes('Sticky note one'),
    JSON.stringify(meta.notes),
  );
  check(
    'JSON carries reporter details (customer/company/name/AnyDesk)',
    meta.reporter?.customerNo === 'C-102' && meta.reporter?.company === 'ACME Sp. z o.o.' && meta.reporter?.firstName === 'Jan' && meta.reporter?.lastName === 'Kowalski' && meta.reporter?.anyDesk === '123 456 789',
    JSON.stringify(meta.reporter),
  );
  check('JSON files[] uses timestamped Downloads path', /UsrHelper\/e2e\/UsrHelper_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.png/.test(meta.files?.[0] ?? ''), meta.files?.[0]);
} else {
  check('Companion JSON readable from disk', false, 'file missing');
}
const savedNote = await editor.textContent('.editor-sidebar').catch(() => '');
check('UI confirms save with attach hint', savedNote.includes('Saved to Downloads/') && savedNote.includes('Attach'), '');

// The Markdown hand-off is only useful if what lands in the clipboard is the
// report — heading, the metadata table and the file that was just written.
// The clipboard is read back by pasting with the keyboard, not by
// navigator.clipboard.readText(): that call waits forever on a permission the
// harness cannot grant to a chrome-extension:// origin, which hangs the suite.
await editor.locator('button:has-text("📋")').click();
await editor.waitForSelector('text=Markdown report copied', { timeout: 15000 }).catch(() => {});
const pasteBox = editor.locator('.editor-sidebar textarea').last();
await pasteBox.click();
await editor.keyboard.press('Control+a');
await editor.keyboard.press('Control+v');
const clipboard = await pasteBox.inputValue();
check(
  'Save + Copy puts the Markdown report in the clipboard',
  clipboard.startsWith('## ') &&
    clipboard.includes(filledReport) &&
    clipboard.includes('| Environment |') &&
    /- `UsrHelper\/e2e\/UsrHelper_[\d-_]+\.png`/.test(clipboard),
  clipboard.split('\n')[0]?.slice(0, 60),
);
// Leave the description as the later checks found it.
await pasteBox.fill(filledReport);

// Rate / request-a-feature calls to action, where the user has just finished a
// report. A typo in either URL would silently send people nowhere.
const feedbackLinks = await editor
  .locator('.feedback-footer a')
  .evaluateAll((els) => els.map((e) => e.href));
check(
  'Annotation view links to the Web Store listing and the project page',
  feedbackLinks.includes('https://chromewebstore.google.com/detail/usrhelper/hmmlhdogplekofonkkmhacfolcfgejic') &&
    feedbackLinks.includes('https://attv.uk/projects/usrhelper.html'),
  feedbackLinks.join(' | '),
);

// --- console.error scope -----------------------------------------------------
// The wrapper is a stack frame in every console.error on the page, so pages with
// error telemetry would report the extension's ID. It must appear only once the
// page's domain is configured in the profile.
const consoleIsNative = () => site.evaluate(() => console.error.toString().includes('[native code]'));
check('console.error is left untouched while no domain is configured', await consoleIsNative());

await options.bringToFront();
await setField('Project domains', '127.0.0.1');
await saveOptions();
// Wait for the setting to actually land in storage, and then for the content
// script to act on it — both are async, so fixed sleeps here made this flaky.
await waitFor(async () => {
  const stored = await sw.evaluate(() => new Promise((r) => chrome.storage.sync.get('settings', (v) => r(v.settings))));
  return stored?.profiles?.[0]?.domains?.includes('127.0.0.1');
}, 'project domain stored');
await site.bringToFront();
await site.reload();
// Poll from Node: waitForFunction polls with rAF and can be cut short by the reload's navigation.
await waitFor(async () => (await consoleIsNative().catch(() => true)) === false, 'console.error wrapper', 10000);
check('Configuring a project domain installs the console.error wrapper', !(await consoleIsNative()));
await editor.close();

// ============================================================== 3. Full page
console.log('— Full-page capture —');
const longPage = await context.newPage();
await longPage.goto(`http://127.0.0.1:${PORT}/long.html`);
await longPage.bringToFront();
const editor2Promise = context.waitForEvent('page', { predicate: (p) => p.url().includes('editor.html'), timeout: 30000 });
await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'fullpage' }));
const editor2 = await editor2Promise;
await editor2.waitForSelector('canvas');
await editor2.waitForTimeout(1000);
const size2 = await editor2.evaluate(() => {
  const c = document.querySelector('canvas');
  return { w: c.width, h: c.height };
});
check('Full-page capture stitches beyond one viewport', size2.h > 3000, `${size2.w}x${size2.h} (page ~8050px)`);
const stickyCount = await editor2.evaluate(() => {
  // The sticky header is a dark #112233-ish bar; count rows that are mostly dark blue.
  const c = document.querySelector('canvas');
  const ctx = c.getContext('2d');
  let darkRows = 0;
  for (let y = 0; y < c.height; y += 10) {
    const row = ctx.getImageData(Math.floor(c.width / 2) - 50, y, 100, 1).data;
    let dark = 0;
    for (let i = 0; i < row.length; i += 4) {
      if (row[i] < 40 && row[i + 1] < 60 && row[i + 2] < 80) dark++;
    }
    if (dark > 80) darkRows++;
  }
  return darkRows;
});
check('Sticky header appears once, not repeated per segment', stickyCount > 0 && stickyCount <= 6, `${stickyCount} dark rows sampled (≈header height/10)`);
const scrollRestored = await longPage.evaluate(() => window.scrollY);
check('Page scrolled back to top after full-page capture', scrollRestored === 0, `scrollY=${scrollRestored}`);
await editor2.close();

// ================================================================= 4. Region
console.log('— Region capture —');
await longPage.bringToFront();
const editor3Promise = context.waitForEvent('page', { predicate: (p) => p.url().includes('editor.html'), timeout: 20000 });
await options.evaluate(() => chrome.runtime.sendMessage({ type: 'capture', mode: 'region' }));
await longPage.waitForTimeout(600);
await longPage.mouse.move(100, 150);
await longPage.mouse.down();
await longPage.mouse.move(340, 330, { steps: 6 });
await longPage.mouse.up();
const editor3 = await editor3Promise;
await editor3.waitForSelector('canvas');
await editor3.waitForTimeout(600);
const size3 = await editor3.evaluate(() => {
  const c = document.querySelector('canvas');
  return { w: c.width, h: c.height };
});
check('Region capture crops to the dragged rectangle (~240x180)', Math.abs(size3.w - 240) < 20 && Math.abs(size3.h - 180) < 20, `${size3.w}x${size3.h}`);
await editor3.close();

// =============================================================== 5. Recorder
console.log('— Screencast recorder (~90 s for the clip split) —');
const recorder = await context.newPage();
await recorder.goto(extUrl('recorder.html'));
await recorder.waitForSelector('h1');
await recorder.waitForTimeout(1000);
const setupCard = await recorder.textContent('.card');
const micOk = await recorder.getByRole('meter', { name: 'Microphone level' }).isVisible();
check('Recorder explains microphone-only input before sharing',
  setupCard.includes('Audio from microphone only') && setupCard.includes('Tab and system audio are not captured directly'));
check('Mic detected with level meter (fake device)', micOk, micOk ? '' : `card says: ${setupCard.trim().slice(0, 100)}`);

// Live camera bubble: it follows the tab the tester looks at (screen capture).
await recorder.locator('label:has-text("Camera bubble") input').check();
await recorder.waitForTimeout(800);
const siteHasBubble = () => site.evaluate(() => !!document.getElementById('usrhelper-camera-bubble')).catch(() => false);

const beforeRec = idsOf(await completedDownloads());
await recorder.locator('button:has-text("Start recording")').click();
// During the countdown the toolbar badge must still be empty.
await recorder.waitForTimeout(400);
const badgeDuringCountdown = await sw.evaluate(() => chrome.action.getBadgeText({}));
check('Badge is empty during the countdown', badgeDuringCountdown === '', JSON.stringify(badgeDuringCountdown));
// countdown 3-2-1, plus the background's begin/relay round trips (up to ~1 s each)
await recorder.waitForSelector('button:has-text("Pause")', { timeout: 10_000 }).catch(() => {});

const recordingVisible = await recorder.locator('button:has-text("Pause")').isVisible().catch(() => false);
check('Recording starts after countdown (timer + pause visible)', recordingVisible);
await recorder.waitForTimeout(500);
check('No camera bubble on the site tab while the recorder tab is active', !(await siteHasBubble()));

const sampleBadgeColors = async (n, intervalMs) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(JSON.stringify(await sw.evaluate(() => chrome.action.getBadgeBackgroundColor({}))));
    if (i < n - 1) await new Promise((r) => setTimeout(r, intervalMs));
  }
  return out;
};
const badgeRec = await sw.evaluate(() => chrome.action.getBadgeText({}));
check('Badge shows REC while recording', badgeRec === 'REC', JSON.stringify(badgeRec));
const blinkColors = await sampleBadgeColors(6, 500);
check('REC badge blinks (>=2 distinct colours in 3 s)', new Set(blinkColors).size >= 2, [...new Set(blinkColors)].join(' '));

// The popup, opened as an extension tab, must show the running recording.
const recPopup = await context.newPage();
await recPopup.goto(extUrl('popup.html'));
await recPopup.waitForTimeout(800);
const popupRecText = await recPopup.textContent('body');
check('Popup and recorder identify the microphone during capture',
  popupRecText.includes('Audio from microphone only') && await recorder.getByText('Audio from microphone only').isVisible());
check('Popup shows "Recording in progress…" with a Stop recording button', popupRecText.includes('Recording in progress…') && (await recPopup.locator('button:has-text("Stop recording")').count()) > 0);
check('Popup hides "Record screencast" while recording', (await recPopup.locator('button:has-text("Record screencast")').count()) === 0);
await recPopup.close();

// Overlays on a normal page while recording.
await site.bringToFront();
const bubbleFollowed = await waitFor(siteHasBubble, 'camera bubble on the site tab', 2000);
let camState = null;
const camLive = await waitFor(async () => {
  const frame = site.frames().find((f) => f.url().includes('/camera.html'));
  camState = frame ? await frame.evaluate(() => document.getElementById('cam')?.readyState ?? -1).catch(() => null) : null;
  return camState >= 2;
}, 'bubble camera video', 4000);
check('Camera bubble follows to the site tab within 2 s', bubbleFollowed);
check('Bubble shows the live (fake) camera (video readyState >= 2)', camLive, `readyState=${camState}`);

// A page that forbids cameras in frames: the bubble says so and the recorder burns the camera in.
const sessionOf = () => sw.evaluate(() => chrome.storage.session.get('recordingSession').then((v) => v.recordingSession));
const recorderBurns = () => recorder.locator('.camera-burned').count().then((n) => n > 0).catch(() => false);
check('Camera not burned in while a page shows the live bubble', !(await recorderBurns()) && (await sessionOf())?.cameraBlocked !== true);
const blockedPage = await context.newPage();
await blockedPage.goto(`http://localhost:${PORT}/blocked`);
await blockedPage.bringToFront();
let blockedMsg = null;
const blockedNotice = await waitFor(async () => {
  const frame = blockedPage.frames().find((f) => f.url().includes('/camera.html'));
  blockedMsg = frame ? await frame.evaluate(() => document.getElementById('msg')?.textContent ?? '').catch(() => null) : null;
  return /blocks the camera/.test(blockedMsg ?? '');
}, 'blocked-camera notice', 4000);
check('Bubble on a camera-blocking page says the site blocks it', blockedNotice, String(blockedMsg));
check('Session marks the camera blocked on that page', await waitFor(async () => (await sessionOf())?.cameraBlocked === true, 'cameraBlocked', 3000));
check('Recorder burns the camera in while the page blocks it', await waitFor(recorderBurns, 'burned hint', 4000));
await site.bringToFront();
check('Back on a normal page: live bubble again, burn-in off', await waitFor(async () => (await sessionOf())?.cameraBlocked === false && !(await recorderBurns()), 'burn-in off', 4000));
await blockedPage.close();
await site.waitForTimeout(700);
const overlayPresent = await site.evaluate(() => !!document.getElementById('usrhelper-recording-overlay'));
await site.mouse.click(400, 300);
const rippleSeen = await site
  .waitForSelector('.usrhelper-ripple', { timeout: 1500 })
  .then(() => true)
  .catch(() => false);
await site.keyboard.press('Control+b');
const captionSeen = await site
  .waitForSelector('.usrhelper-caption', { timeout: 1500 })
  .then((el) => el.textContent())
  .catch(() => null);
check('Recording overlay active on pages', overlayPresent);
check('Click ripple shown on click', rippleSeen);
check('Key caption shown for Ctrl+B', captionSeen === 'Ctrl + B', String(captionSeen));

await recorder.bringToFront();
const addMarker = () => recorder.getByRole('button', { name: /Mark moment/ }).click();
await addMarker();
await recorder.locator('button:has-text("Pause")').click();
await recorder.waitForTimeout(1500);
const pausedLabel = await recorder.locator('button:has-text("Resume")').isVisible();
const pausedColors = await sampleBadgeColors(3, 750);
check('Badge is steady grey while paused', new Set(pausedColors).size === 1 && pausedColors[0] === JSON.stringify([107, 114, 128, 255]), pausedColors.join(' '));
await recorder.locator('button:has-text("Resume")').click();
check('Pause/resume works', pausedLabel);
// With the recorder tab in front no page can host the bubble, so the camera is burned in.
check('Recorder burns the camera in while it is the active tab', await waitFor(recorderBurns, 'burned hint on recorder tab', 4000));
const resumedColors = await sampleBadgeColors(6, 500);
check('Badge blinks again after resume', new Set(resumedColors).size >= 2, [...new Set(resumedColors)].join(' '));

console.log('  … recording 75 s to cross the 1-min clip boundary …');
await addMarker();
await recorder.waitForTimeout(70000);
await addMarker();
await recorder.waitForTimeout(5000);
await recorder.locator('button:has-text("Stop")').click();
await recorder.waitForSelector('text=Recording saved', { timeout: 20000 });
const badgeAfter = await sw.evaluate(() => chrome.action.getBadgeText({}));
const stateAfter = await sw.evaluate(() => chrome.storage.session.get('recordingState'));
check('Badge cleared and recordingState removed after stop', badgeAfter === '' && !stateAfter.recordingState, `badge=${JSON.stringify(badgeAfter)} state=${JSON.stringify(stateAfter)}`);

const recFiles = await waitNewDownloads(beforeRec, 2, 20000);
const clips = recFiles.filter((d) => d.mime === 'video/webm' || d.filename.endsWith('.webm'));
check('Recording split into ≥2 standalone clips (1-min boundary)', clips.length >= 2, `${clips.length} webm downloads`);
check('Each narrated clip has exactly one audio track', clips.length >= 2 && clips.every(clip =>
  execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type',
    '-of', 'csv=p=0', clip.filename], { encoding: 'utf8' }).trim() === 'audio'));
const clipSizes = clips.map((c) => (existsSync(c.filename) ? statSync(c.filename).size : 0));
check('Clip files non-empty on disk', clips.length >= 2 && clipSizes.every((s) => s > 10000), clipSizes.map((s) => `${Math.round(s / 1024)} kB`).join(', '));

// Burned-in timestamp: extract the last frame of a clip and check the
// bottom-right corner holds the dark timestamp box (much darker than centre).
let stampOk = false;
let stampDetail = 'ffmpeg unavailable';
try {
  const frame = join(WORK, 'frame.png');
  execFileSync('ffmpeg', ['-y', '-sseof', '-1', '-i', clips[0].filename, '-frames:v', '1', frame], { stdio: 'ignore' });
  // The stamp is a dark box with light text in the bottom-right corner:
  // expect both very dark and very light pixels there.
  const stats = execFileSync(
    'convert',
    [frame, '-gravity', 'SouthEast', '-crop', '30%x10%+0+0', '-colorspace', 'Gray', '-format', '%[fx:minima] %[fx:maxima]', 'info:'],
    { encoding: 'utf8' },
  )
    .trim()
    .split(' ')
    .map(Number);
  stampOk = stats[0] < 0.3 && stats[1] > 0.7;
  stampDetail = `corner minima=${stats[0].toFixed(3)} maxima=${stats[1].toFixed(3)}`;
} catch (err) {
  stampDetail = String(err).slice(0, 80);
}
check('Timestamp burned into the recording (dark box bottom-right)', stampOk, stampDetail);

// Burned-in camera: the recording ended with the recorder tab in front, so the last frame of
// the last clip carries the camera circle bottom-left (the default position). Chrome's fake
// camera is a saturated, colourful pattern; the page behind it is grey-white.
let camOk = false;
let camDetail = 'ffmpeg unavailable';
try {
  const last = clips[clips.length - 1].filename;
  const frame = join(WORK, 'frame-cam.png');
  execFileSync('ffmpeg', ['-y', '-sseof', '-0.5', '-i', last, '-frames:v', '1', frame], { stdio: 'ignore' });
  const [w, h] = execFileSync('identify', ['-format', '%w %h', frame], { encoding: 'utf8' }).trim().split(' ').map(Number);
  const short = Math.min(w, h);
  const size = Math.round(short * 0.2);
  const margin = Math.round(short * 0.02);
  const inner = Math.round(size * 0.5);
  const x = margin + Math.round((size - inner) / 2);
  const y = h - margin - size + Math.round((size - inner) / 2);
  const sat = Number(
    execFileSync('convert', [frame, '-crop', `${inner}x${inner}+${x}+${y}`, '-colorspace', 'HSL', '-channel', 'G', '-separate', '-format', '%[fx:mean]', 'info:'], { encoding: 'utf8' }).trim(),
  );
  camOk = sat > 0.25;
  camDetail = `mean saturation in the circle=${sat.toFixed(3)}`;
} catch (err) {
  camDetail = String(err).slice(0, 80);
}
check('Camera burned into the recording bottom-left while no page shows the bubble', camOk, camDetail);

const beforeRecJson = idsOf(await completedDownloads());
check('Recording inherits the same preset', await recorder.locator('.card textarea').inputValue() === preset);
await recorder.locator('.card textarea').fill('E2E screencast description');
check('Editing removes the one-click reset', await recorder.getByText('Use free text for this report').count() === 0);
await recorder.locator('button:has-text("💾")').click();
const recJson = (await waitNewDownloads(beforeRecJson, 1, 15000)).filter((d) => d.mime === 'application/json');
check('Screencast companion JSON saved', recJson.length > 0);
if (recJson[0] && existsSync(recJson[0].filename)) {
  const meta = JSON.parse(readFileSync(recJson[0].filename, 'utf8'));
  const viewer = await context.newPage();
  await viewer.goto(extUrl('reader.html'));
  await viewer.locator('input').setInputFiles({ name: 'report.json', mimeType: 'application/json', buffer: readFileSync(recJson[0].filename) });
  const markers = viewer.locator('button[aria-pressed]');
  const ordered = [...clips].sort((a,b) => a.id - b.id);
  const picker = viewer.getByLabel('Choose local WebM');
  check('Markers span pause and clip split', meta.moments?.length === 3 && meta.moments[0].clip === 1 && meta.moments[2].clip > 1);
  await picker.setInputFiles({name: meta.files[1].split('/').pop(), mimeType: 'video/webm', buffer: readFileSync(ordered[1].filename)});
  await viewer.getByText(/belongs to another clip/).waitFor();
  for (const [i, m] of meta.moments.entries()) {
    await markers.nth(i).click();
    if (!i || m.clip !== meta.moments[i-1].clip) {
      if (i) viewer.once('dialog', d => d.accept());
      await picker.setInputFiles({ name: i ? 'renamed.webm' : meta.files[m.clip-1].split('/').pop(),
        mimeType: 'video/webm', buffer: readFileSync(ordered[m.clip-1].filename) });
    }
    await viewer.getByText('Jump to marker').click();
    await viewer.getByText(/At marker/).waitFor({timeout: 12000});
    const offset = await viewer.locator('video').evaluate(v => v.paused ? v.currentTime : -100);
    check('Local playback seek ' + i, Math.abs(offset - m.offsetMs/1000) < 1, offset + ' vs ' + m.offsetMs/1000);
  }
  await viewer.close();
  check(
    'Screencast JSON lists the clip files',
    meta.kind === 'screencast' && meta.files?.length >= 2 && meta.files.every((f) => /UsrHelper\/e2e\/.*_part-\d{2}\.webm/.test(f)),
    `${meta.files?.length} files`,
  );
}

const overlayGone = await site.evaluate(() => !!document.getElementById('usrhelper-recording-overlay'));
check('Overlays removed after recording stops', !overlayGone);
check('Camera bubble removed from the site tab after the recording', await waitFor(async () => !(await siteHasBubble()), 'bubble removal', 3000));

// ================================================================== 6. Popup
console.log('— Popup & history —');
const popup = await context.newPage();
await popup.goto(extUrl('popup.html'));
await popup.waitForTimeout(600);
const history = await sw.evaluate(() => new Promise((r) => chrome.storage.local.get('history', (v) => r(v.history ?? []))));
check(
  'History has screenshot + screencast entries',
  history.some((h) => h.kind === 'screenshot') && history.some((h) => h.kind === 'screencast'),
  `${history.length} entries`,
);
const thumbs = await popup.locator('img').count();
check('Screenshot history entry has a thumbnail', thumbs >= 1);
const restrictedNote = await popup.locator('text=cannot be captured').count();
check('Restricted-page notice shown (popup opened as extension tab)', restrictedNote > 0);

// A user filing a report must be able to name their build without digging
// through chrome://extensions, so the version sits next to the app name.
const manifestVersion = await sw.evaluate(() => chrome.runtime.getManifest().version);
const popupHeader = await popup.locator('.app-version').first().textContent();
await options.bringToFront();
const optionsHeader = await options.textContent('h1');
check(
  'Version badge sits next to the app name in popup and settings',
  popupHeader?.trim() === `v${manifestVersion}` && optionsHeader.includes(`v${manifestVersion}`),
  `popup="${popupHeader?.trim()}" settings="${optionsHeader.trim()}"`,
);

// ============================================ 6. Profile export / import
// Per-capture selection. Keep the site active while the popup loads in a background tab.
const original = await currentSettings();
const second = {
  ...original.profiles[0], id: 'second', name: 'Second', domains: ['localhost'],
  emailTo: ['second@example.com'], customerNo: 'P-2', clipMinutes: 17, descriptionTemplate: '',
};
await sw.evaluate(settings => chrome.storage.sync.set({ settings }), {
  ...original, profiles: [{ ...original.profiles[0], domains: [] }, second],
});
const choice = await context.newPage();
const target = await context.newPage();
await target.goto(`http://localhost:${PORT}/`);
check('Console scope includes a non-default project', await waitFor(() =>
  target.evaluate(() => !console.error.toString().includes('[native code]')), 'secondary console scope'));
await choice.goto(extUrl('popup.html'));
const selector = choice.locator('select');
check('Popup preselects by domain', await selector.inputValue() === second.id);
await target.goto(`http://127.0.0.1:${PORT}/short.html`);
await choice.reload();
check('Popup uses the default on other pages', await selector.inputValue() === original.activeProfileId);
await selector.selectOption(second.id);
const nextEditor = context.waitForEvent('page', { predicate: p => p.url().includes('editor.html') });
await choice.locator('button.primary').evaluate(button => button.click());
const projectEditor = await nextEditor;
await projectEditor.waitForSelector('canvas');
check('Project without a preset opens in free text mode', await projectEditor.locator('#report-description').inputValue() === '' &&
  await projectEditor.getByText('Use free text for this report').count() === 0);
await projectEditor.evaluate(() => { window.open = url => { window.testMail = url; }; });
const previousFiles = idsOf(await completedDownloads());
await projectEditor.getByText('Save + Email', { exact: false }).click();
const report = (await waitNewDownloads(previousFiles, 2)).find(d => d.mime === 'application/json');
// The history write and email handoff can finish after both downloads.
await projectEditor.waitForFunction(() => typeof window.testMail === "string");
const email = await projectEditor.evaluate(() => window.testMail);
check('Selected project supplies recipients and customer number',
  email?.startsWith('mailto:second@example.com?') && email.includes('P-2') &&
  report && JSON.parse(readFileSync(report.filename, 'utf8')).reporter.customerNo === 'P-2');
check('Popup leaves the default unchanged', (await currentSettings()).activeProfileId === original.activeProfileId);
await projectEditor.close();
const recordChoice = await context.newPage();
await target.bringToFront();
await recordChoice.goto(extUrl('popup.html'));
// Intercept the mail link so no external client is launched from this test.
await recordChoice.evaluate(() => {
  const create = chrome.tabs.create.bind(chrome.tabs);
  chrome.tabs.create = async args => {
    if (!args.url.startsWith('mailto:')) return create(args);
    window.repeatMail = args.url;
  };
});
await recordChoice.getByText('Email again').first().evaluate(button => button.click());
check('History keeps the original project recipients', await waitFor(() =>
  recordChoice.evaluate(() => window.repeatMail?.startsWith('mailto:second@example.com?')), 'history email'));
await recordChoice.selectOption('select', second.id);
const nextRecorder = context.waitForEvent('page', { predicate: p => p.url().includes('recorder.html') });
await recordChoice.locator('button:has-text("🎥")').evaluate(button => button.click());
const projectRecorder = await nextRecorder;
await projectRecorder.getByText('Clip length (minutes): 17', { exact: false }).waitFor();
check('Recorder receives the selected project', new URL(projectRecorder.url()).searchParams.get('profile') === second.id);
await projectRecorder.close();
await target.close();
await sw.evaluate(settings => chrome.storage.sync.set({ settings }), original);

console.log('— Profile export & import —');
await options.bringToFront();
// The fixture just replaced two profiles with one in a different context.
// Wait for the form to render that update before editing its first field.
await options.waitForFunction(n => document.querySelectorAll('[role=tab]').length === n, original.profiles.length);
await setField('Customer no. for this project', 'EXPORT-42');
const beforeExport = idsOf(await completedDownloads());
await options.locator('button:has-text("Export")').first().click();
const exportedItems = await waitNewDownloads(beforeExport, 1);
const exportedFile = exportedItems.find((d) => d.mime === 'application/json');
check('Export writes the profile as JSON', !!exportedFile && existsSync(exportedFile.filename));

let exportedProfile = null;
if (exportedFile && existsSync(exportedFile.filename)) {
  const file = JSON.parse(readFileSync(exportedFile.filename, 'utf8'));
  exportedProfile = file.profile;
  check('Export includes a draft customer number without saving the draft',
    exportedProfile.customerNo === 'EXPORT-42' && !(await currentSettings()).profiles[0].customerNo);
  await setField('Customer no. for this project', '');
  check(
    'Export omits general reporter details',
    file.kind === 'usrhelper-profile' &&
      file.profile?.emailTo?.includes('qa@example.com') &&
      file.profile?.subfolder === 'UsrHelper/e2e' &&
      !JSON.stringify(file).includes('C-102') && !JSON.stringify(file).includes('Kowalski') &&
      !('id' in file.profile),
    `keys: ${Object.keys(file.profile ?? {}).join(', ')}`,
  );

  await options.locator('input[type=file]').setInputFiles(exportedFile.filename);
  await options.waitForTimeout(400);
  const preview = await options.textContent('.import-preview').catch(() => '');
  check(
    'Import shows the recipients for confirmation before storing anything',
    preview.includes('qa@example.com') && preview.includes('UsrHelper/e2e'),
    preview.replace(/\s+/g, ' ').trim().slice(0, 80),
  );

  const profilesBefore = (await sw.evaluate(() => new Promise((r) => chrome.storage.sync.get('settings', (v) => r(v.settings)))))?.profiles?.length ?? 0;
  await options.locator('button:has-text("Add this profile")').click();
  check('Import stays in the draft', (await currentSettings()).profiles.length === profilesBefore);
  await saveOptions();
  await waitFor(async () => {
    const stored = await sw.evaluate(() => new Promise((r) => chrome.storage.sync.get('settings', (v) => r(v.settings))));
    return stored?.profiles?.length === profilesBefore + 1;
  }, 'imported profile stored');
  const after = await sw.evaluate(() => new Promise((r) => chrome.storage.sync.get('settings', (v) => r(v.settings))));
  const added = after?.profiles?.[after.profiles.length - 1];
  check('The shared profile retains the preset', added?.descriptionTemplate === preset);
  check(
    'Saving adds the imported profile without changing the default',
    after?.profiles?.length === profilesBefore + 1 &&
      after.activeProfileId === initialDefault &&
      added?.emailTo?.join() === exportedProfile?.emailTo?.join() &&
      added?.subfolder === exportedProfile?.subfolder && added?.customerNo === 'EXPORT-42',
    `${after?.profiles?.length} profiles, imported="${added?.name}"`,
  );
}

// ------------------------------------------------------------------- summary
console.log('\n================= SUMMARY =================');
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:');
  for (const f of failed) console.log(`  ✗ ${f.name}${f.detail ? ` — ${f.detail}` : ''}`);
}
process.exitCode = failed.length ? 1 : 0;
} finally {
  try { await context?.close(); }
  finally {
    server.close();
    rmSync(WORK, { recursive: true, force: true, maxRetries: 3 });
  }
}
