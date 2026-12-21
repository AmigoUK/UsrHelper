import { Attachments } from '@/components/Attachments';
import { recipientFingerprint } from '@/lib/profiles';
import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { buildMailtoUrl } from '@/lib/mailto';
import { loadHistory, loadSettings } from '@/lib/storage';

import type { HistoryEntry, ProjectProfile } from '@/lib/types';

async function compose(entry: HistoryEntry, profile: ProjectProfile): Promise<void> {
  const lines = [entry.description, '', entry.pageUrl, '', `Attach: ${entry.files.join(', ')}`]
    .filter((l, i) => l !== '' || i === 1 || i === 3)
    .join('\n');
  const subject = `${profile.subjectPrefix} ${entry.kind === 'screenshot' ? 'Screenshot' : 'Screencast'} — ${
    entry.pageTitle || new Date(entry.createdAt).toLocaleString()
  }`.trim();
  const url = buildMailtoUrl({
    to: profile.emailTo,
    cc: profile.emailCc,
    subject,
    body: lines,
  });
  await chrome.tabs.create({ url });
}

export function HistoryList() {
  const { t } = useT();
  const [expanded, expand] = useState<string>();
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [review, setReview] = useState<{
    entryId: string;
    profiles: ProjectProfile[];
    selected?: ProjectProfile;
  } | null>(null);

  async function reEmail(entry: HistoryEntry) {
    const { profiles } = await loadSettings();
    const selected = profiles.find(p => p.id === entry.profileId);
    if (selected && entry.recipientFingerprint === await recipientFingerprint(selected)) {
      await compose(entry, selected);
      return;
    }
    // No fallback to another project's recipients. Compose only with the displayed snapshot.
    setReview({ entryId: entry.id, profiles, selected });
  }

  useEffect(() => {
    void loadHistory().then(setHistory);
  }, []);

  return (
    <div style="margin-top: 14px;">
      <h2 style="margin: 0 0 6px;">{t('popup.history.title')}</h2>
      {history.length === 0 && <div class="hint">{t('popup.history.empty')}</div>}
      {history.slice(0, 5).map((entry) => (
        <div key={entry.id} class="card" style="padding: 8px; margin-bottom: 6px;">
          <div class="row">
            {entry.thumbnailDataUrl && (
              <img
                src={entry.thumbnailDataUrl}
                style="width: 48px; height: 36px; object-fit: cover; border-radius: 4px; flex: 0 0 auto;"
              />
            )}
            <div style="min-width: 0;">
              <div style="font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                {entry.kind === 'screenshot' ? '📷' : '🎥'} {entry.pageTitle || entry.pageUrl}
              </div>
              <div class="hint">{new Date(entry.createdAt).toLocaleString()}</div>
            </div>
          </div>
          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <button style="font-size: 11px; padding: 3px 8px;" aria-expanded={expanded === entry.id} onClick={() => expand(expanded === entry.id ? undefined : entry.id)}>
              {t('files.list')} ({entry.files.length})
            </button>
            <button style="font-size: 11px; padding: 3px 8px;" onClick={() => void reEmail(entry)}>
              {t('popup.history.mailto')}
            </button>
          </div>
          {expanded === entry.id && <Attachments files={entry.files.map((path, i) => ({
            path, downloadId: entry.downloadIds[i],
          }))} />}
          {review?.entryId === entry.id && (
            <div style="margin-top: 8px; overflow-wrap: anywhere;">
              <label>
                {t('popup.history.review')}
                <select value={review.selected?.id ?? ''} onChange={event => {
                  const id = event.currentTarget.value;
                  setReview({ ...review, selected: review.profiles.find(p => p.id === id) });
                }}>
                  <option value="">{t('popup.history.choose')}</option>
                  {review.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              {review.selected && (
                <div>
                  <div>{t('popup.history.to')} {review.selected.emailTo.join(', ') || '—'}</div>
                  <div>CC: {review.selected.emailCc.join(', ') || '—'}</div>
                </div>
              )}
              <div class="row" style="margin-top: 8px;">
                <button class="primary" disabled={!review.selected} onClick={() => {
                  if (review.selected) void compose(entry, review.selected);
                  setReview(null);
                }}>{t('popup.history.compose')}</button>
                <button onClick={() => setReview(null)}>{t('common.cancel')}</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
