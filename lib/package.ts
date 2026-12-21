import JSZip from 'jszip';
import { MAX_REPORT_BYTES, readerBody, safeMarkdown } from './reader';
import type { ReportMetadata } from './types';

export const PACKAGE_LIMIT = 32 * 1024 * 1024;

// Only rendered images and the already reviewed metadata enter this function.
// Fixed filenames exclude download directories and user-supplied paths.
export async function packageReport(report: ReportMetadata, png: Blob, second: Blob | undefined,
  t: Parameters<typeof readerBody>[1]) {
  if (report.kind !== 'screenshot' || png.size + (second?.size ?? 0) > PACKAGE_LIMIT) throw Error('media');
  const images = second ? [png, second] : [png];
  const files = images.map((_, i) => 'image-' + (i + 1) + '.png');
  const meta = { ...report, files };
  const json = JSON.stringify(meta, null, 2);
  if (new Blob([json]).size > MAX_REPORT_BYTES) throw Error('metadata');
  const summary = safeMarkdown(readerBody(meta, t));
  const zip = new JSZip();
  for (const [i, image] of images.entries()) zip.file(files[i], await image.arrayBuffer());
  zip.file('report.json', json);
  zip.file('report.md', summary);
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  return { blob, meta, names: [...files, 'report.json', 'report.md'] };
}

export type ReportPackage = Awaited<ReturnType<typeof packageReport>>;
