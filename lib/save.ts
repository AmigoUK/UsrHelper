import { buildDownloadPath } from './filenames';

export function completedPath(requested: string, actual?: string): string {
  const name = actual?.split(/[\\/]/).pop();
  if (!name || !name.toLowerCase().endsWith(requested.slice(requested.lastIndexOf('.')).toLowerCase())) return requested;
  return requested.slice(0, requested.lastIndexOf('/') + 1) + name;
}

export interface SavedFile {
  /** Path relative to Downloads/. */
  path: string;
  downloadId: number;
}

/**
 * Saves a blob into Downloads/<subfolder>/<filename> via chrome.downloads.
 * Must be called from an extension page (popup/editor/recorder), where
 * URL.createObjectURL is available.
 */
export async function saveBlob(blob: Blob, subfolder: string, filename: string): Promise<SavedFile> {
  const path = buildDownloadPath(subfolder, filename);
  const url = URL.createObjectURL(blob);
  try {
    const downloadId = await chrome.downloads.download({
      url,
      filename: path,
      saveAs: false,
      conflictAction: 'uniquify',
    });
    await waitForDownload(downloadId);
    const [item] = await chrome.downloads.search({ id: downloadId }).catch(() => []);
    return { path: completedPath(path, item?.filename), downloadId };
  } finally {
    // Give Chrome a moment to open the stream before revoking.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

/**
 * Resolves when the download completes. A small blob can finish before
 * download() has even returned, so the onChanged event may already be gone:
 * after attaching the listener, the current state is read once as well.
 */
function waitForDownload(downloadId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (state: string | undefined) => {
      if (settled || (state !== 'complete' && state !== 'interrupted')) return;
      settled = true;
      chrome.downloads.onChanged.removeListener(listener);
      if (state === 'complete') resolve();
      else reject(new Error('Download interrupted'));
    };
    const listener = (delta: chrome.downloads.DownloadDelta) => {
      if (delta.id === downloadId) finish(delta.state?.current);
    };
    chrome.downloads.onChanged.addListener(listener);
    chrome.downloads
      .search({ id: downloadId })
      .then(([item]) => finish(item?.state))
      .catch(() => {});
  });
}

export function saveJson(data: unknown, subfolder: string, filename: string): Promise<SavedFile> {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  return saveBlob(blob, subfolder, filename);
}

/** Opens the platform file manager with the saved file selected. */
export function showFile(downloadId: number): void {
  chrome.downloads.show(downloadId);
}

export async function available(file: SavedFile): Promise<boolean> {
  const [item] = await chrome.downloads.search({ id: file.downloadId });
  return item?.byExtensionId === chrome.runtime.id && item.state === 'complete' && item.exists;
}
