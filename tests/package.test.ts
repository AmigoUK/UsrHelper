import JSZip from 'jszip';
import { expect, it } from 'vitest';
import { PACKAGE_LIMIT, packageReport } from '../lib/package';
import { readReport } from '../lib/reader';
import { reviewed } from '../lib/reportContext';

const meta = readReport(JSON.stringify({ kind: 'screenshot', description: 'test', extensionVersion: '0.40.0',
  pageUrl: 'https://private.invalid', files: ['client/test.png'], reporter: { customerNo: 'secret' } }));

it.each([false, true])('packages just the reviewed files, pair %s', async pair => {
  const image = new Blob(['masked']);
  const pack = await packageReport(reviewed(meta, { page: true, reporter: true }), image, pair ? image : undefined, k => k);
  const zip = await JSZip.loadAsync(await pack.blob.arrayBuffer(), { checkCRC32: true });
  expect(Object.keys(zip.files)).toEqual(pack.names);
  for (const f of pack.meta.files) expect(await zip.file(f)!.async('string')).toBe('masked');
  const json = await zip.file('report.json')!.async('string');
  expect(readReport(json)).toEqual(pack.meta);
  expect(json + await zip.file('report.md')!.async('string')).not.toMatch(/client|secret|private/);
});
it('rejects large inputs before any image read', async () => {
  await expect(packageReport(meta, { size: PACKAGE_LIMIT + 1 } as Blob, undefined, k => k)).rejects.toThrow('media');
});
