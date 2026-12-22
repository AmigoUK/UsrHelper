import { buildReportBody } from './mailto';
import { fieldKeys } from './reportFields';
import type { ReportMetadata } from './types';

export const MAX_REPORT_BYTES = 2 * 1024 * 1024;
type Row = Record<string, unknown>;
const text = (v: unknown) => typeof v === 'string';
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const natural = (v: unknown): v is number => number(v) && Number.isSafeInteger(v) && v >= 0;
function row(v: unknown, keys: readonly string[]): v is Row {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every(k => keys.includes(k));
}
function list(v: unknown, keys: string[], valid: (item: Row) => boolean) {
  return v === undefined || (Array.isArray(v) && v.length <= 5000 && v.every(item => row(item, keys) && valid(item)));
}

export class UnsupportedSchema extends Error {}

export function readReport(input: string): ReportMetadata {
  if (input.length > MAX_REPORT_BYTES || new TextEncoder().encode(input).length > MAX_REPORT_BYTES) throw Error('size');
  const r: unknown = JSON.parse(input);
  if (r && typeof r === 'object' && 'schemaVersion' in r && r.schemaVersion !== 1) {
    throw new UnsupportedSchema();
  }
  const strings = ['description', 'capturedAt', 'pageTitle', 'pageUrl', 'extensionVersion'];
  if (!row(r, [...strings, 'schemaVersion', 'kind', 'files', 'notes', 'fields', 'images', 'moments', 'consoleErrors',
    'clickPath', 'environment', 'reporter', 'source']) ||
    !text(r.extensionVersion) || !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(r.extensionVersion) ||
    !text(r.description) || !strings.every(k => !(k in r) || text(r[k])) ||
    (r.kind !== 'screenshot' && r.kind !== 'screencast') ||
    (r.source !== undefined && r.source !== 'import') ||
    !Array.isArray(r.files) || !r.files.length || r.files.length > (r.kind === 'screenshot' ? 2 : 512) ||
    !r.files.every(f => text(f) && f.length <= 1024 && !/[:\\\x00-\x1f]|(^|\/)\.\.?\/|^\//.test(f)
      && f.toLowerCase().endsWith(r.kind === 'screenshot' ? '.png' : '.webm'))) throw Error('report');
  const count = r.files.length;
  if ((r.fields !== undefined && (!row(r.fields, fieldKeys) || !Object.values(r.fields).every(text))) ||
    (r.reporter !== undefined && (!row(r.reporter, ['customerNo', 'company', 'firstName', 'lastName', 'anyDesk'])
      || !Object.values(r.reporter).every(text))) ||
    (r.environment !== undefined && (!row(r.environment, ['platform', 'architecture', 'browser', 'language',
      'userAgent', 'screenResolution', 'viewport', 'devicePixelRatio']) ||
      !Object.entries(r.environment).every(([k, v]) => k === 'devicePixelRatio' ? number(v) : text(v)))) ||
    !list(r.notes, ['index', 'text'], n => natural(n.index) && text(n.text)) ||
    !list(r.consoleErrors, ['at', 'message', 'source'], e => text(e.at) && text(e.message) &&
      (e.source === undefined || text(e.source))) ||
    !list(r.clickPath, ['x','y','scrollX','scrollY','button','at'], c => text(c.at) &&
      (c.button === 'left' || c.button === 'right' || c.button === 'middle') &&
      [c.x, c.y, c.scrollX, c.scrollY].every(number)) ||
    (r.images !== undefined && (r.kind !== 'screenshot' || !Array.isArray(r.images) || r.images.length !== count)) ||
    !list(r.images, ['caption','source'], i => text(i.caption) && (i.source === 'import' || i.source === 'capture')) ||
    !list(r.moments, ['label','clip','offsetMs','elapsedMs'], m => r.kind === 'screencast' &&
      text(m.label) && natural(m.clip) && m.clip > 0 && m.clip <= count &&
      natural(m.offsetMs) && natural(m.elapsedMs))) throw Error('fields');
  return { notes: [], consoleErrors: [], clickPath: [], pageUrl: '', pageTitle: '', capturedAt: '',
    ...r } as unknown as ReportMetadata;
}

// Fence untrusted text, including any apparent Markdown links or HTML in the report.
export function safeMarkdown(body: string) {
  const fence = '~'.repeat(1 + (body.match(/~+/g) ?? []).reduce((n, s) => Math.max(n, s.length), 2));
  return fence + 'text\n' + body + '\n' + fence + '\n';
}

export const forwardingKeys = ['reporter', 'page', 'environment', 'notes', 'errors'] as const;
export type ForwardExclusions = Partial<Record<typeof forwardingKeys[number], boolean>>;

export function forSharing(report: ReportMetadata, omit: ForwardExclusions) {
  const result = { ...report };
  if (omit.reporter) delete result.reporter;
  if (omit.environment) delete result.environment;
  if (omit.page) result.pageTitle = result.pageUrl = '';
  if (omit.notes) result.notes = [];
  if (omit.errors) result.consoleErrors = [];
  return result;
}

export function readerBody(report: ReportMetadata, t: Parameters<typeof buildReportBody>[1]) {
  const meta = report.environment && { ...report.environment, screenResolution: report.environment.screenResolution ?? '',
    viewport: report.environment.viewport ?? '', userAgent: report.environment.userAgent ?? '' };
  return [report.environment ? '' : [report.pageTitle, report.pageUrl, report.capturedAt].filter(Boolean).join('\n'),
    buildReportBody({ ...report, environment: meta }, t)].filter(Boolean).join('\n\n');
}
