import { MAX_REPORT_BYTES, readReport } from './reader';
import { saveBlob } from './save';
import type { ReportMetadata } from './types';
import { translate as t } from './i18n';

export class ReportLimit extends Error {
  constructor(message: string, readonly text?: Blob) { super(message); }
}

export function checkedJSON(meta: ReportMetadata) {
  const json = JSON.stringify(meta, null, 2);
  const text = new Blob([json], { type: 'text/plain' });
  if (text.size > MAX_REPORT_BYTES) {
    throw new ReportLimit(t('limit.json', { bytes: text.size, max: MAX_REPORT_BYTES }), text);
  }
  try { readReport(json); }
  catch { throw new ReportLimit(t('limit.fields'), text); }
  return json;
}

export async function explainLimit(error: ReportLimit, folder: string, filename: string) {
  if (error.text && window.confirm(error.message + '\n' + t('limit.text'))) {
    await saveBlob(error.text, folder, filename + '.txt');
  }
}
