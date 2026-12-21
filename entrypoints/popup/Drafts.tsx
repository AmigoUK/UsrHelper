import { useEffect, useState } from 'preact/hooks';
import { listDrafts, type DraftSummary } from '@/lib/captureStore';
import { useT } from '@/lib/i18n';

export function Drafts() {
  const { t } = useT();
  const [items, setItems] = useState<DraftSummary[]>([]);
  useEffect(() => { void listDrafts().then(setItems); }, []);
  if (!items.length) return null;
  return <section>
    <h2>{t('draft.title')}</h2>
    {items.map(item => <div class="card" key={item.id}>
      <p>{new Date(item.until).toLocaleString()} · {item.bytes.toLocaleString()} B</p>
      {item.open ? t('draft.open') : <div class="row">
        <button onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('/editor.html?id=' + item.id) })}>
          {t('draft.resume')}
        </button>
        <button onClick={async () => {
          if (confirm(t('draft.remove'))) setItems(await listDrafts(item.id));
        }}>{t('draft.delete')}</button>
      </div>}
    </div>)}
  </section>;
}
