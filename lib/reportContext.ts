import type { ClickPathEntry, ConsoleErrorEntry, Settings } from './types';

interface CapturedContext {
  clickPath: ClickPathEntry[];
  consoleErrors: ConsoleErrorEntry[];
}

/**
 * Applies the privacy toggles to the context captured alongside a screenshot.
 * Whatever this drops never reaches the companion .json or the email body.
 * Settings that have not loaded yet are treated as "collect nothing".
 */
export function filterReportContext(
  settings: Pick<Settings, 'trackClickPath' | 'captureConsoleErrors'> | null | undefined,
  record: CapturedContext,
): CapturedContext {
  return {
    clickPath: settings?.trackClickPath ? [...record.clickPath] : [],
    consoleErrors: settings?.captureConsoleErrors ? [...record.consoleErrors] : [],
  };
}

/** Keep the address exactly as captured up to the first query or fragment delimiter. */
export function omitUrlDetails(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

export type Exclusions = Partial<Record<'reporter' | 'page' | 'clicks' | 'errors', boolean>>;

export function reviewed(meta: import('./types').ReportMetadata, omit: Exclusions) {
  const result = { ...meta };
  if (omit.reporter) delete result.reporter;
  if (omit.page) result.pageUrl = result.pageTitle = '';
  if (omit.clicks) result.clickPath = [];
  if (omit.errors) result.consoleErrors = [];
  return result;
}

export const privacyKeys = ['reporter', 'page', 'details', 'clicks', 'errors'] as const;
export type PrivacyKey = typeof privacyKeys[number];

// Resuming or moving a draft must never undo a previous exclusion.
export function projectPrivacy(keys: PrivacyKey[] = [], previous: Exclusions = {}, details = false) {
  const omit = { ...previous };
  for (const key of privacyKeys) {
    if (key !== 'details' && keys.includes(key)) omit[key] = true;
  }
  return { omit, omitDetails: details || keys.includes('details') };
}
