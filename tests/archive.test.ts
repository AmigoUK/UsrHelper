import JSZip from 'jszip';
import { it, expect } from 'vitest';
import { MAX_ARCHIVE_BYTES, readPackage } from '../lib/archive';

it('rejects oversized input before reading it', async () => {
  await expect(readPackage({ size: MAX_ARCHIVE_BYTES + 1 } as Blob)).rejects.toThrow('Invalid');
});
it.each(['compression','name','extra','dimensions','corrupt','mismatch','duplicate'])('rejects %s before decoding', async kind => {
  const zip = new JSZip();
  const png = new Uint8Array(24);
  png.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  png[19] = png[23] = 1;
  if (kind === 'dimensions') png[16] = 1;
  zip.file(kind === 'name' ? 'folder/image-1.png' : 'image-1.png', png);
  if (kind === 'duplicate') zip.file('image-2.png', png);
  zip.file('report.json', JSON.stringify({ extensionVersion: '0.40.0', kind: 'screenshot', description: '',
    files: [kind === 'mismatch' ? 'other.png' : 'image-1.png'] }));
  zip.file('report.md', 'text');
  if (kind === 'extra') zip.file('other', 'extra');
  const bytes = await zip.generateAsync({ type: 'arraybuffer', compression: kind === 'compression' ? 'DEFLATE' : 'STORE' });
  if (kind === 'corrupt') new Uint8Array(bytes)[bytes.byteLength - 22] = 0;
  if (kind === 'duplicate') {
    const b = Buffer.from(bytes);
    for (let i = b.indexOf('image-2.png'); i >= 0; i = b.indexOf('image-2.png')) b[i+6] = 49;
  }
  await expect(readPackage(new Blob([bytes]))).rejects.toThrow('Invalid');
});
