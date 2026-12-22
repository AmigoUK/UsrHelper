import { TicketPortal } from './TicketPortal';
import { loadDesks, type Desks } from '@/lib/desk';
import { RetestPanel } from './RetestPanel';
import { confirmAttachments } from '@/lib/limits';
import { checkedRecipient } from '@/lib/recipient';
import { Attachments } from '@/components/Attachments';
import { recipientFingerprint } from '@/lib/profiles';
import { useEffect, useState } from 'preact/hooks';
import { translate, useT } from '@/lib/i18n';
import { manualMail } from '@/lib/mailFallback';
import { mailSummary, buildMailtoUrl } from '@/lib/mailto';
import { saveTicket, loadHistory, loadSettings, removeHistoryEntry } from '@/lib/storage';

import type { HistoryEntry, ProjectProfile } from '@/lib/types';

function TicketReference({ entry }: { entry: HistoryEntry }) {
  const { t } = useT();
  const [draft, edit] = useState<{ previous?: string; text: string }>();
  const [error, fail] = useState(false);
  const [busy, pending] = useState(false);
  return <div class="row" style="flex-wrap:wrap;margin-bottom:8px">
    <label>{t('history.ticket')} <input maxLength={64} disabled={busy} value={draft?.text ?? entry.ticket ?? ''}
      onInput={e => {
        fail(false);
        const text = e.currentTarget.value;
        edit(text === (entry.ticket ?? '') ? undefined : { previous: draft ? draft.previous : entry.ticket, text });
      }} /></label>
    <button disabled={!draft || busy} onClick={async () => {
      if (!draft) return;
      pending(true);
      const ok = await saveTicket(entry.id, draft.previous, draft.text).catch(() => false);
      fail(!ok);
      if (ok) edit(undefined);
      pending(false);
    }}>{t('history.saveTicket')}</button>
    {error && <span role="alert">{t('history.conflict')}</span>}
    {draft && <button disabled={busy} onClick={() => { edit(undefined); fail(false); }}>{t('history.revert')}</button>}
  </div>;
}

async function compose(entry: HistoryEntry, original: ProjectProfile): Promise<void> {
  if (!await confirmAttachments(original, entry.files.map((path, i) => ({
    path, downloadId: entry.downloadIds?.[i] ?? -1,
  })))) return;
  const profile = await checkedRecipient(original, entry.files);
  if (!profile) return;
  const lines = [entry.description, '', entry.pageUrl, '', `Attach: ${entry.files.join(', ')}`]
    .filter((l, i) => l !== '' || i === 1 || i === 3)
    .join('\n');
  const subject = `${profile.subjectPrefix} ${entry.kind === 'screenshot' ? 'Screenshot' : 'Screencast'} — ${
    entry.pageTitle || new Date(entry.createdAt).toLocaleString()
  }`.trim();
  const message = {
    to: profile.emailTo,
    cc: profile.emailCc,
    subject,
    body: lines,
    ...mailSummary(entry, translate),
  };
  const url = buildMailtoUrl(message);
  if (!url) return manualMail(message);
  await chrome.tabs.create({ url });
}

