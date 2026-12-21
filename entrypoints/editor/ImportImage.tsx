import { useEffect, useRef, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { cleanImage } from '@/lib/imageImport';
import { putCapture } from '@/lib/captureStore';
import { loadSettings, newId } from '@/lib/storage';
import type { Settings } from '@/lib/types';

export function ImportImage() {
  const { t } = useT();
  const [settings, setSettings] = useState<Settings>();
  const [project, setProject] = useState('');
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);
  useEffect(() => {
    void loadSettings().then(s => {
      setSettings(s);
      if (s.profiles.length === 1) setProject(s.profiles[0].id);
    });
  }, []);
  async function open(file?: File) {
    if (!file || !project || loading.current) return;
    loading.current = true;
    try {
      const blob = await cleanImage(file);
      const id = newId();
      await putCapture({ id, blob, profileId: project, mode: 'import', capturedAt: new Date().toISOString(),
        pageTitle: '', pageUrl: '', consoleErrors: [], clickPath: [], devicePixelRatio: 1 });
      location.replace('?id=' + id);
    } catch {
      loading.current = false;
      setFailed(true);
    }
  }
  useEffect(() => {
    const paste = (e: ClipboardEvent) => void open(e.clipboardData?.files[0]);
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [project]);
  return <main class="card" style="max-width:560px;margin:12vh auto">
    <h1>{t('image.open')}</h1>
    <p>{t('image.help')}</p>
    <select aria-label={t('popup.history.choose')} value={project} onChange={e => setProject(e.currentTarget.value)}>
      <option value="">{t('popup.history.choose')}</option>
      {settings?.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
    <input disabled={!project} type="file" accept="image/png,image/jpeg" onChange={e => {
      void open(e.currentTarget.files?.[0]);
      e.currentTarget.value = '';
    }} />
    {failed && <p role="alert">{t('image.failed')}</p>}
  </main>;
}
