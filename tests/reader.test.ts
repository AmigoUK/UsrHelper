import { expect, it } from 'vitest';
import { MAX_REPORT_BYTES, readReport, readerBody, safeMarkdown } from '../lib/reader';

const sample = { extensionVersion: '0.14.1', kind: 'screenshot', description: '~~~\n![a](https://qa.invalid)', files: ['folder/a.png'] };
it('reads legacy files without rendering imported Markdown', () => {
  const r = readReport(JSON.stringify(sample));
  expect(r.notes).toEqual([]);
  expect(safeMarkdown(readerBody(r, k => k))).toMatch(/^~~~~text\n~~~[\s\S]*\n~~~~\n$/);
});
it.each([{ fields: { build: [] } }, { kind: 'profile' }, { schemaVersion: 2 }, { extensionVersion: 'bad' },
  { files: ['../x.png'] }, { notes: [{}] }, { emailTo: ['test'] }, { images: [] },
  { description: 'a'.repeat(MAX_REPORT_BYTES) }])('rejects invalid data %#', extra => {
  expect(() => readReport(JSON.stringify({ ...sample, ...extra }))).toThrow();
});
it('renders recording offsets and build', () => {
  const r = readReport(JSON.stringify({ ...sample, kind: 'screencast', files: ['part.webm'], fields: { build: 'test-11' },
    moments: [{ clip: 1, elapsedMs: 12500, offsetMs: 12500, label: 'Check' }] }));
  expect(readerBody(r, k => k)).toMatch(/test-11[\s\S]+part.webm · \+00:12 · Check/);
});

it.each(['0.0.1', '0.41.0', '1.0.0', '99.0.0'])('reads compatible data from %s', extensionVersion => {
  for (const schemaVersion of [undefined, 1]) {
    const r = readReport(JSON.stringify({ ...sample, schemaVersion, extensionVersion }));
    expect(r.extensionVersion).toBe(extensionVersion);
  }
});

import { checkedJSON } from '../lib/exportCheck';
it('checks pretty-printed bytes including UTF-8 and filenames before save', () => {
  const meta = readReport(JSON.stringify({ ...sample, description: 'ą' }));
  meta.description += 'a'.repeat(MAX_REPORT_BYTES - new Blob([checkedJSON(meta)]).size);
  expect(readReport(checkedJSON(meta))).toEqual(meta);
  meta.files[0] = 'x' + meta.files[0];
  expect(() => checkedJSON(meta)).toThrow('2097153');
});

import { forSharing } from '../lib/reader';
it('omits selected information from text without mutating the source', () => {
  const input = readReport(JSON.stringify({ ...sample, pageTitle: 'secret-title', pageUrl: 'secret-url',
    reporter: { firstName: 'secret-name' }, environment: { userAgent: 'secret-browser' },
    notes: [{index: 1, text: 'secret-note'}], consoleErrors: [{at: 'today', message: 'secret-error'}] }));
  const output = forSharing(input, { reporter: true, environment: true, page: true, notes: true, errors: true });
  expect(safeMarkdown(readerBody(output, k => k))).not.toContain('secret-');
  expect(readerBody(input, k => k)).toContain('secret-name');
  expect(readerBody(forSharing(input, {environment:true}), k => k)).toContain('secret-url');
  expect(output.description).toBe(input.description);
});
