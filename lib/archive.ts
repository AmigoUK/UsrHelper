import JSZip from 'jszip';
import { supportedImage, validImageSize } from './imageImport';
import { PACKAGE_LIMIT } from './package';
import { MAX_REPORT_BYTES, readReport } from './reader';

export const MAX_ARCHIVE_BYTES = PACKAGE_LIMIT + 4 * MAX_REPORT_BYTES;
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid screenshot package');
}

// Accept only the small, flat, uncompressed layout produced by packageReport.
// Check raw names and offsets before the ZIP library normalizes or merges entries.
export async function readPackage(file: Blob) {
  requireValid(file.size >= 22 && file.size <= MAX_ARCHIVE_BYTES);
  const bytes = await file.arrayBuffer();
  const view = new DataView(bytes);
  const u16 = (i: number) => view.getUint16(i, true);
  const u32 = (i: number) => view.getUint32(i, true);
  const name = (start: number, size: number) => new TextDecoder('utf8', { fatal: true, ignoreBOM: true })
    .decode(new Uint8Array(bytes, start, size));
  const end = bytes.byteLength - 22;
  const count = u16(end + 10);
  const directory = u32(end + 16);
  requireValid(u32(end) === 0x06054b50 && !u32(end + 4) && !u16(end + 20) &&
    (count === 3 || count === 4) && u16(end + 8) === count && directory + u32(end + 12) === end);
  const images = count === 3 ? ['image-1.png'] : ['image-1.png', 'image-2.png'];
  let local = 0;
  let central = directory;
  let total = 0;
  for (const expected of [...images, 'report.json', 'report.md']) {
    const size = u32(central + 20);
    const n = expected.length;
    requireValid(u32(central) === 0x02014b50 && !u32(central + 8) && u32(central + 24) === size &&
      u16(central + 28) === n && !u32(central + 30) && !u16(central + 34) &&
      u32(central + 42) === local && name(central + 46, n) === expected);
    requireValid(u32(local) === 0x04034b50 && !u32(local + 6) && u32(local + 14) === u32(central + 16) &&
      u32(local + 18) === size && u32(local + 22) === size && u16(local + 26) === n &&
      !u16(local + 28) && name(local + 30, n) === expected && size > 0);
    if (expected === 'report.json') requireValid(size <= MAX_REPORT_BYTES);
    if (expected.endsWith('.png')) {
      total += size;
      const header = new DataView(bytes, local + 30 + n, size);
      requireValid(total <= PACKAGE_LIMIT && header.getUint32(0) === 0x89504e47 && supportedImage(header));
    }
    local += 30 + n + size;
    central += 46 + n;
  }
  requireValid(local === directory && central === end);
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const report = readReport(await zip.file('report.json')!.async('string'));
  requireValid(report.kind === 'screenshot' && report.files.length === images.length &&
    images.every((file, i) => file === report.files[i]));
  const blobs: Blob[] = [];
  for (const path of images) {
    const blob = new Blob([await zip.file(path)!.async('arraybuffer')], { type: 'image/png' });
    const bitmap = await createImageBitmap(blob);
    try {
      requireValid(validImageSize(bitmap.width, bitmap.height));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
      blobs.push(await canvas.convertToBlob({ type: 'image/png' }));
    } finally { bitmap.close(); }
  }
  return { report, blobs };
}
