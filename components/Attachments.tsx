import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { assessSizes, fileSize, sizeText, type Size } from '@/lib/limits';
import { showFile, type SavedFile } from '@/lib/save';

export function Attachments({ files }: { files: SavedFile[] }) {
  const { t } = useT();
  const ids = files.map(f => f.downloadId).join(',');
  const [result, setResult] = useState<{ ids: string; sizes: Size[] }>();
  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const current = ++revision;
      const sizes = await Promise.all(files.map(fileSize));
      if (revision === current) setResult({ ids, sizes });
    };
    const erased = (id: number) => {
      if (files.some(file => file.downloadId === id)) void refresh();
    };
    const changed = (delta: chrome.downloads.DownloadDelta) => erased(delta.id);
    void refresh();
    const timer = window.setInterval(refresh, 10500);
    chrome.downloads.onChanged.addListener(changed);
    chrome.downloads.onErased.addListener(erased);
    return () => {
      revision++;
      clearInterval(timer);
      chrome.downloads.onChanged.removeListener(changed);
      chrome.downloads.onErased.removeListener(erased);
    };
  }, [ids]);
  const sizes = result?.ids === ids ? result.sizes : files.map(() => undefined);
  return <>
    <ul class="hint" style="padding-left:18px">
      {files.map((file, i) => <li key={file.path} style="overflow-wrap:anywhere;margin:6px 0">
        {file.path} {sizeText(sizes[i])}{' '}
        {typeof sizes[i] === 'number' && <button onClick={() => showFile(file.downloadId)}>{t('popup.history.open')}</button>}
      </li>)}
    </ul>
    <div class="hint">{t('limit.total')} · {sizeText(assessSizes(sizes, {}).total)}</div>
  </>;
}
