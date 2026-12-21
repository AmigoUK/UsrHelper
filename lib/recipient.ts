import { translate as t } from './i18n';
import { loadSettings } from './storage';
import type { ProjectProfile } from './types';

// Compare the actual arrays synchronously after the last settings read.
// Never substitute the new default for a deleted project.
export async function checkedRecipient(original: ProjectProfile, files: string[]) {
  const read = async () => (await loadSettings()).profiles.find(p => p.id === original.id);
  const identity = (p: ProjectProfile) => JSON.stringify([p.emailTo, p.emailCc, p.customerNo, p.name]);
  try {
    const current = await read();
    if (current && identity(current) === identity(original)) return current;
    if (current) {
      if (!window.confirm([t('recipient.review'), ...files, current.name, current.customerNo,
        t('popup.history.to') + ' ' + (current.emailTo.join(', ') || '—'),
        'CC: ' + (current.emailCc.join(', ') || '—')].join('\n'))) return;
      const final = await read();
      if (final && identity(final) === identity(current)) return final;
    }
  } catch (error) {
    console.error(error);
  }
  window.alert(t('recipient.failed'));
}
