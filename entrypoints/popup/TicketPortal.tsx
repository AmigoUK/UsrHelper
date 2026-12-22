import { useState } from 'preact/hooks';
import { makeLink, matchesDesk, providers, type Desk } from '@/lib/desk';
import { useT } from '@/lib/i18n';
import { ticketAction } from '@/lib/storage';
import type { HistoryEntry } from '@/lib/types';

export function TicketPortal({ row, desk, retest }: { row: HistoryEntry; desk: Desk; retest?: HistoryEntry }) {
  const { t } = useT();
  const [value, edit] = useState('');
  const [error, fail] = useState(false);
  if (!row.ticket || !row.profileId || (retest && !row.ticketLink)) return null;
  const link = row.ticketLink;
  const valid = link && matchesDesk(row.profileId, desk, link);
  async function run(action: 'open' | 'save' | 'remove') {
    const ok = await ticketAction(row, desk, action, value, retest).catch(() => false);
    fail(!ok);
    if (ok) edit('');
  }
  return (
    <div style="overflow-wrap:anywhere;margin:8px 0">
      <strong>
        {providers[desk.provider]} · {row.ticket}
      </strong>
      {link ? (
        <>
          <p>
            <bdi>{link.url}</bdi>
          </p>
          {valid ? (
            <button onClick={() => void run('open')}>{t(retest ? 'link.original' : 'link.open')}</button>
          ) : (
            <p>{t('link.changed')}</p>
          )}
          {!retest && <button onClick={() => void run('remove')}>{t('link.remove')}</button>}
        </>
      ) : (
        <>
          <label>
            {t('link.url')}
            <input
              type="url"
              value={value}
              maxLength={500}
              onInput={(e) => {
                edit(e.currentTarget.value.trim());
                fail(false);
              }}
            />
          </label>
          <span class="hint">
            {t('link.check')} {desk.url}
          </span>
          <button disabled={!makeLink(row.profileId, desk, value)} onClick={() => void run('save')}>
            {t('link.save')}
          </button>
        </>
      )}
      {error && <p role="alert">{t('history.conflict')}</p>}
    </div>
  );
}
