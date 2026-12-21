import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { showFile, type SavedFile } from '@/lib/save';

function Attachment({ file }: { file: SavedFile }) {
  const { t } = useT();
  const [size, setSize] = useState<number | null>();
  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const current = ++revision;
      const [item] = await chrome.downloads.search({ id: file.downloadId }).catch(() => []);
      if (revision === current) setSize(item?.byExtensionId === chrome.runtime.id &&
        item.state === 'complete' && item.exists ? item.fileSize : null);
    };
    const changed = (delta: chrome.downloads.DownloadDelta) => {
      if (delta.id === file.downloadId) void refresh();
    };
    const erased = (id: number) => {
      if (id === file.downloadId) { revision++; setSize(null); }
    };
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
  }, [file.downloadId]);
  return <li style="overflow-wrap:anywhere;margin:6px 0">{file.path}{' '}
    {size === null ? t('popup.recovery.missing') : size !== undefined && <>
      {size >= 0 && size.toLocaleString() + ' B '}
      <button onClick={() => showFile(file.downloadId)}>{t('popup.history.open')}</button>
    </>}
  </li>;
}

export function Attachments({ files }: { files: SavedFile[] }) {
  return <ul class="hint" style="padding-left:18px">
    {files.map(file => <Attachment key={file.downloadId ?? file.path} file={file} />)}
  </ul>;
}
