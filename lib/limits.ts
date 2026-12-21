import { loadSettings } from './storage';
import { translate as t } from './i18n';
import type { SavedFile } from './save';
import type { ProjectProfile } from './types';

export interface Limits { fileMB?: number; totalMB?: number }
export type Size = number | null | undefined;

export function assessSizes(sizes: Size[], limits: Limits) {
  const known = (n: Size): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  const sum = sizes.filter(known).reduce((a, b) => a + b, 0);
  return {
    over: sizes.map(n => known(n) && !!limits.fileMB && n > limits.fileMB * 1_000_000),
    total: sizes.every(known) ? sum : undefined,
    aboveTotal: !!limits.totalMB && sum > limits.totalMB * 1_000_000,
  };
}

export async function fileSize(file: SavedFile): Promise<Size> {
  if (!Number.isInteger(file.downloadId) || file.downloadId < 0) return null;
  try {
    const [item] = await chrome.downloads.search({ id: file.downloadId });
    if (!item?.exists || item.byExtensionId !== chrome.runtime.id || item.state !== 'complete') return null;
    if (item.fileSize >= 0) return item.fileSize;
  } catch { return undefined; }
}

export const sizeText = (size: Size) => size === null ? t('popup.recovery.missing') :
  size === undefined ? t('limit.unknown') : size.toLocaleString() + ' B';

export async function confirmAttachments(profile: ProjectProfile, files: SavedFile[]) {
  const settings = await loadSettings().catch(() => null);
  const limits = settings ? settings.profiles.find(p => p.id === profile.id)?.limits : profile.limits;
  if (!limits?.fileMB && !limits?.totalMB) return true;
  const sizes = await Promise.all(files.map(fileSize));
  const { total, over, aboveTotal } = assessSizes(sizes, limits);
  const lines = files.map(({ path }, i) => path + ' · ' + sizeText(sizes[i]) +
    (over[i] ? ' · ' + t('limit.exceeded', { mb: limits.fileMB! }) : ''));
  lines.push(t('limit.total') + ' · ' + sizeText(total) +
    (aboveTotal ? ' · ' + t('limit.exceeded', { mb: limits.totalMB! }) : ''));
  if (over[0] && files[0].path.endsWith('.zip')) lines.push(t('limit.loose'));
  return window.confirm([...lines, t('limit.proceed')].join('\n'));
}
