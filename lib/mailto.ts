import { fieldLines } from './reportFields';
import { momentLines } from './moments';
import type { ReportMetadata } from './types';

/** Conservative cap — long mailto: URLs break in some mail clients. */
export const MAILTO_MAX_LENGTH = 6000;

export interface MailtoInput {
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  truncationNote?: string;
  essentials?: string;
  excerpt?: string;
}

export function buildMailtoUrl({ to, cc, subject, body, truncationNote, essentials, excerpt }: MailtoInput): string {
  const params = new URLSearchParams();
  if (cc.length > 0) params.set('cc', cc.join(','));
  params.set('subject', subject);

  const encodeUrl = (b: string) => {
    const p = new URLSearchParams(params);
    p.set('body', b);
    // URLSearchParams encodes spaces as '+'; mail clients expect %20.
    return `mailto:${to.join(',')}?${p.toString().replaceAll('+', '%20')}`;
  };

  const full = encodeUrl(body);
  if (full.length <= MAILTO_MAX_LENGTH) return full;
  const footer = [truncationNote, essentials].filter(Boolean).join('\n\n');
  if (encodeUrl(footer).length > MAILTO_MAX_LENGTH) return '';
  // Search a bounded prefix by code point so we never split an emoji.
  const chars = Array.from((excerpt ?? body).slice(0, MAILTO_MAX_LENGTH + 2));
  let low = 0;
  let high = Math.min(chars.length, MAILTO_MAX_LENGTH);
  let best = encodeUrl(footer);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = encodeUrl(chars.slice(0, mid).join('') + '\n\n' + footer);
    if (candidate.length <= MAILTO_MAX_LENGTH) {
      best = candidate;
      low = mid;
    } else high = mid - 1;
  }
  return best;
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function mailSummary(meta: Pick<ReportMetadata, 'files' | 'fields' | 'description' | 'reporter'>, t: Translate) {
  const archive = meta.files.some(f => f.toLowerCase().endsWith('.zip'));
  const customer = meta.reporter?.customerNo;
  return {
    truncationNote: t(archive ? 'mailto.zipNote' : 'mailto.truncated'),
    excerpt: meta.description,
    essentials: [customer && '#' + customer, ...fieldLines({ build: meta.fields?.build }, t),
      t('mailto.attachReminder', { files: meta.files.join(', ') })].filter(Boolean).join('\n'),
  };
}

/** Builds the plain-text email body from report metadata. */
export function buildReportBody(meta: ReportMetadata, t: Translate): string {
  const lines: string[] = [];
  if (meta.description.trim()) {
    lines.push(meta.description.trim(), '');
  }
  const reporterLine = formatReporter(meta);
  if (reporterLine) lines.push(`${t('meta.reporter')}: ${reporterLine}`);
  if (meta.source === 'import') lines.push(t('image.source'));
  if (meta.environment) {
    lines.push(`${t('meta.pageUrl')}: ${meta.pageUrl}`);
    lines.push(`${t('meta.pageTitle')}: ${meta.pageTitle}`);
    lines.push(`${t('meta.capturedAt')}: ${meta.capturedAt}`);
    lines.push(
      `${t('meta.environment')}: ${[meta.environment.platform, meta.environment.architecture, meta.environment.browser]
        .filter(Boolean)
        .join(' | ')} | screen ${meta.environment.screenResolution} | viewport ${meta.environment.viewport}`,
      `${t('meta.userAgent')}: ${meta.environment.userAgent}`,
    );
  }
  lines.push(...fieldLines(meta.fields, t));
  meta.images?.forEach((item, i) => lines.push((i + 1) + '. ' + meta.files[i] + ' — ' + item.caption));
  if (meta.moments?.length) lines.push('', t('mark.list'), ...momentLines(meta, t('mark.missing')));
  if (meta.notes.length > 0) {
    lines.push('', `${t('meta.notes')}:`);
    for (const note of meta.notes) {
      lines.push(`  ${note.index}. ${note.text.replace(/\n/g, ' ')}`);
    }
  }
  if (meta.consoleErrors.length > 0) {
    lines.push('', `${t('meta.consoleErrors')}:`);
    for (const err of meta.consoleErrors.slice(-10)) {
      lines.push(`  [${err.at}] ${err.message}`);
    }
  }
  lines.push('', t('mailto.attachReminder', { files: meta.files.join(', ') }));
  return lines.join('\n');
}

function formatReporter(meta: ReportMetadata): string {
  const r = meta.reporter;
  if (!r) return '';
  return [
    [r.firstName, r.lastName].filter(Boolean).join(' '),
    r.company,
    r.customerNo && `#${r.customerNo}`,
    r.anyDesk && `AnyDesk: ${r.anyDesk}`,
  ]
    .filter(Boolean)
    .join(' | ');
}
