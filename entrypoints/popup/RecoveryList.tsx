import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { available, forgetRecording, unfinishedRecordings, type Clip, type Recording } from '@/lib/clipRecovery';

function ClipRow({ clip }: { clip: Clip }) {
  const { t } = useT();
  const [found, setFound] = useState<boolean | null>(null);
  const id = clip.downloadId;
  useEffect(() => {
    // Chrome can report a deleted file asynchronously after search returns.
    let removed = false;
    const erase = (downloadId: number) => {
      if (id === downloadId) {
        removed = true;
        setFound(false);
      }
    };
    const change = (delta: chrome.downloads.DownloadDelta) => {
      if (delta.exists?.current === false) erase(delta.id);
    };
    chrome.downloads.onChanged.addListener(change);
    chrome.downloads.onErased.addListener(erase);
    const check = () => void available(id).then(ok => { if (!removed) setFound(ok); });
    check();
    // A search just after startup can hit Chrome's ten-second existence-check throttle.
    const refresh = window.setTimeout(check, 10_500);
    return () => {
      clearTimeout(refresh);
      chrome.downloads.onChanged.removeListener(change);
      chrome.downloads.onErased.removeListener(erase);
    };
  }, [id]);

  async function show() {
    if (await available(id)) {
      try {
        await chrome.downloads.show(id);
        return;
      } catch { /* The file disappeared between search and show. */ }
    }
    setFound(false);
  }

  return <div style="margin: 8px 0; overflow-wrap: anywhere;">
    <div>{clip.name}</div>
    {found && <button onClick={() => void show()}>{t('popup.history.open')}</button>}
    {found === false && <span class="hint">{t('popup.recovery.missing')}</span>}
  </div>;
}

function Session({ session, dismiss }: { session: Recording; dismiss: (id: string) => Promise<void> }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <details class="card" style="margin-top: 6px;" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary style="cursor: pointer;">{new Date(session.startedAt).toLocaleString()} ({session.clips.length})</summary>
      {open && session.clips.map(clip => <ClipRow key={clip.downloadId} clip={clip} />)}
      <button onClick={() => void chrome.tabs.create({
        url: chrome.runtime.getURL('/reports.html?recover=' + encodeURIComponent(session.id)),
      })}>{t('recover.create')}</button>
      <button onClick={() => void dismiss(session.id)}>{t('popup.recovery.dismiss')}</button>
    </details>
  );
}

export function RecoveryList() {
  const { t } = useT();
  const [sessions, setSessions] = useState<Recording[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    void unfinishedRecordings().then(setSessions).catch(() => setError(true));
  }, []);

  async function dismiss(id: string) {
    try {
      await forgetRecording(id);
      setSessions(list => list.filter(r => r.id !== id));
      setError(false);
    } catch {
      setError(true);
    }
  }

  if (!sessions.length && !error) return null;
  return <section style="margin-top: 14px;">
    <h2>{t('popup.recovery.title')}</h2>
    {error && <div role="alert">{t('popup.recovery.error')}</div>}
    <div class="hint">{t('popup.recovery.hint')}</div>
    {sessions.map(session => <Session key={session.id} session={session} dismiss={dismiss} />)}
  </section>;
}