function localDate(iso: string) {
  const date = new Date(iso);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function HistoryList({ full = false }: { full?: boolean }) {
  const [profiles, setProfiles] = useState<ProjectProfile[]>([]);
  const [project, setProject] = useState('');
  const [kind, setKind] = useState('');
  const [date, setDate] = useState('');
  const [query, setQuery] = useState('');
  const { t } = useT();
  const [expanded, expand] = useState<string>();
  const [desks, setDesks] = useState<Desks>({});
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [review, setReview] = useState<{
    entryId: string;
    profiles: ProjectProfile[];
    selected?: ProjectProfile;
  } | null>(null);

  async function reEmail(entry: HistoryEntry) {
    const settings = await loadSettings().catch(() => null);
    if (!settings) return window.alert(t('recipient.failed'));
    const { profiles } = settings;
    const selected = profiles.find(p => p.id === entry.profileId);
    if (selected && entry.recipientFingerprint === await recipientFingerprint(selected)) {
      await compose(entry, selected);
      return;
    }
    // No fallback to another project's recipients. Compose only with the displayed snapshot.
    setReview({ entryId: entry.id, profiles, selected });
  }

  useEffect(() => {
    const refresh = () => void loadHistory().then(setHistory);
    const refreshProfiles = () => void loadSettings().then(settings => setProfiles(settings.profiles));
    refresh();
    if (!full) return;
    const refreshDesks = () => void loadDesks().then(setDesks);
    refreshDesks();
    refreshProfiles();
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes.desks) refreshDesks();
      if (area === 'local' && changes.history) refresh();
      if (area === 'sync' && changes.settings) { refreshProfiles(); setReview(null); }
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }, [full]);

  const profileOf = (entry: HistoryEntry) => profiles.find(p => p.id === entry.profileId);
  const results = full ? history.filter(entry =>
    (!project || (profileOf(entry) ? 'id:' + entry.profileId : 'unknown') === project) &&
    (!kind || entry.kind === kind) && (!date || localDate(entry.createdAt) === date) &&
    [entry.ticket, profileOf(entry)?.name, entry.build, entry.pageTitle, entry.pageUrl, entry.description, ...entry.files].join(' ').toLowerCase()
      .includes(query.trim().toLowerCase())) : history.slice(0, 5);

  return (
    <div style="margin-top: 14px;">
      <h2 style="margin: 0 0 6px;">{t('popup.history.title')}</h2>
      <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('/reader.html') })}>{t('reader.open')}</button>
      {history.length === 0 && <div class="hint">{t('popup.history.empty')}</div>}
      {!full && !!history.length && <button onClick={() => void chrome.tabs.create({
        url: chrome.runtime.getURL('/reports.html'),
      })}>{t('history.all')}</button>}
      {full && <div class="row" style="flex-wrap:wrap;margin-bottom:12px">
        <input type="search" placeholder={t('history.search')} aria-label={t('history.search')} value={query}
          onInput={e => setQuery(e.currentTarget.value)} />
        <select aria-label={t('history.project')} value={project} onChange={e => setProject(e.currentTarget.value)}>
          <option value="">{t('history.project')}</option>
          {profiles.map(p => <option key={p.id} value={'id:' + p.id}>{p.name}</option>)}
          <option value="unknown">{t('history.unknown')}</option>
        </select>
        <select aria-label={t('history.type')} value={kind} onChange={e => setKind(e.currentTarget.value)}>
          <option value="">{t('history.type')}</option>
          <option value="screenshot">{t('mailto.subject.screenshot')}</option>
          <option value="screencast">{t('mailto.subject.screencast')}</option>
        </select>
        <label>{t('history.date')} <input type="date" value={date} onInput={e => setDate(e.currentTarget.value)} /></label>
        <span role="status">{t('history.results')} {results.length} / {history.length}</span>
        <button onClick={() => { setQuery(''); setKind(''); setDate(''); setProject(''); }}>{t('history.reset')}</button>
      </div>}
      {full && !!history.length && !results.length && <p>{t('history.empty')}</p>}
      {results.map((entry) => (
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
          {full && <div style="overflow-wrap:anywhere">
            <strong>{profileOf(entry)?.name ?? t('history.unknown')}</strong>
            {entry.build && <div>{t('field.build')}: {entry.build}</div>}
            <p>{entry.description}</p>
            <TicketReference entry={entry} />
            {profileOf(entry) && entry.profileId && desks[entry.profileId] &&
              <TicketPortal key={JSON.stringify([entry.ticket, desks[entry.profileId]])} row={entry} desk={desks[entry.profileId]} />}
            {profileOf(entry) && <RetestPanel desk={entry.profileId ? desks[entry.profileId] : undefined} key={JSON.stringify(entry.retest) ?? 'new'} row={entry} rows={history} />}
            <button onClick={async () => {
              if (window.confirm(t('history.confirm'))) await removeHistoryEntry(entry.id);
            }}>{t('history.remove')}</button>
          </div>}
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
