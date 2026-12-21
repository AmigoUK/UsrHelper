import { useEffect, useState } from 'preact/hooks';
import { listDrafts, type DraftSummary } from '@/lib/captureStore';
import { useT } from '@/lib/i18n';

import { loadSettings } from '@/lib/storage';

export function Drafts({ full = false }: { full?: boolean }) {
  const [names, setNames] = useState(new Map<string, string>());
  const [failed, setFailed] = useState(false);
  const { t } = useT();
  const [items, setItems] = useState<DraftSummary[]>([]);
  useEffect(() => {
    const refresh = () => {
      void listDrafts().then(rows => { setItems(rows); setFailed(false); }).catch(() => setFailed(true));
      void loadSettings().then(s => setNames(new Map(s.profiles.map(p => [p.id, p.name])))).catch(() => setNames(new Map()));
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  if (failed) return <div role="alert">{t('draft.unavailable')}</div>;
  if (!items.length) return null;
  return <section>
    <h2>{t('draft.title')}</h2>
    {!full && <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('/reports.html') })}>{t('draft.all')}</button>}
    {(full ? items : items.slice(0, 3)).map(item => <div class="card" key={item.id}>
      <strong style="overflow-wrap:anywhere">{names.get(item.profileId ?? '') ?? t('history.unknown')}{item.label && ' · ' + item.label}</strong>
      {item.edited && <div>{t('draft.edited')} {new Date(item.edited).toLocaleString()}</div>}
      <p>{t('draft.expires')} {new Date(item.until).toLocaleString()} · {item.bytes.toLocaleString()} B</p>
      {item.open ? t('draft.open') : <div class="row">
        <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('/editor.html?id=' + item.id) })}>
          {t('draft.resume')}
        </button>
        <button onClick={async () => {
          if (confirm(t('draft.remove'))) await listDrafts(item).then(setItems).catch(() => setFailed(true));
        }}>{t('draft.delete')}</button>
      </div>}
    </div>)}
  </section>;
}
