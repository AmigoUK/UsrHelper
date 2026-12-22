import { TicketPortal } from './TicketPortal';
import type { Desk } from '@/lib/desk';
import type { HistoryEntry } from '@/lib/types';
import { canLink, outcomes, type Retest } from '@/lib/retests';
import { saveRetest } from '@/lib/storage';
import { useT } from '@/lib/i18n';
import { useState } from 'preact/hooks';

function details(row: HistoryEntry) {
  return [new Date(row.createdAt).toLocaleString(), row.build || '—', ...row.files].join(' · ');
}

export function RetestPanel({ row, rows, desk }: { desk?: Desk; row: HistoryEntry; rows: HistoryEntry[] }) {
  const { t } = useT();
  const choices = rows.filter(r => canLink(rows, row, r.id));
  const [id, select] = useState(row.retest?.originalId ?? '');
  const [outcome, choose] = useState<Retest['outcome'] | ''>(row.retest?.outcome ?? '');
  const [status, tell] = useState('');
  const original = choices.find(r => r.id === id);
  const confirmed = !!original && !!outcome && row.retest?.originalId === id && row.retest.outcome === outcome;
  const comparison = original && [
    t('retest.original') + ': ' + details(original),
    t('retest.title') + ': ' + details(row),
    outcome && t('retest.' + outcome),
  ].filter(Boolean).join('\n');
  async function save(next?: Retest) {
    const ok = await saveRetest(row.id, row.retest, next).catch(() => false);
    tell(ok ? '' : t('history.conflict'));
  }
  if (!choices.length && !row.retest) return null;
  return <details style="margin:8px 0">
    <summary>{t('retest.title')}{row.retest && ' · ' + t('retest.' + row.retest.outcome)}</summary>
    <label>{t('retest.original')}
      <select style="max-width:100%" value={original?.id ?? ''} onChange={e => { select(e.currentTarget.value); tell(''); }}>
        <option value="">—</option>
        {choices.map(r => <option key={r.id} value={r.id}>{details(r)}</option>)}
      </select>
    </label>
    <label>{t('retest.result')}
      <select value={outcome} onChange={e => { choose(e.currentTarget.value as Retest['outcome'] | ''); tell(''); }}>
        <option value="">—</option>
        {outcomes.map(o => <option key={o} value={o}>{t('retest.' + o)}</option>)}
      </select>
    </label>
    <p style="white-space:pre-wrap">{comparison}</p>
    <button disabled={!original || !outcome || confirmed} onClick={() => outcome && void save({originalId:id, outcome})}>{t('retest.save')}</button>
    {row.retest && <button onClick={() => void save()}>{t('retest.remove')}</button>}
    {confirmed && comparison && <button onClick={async () => {
      try { await navigator.clipboard.writeText(comparison); tell(t('retest.copied')); }
      catch { tell(t('retest.manual')); }
    }}>{t('retest.copy')}</button>}
    {confirmed && original && desk && <TicketPortal row={original} desk={desk} retest={row} />}
    <span role="status">{status}</span>
  </details>;
}
