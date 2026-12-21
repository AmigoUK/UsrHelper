import JSZip from 'jszip';
import { checkedJSON, ReportLimit } from './exportCheck';
import { validImageSize } from './imageImport';
import { readerBody, safeMarkdown } from './reader';
import type { ReportMetadata } from './types';

export const PACKAGE_LIMIT = 32 * 1024 * 1024;

// Only rendered images and the already reviewed metadata enter this function.
// Fixed filenames exclude download directories and user-supplied paths.
export async function packageReport(report: ReportMetadata, png: Blob, second: Blob | undefined,
  t: Parameters<typeof readerBody>[1]) {
  if (report.kind !== 'screenshot') throw Error('media');
  const bytes = png.size + (second?.size ?? 0);
  if (bytes > PACKAGE_LIMIT) throw new ReportLimit(t('limit.media', { bytes }));
  const images = second ? [png, second] : [png];
  const files = images.map((_, i) => 'image-' + (i + 1) + '.png');
  const meta = { ...report, files };
  const json = checkedJSON(meta);
  for (const [i, image] of images.entries()) {
    const header = new DataView(await image.slice(0, 24).arrayBuffer());
    const w = header.getUint32(16), h = header.getUint32(20);
    if (!validImageSize(w, h)) throw new ReportLimit(t('limit.png', { n: i + 1, w, h }));
  }
  const summary = safeMarkdown(readerBody(meta, t));
  const zip = new JSZip();
  for (const [i, image] of images.entries()) zip.file(files[i], await image.arrayBuffer());
  zip.file('report.json', json);
  zip.file('report.md', summary);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, meta, names: [...files, 'report.json', 'report.md'] };
}

export type ReportPackage = Awaited<ReturnType<typeof packageReport>>;
