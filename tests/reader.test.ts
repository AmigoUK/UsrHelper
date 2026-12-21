import { expect, it } from 'vitest';
import { MAX_REPORT_BYTES, readReport, readerBody, safeMarkdown } from '../lib/reader';

const sample = { extensionVersion: '0.14.1', kind: 'screenshot', description: '~~~\n![a](https://qa.invalid)', files: ['folder/a.png'] };
it('reads legacy files without rendering imported Markdown', () => {
  const r = readReport(JSON.stringify(sample));
  expect(r.notes).toEqual([]);
  expect(safeMarkdown(readerBody(r, k => k))).toMatch(/^~~~~text\n~~~[\s\S]*\n~~~~\n$/);
});
it.each([{ fields: { build: [] } }, { kind: 'profile' }, { extensionVersion: '99.0.0' },
  { files: ['../x.png'] }, { notes: [{}] }, { emailTo: ['test'] }, { images: [] },
  { description: 'a'.repeat(MAX_REPORT_BYTES) }])('rejects invalid data %#', extra => {
  expect(() => readReport(JSON.stringify({ ...sample, ...extra }))).toThrow();
});
it('renders recording offsets and build', () => {
  const r = readReport(JSON.stringify({ ...sample, kind: 'screencast', files: ['part.webm'], fields: { build: 'test-11' },
    moments: [{ clip: 1, elapsedMs: 12500, offsetMs: 12500, label: 'Check' }] }));
  expect(readerBody(r, k => k)).toMatch(/test-11[\s\S]+part.webm · \+00:12 · Check/);
});
