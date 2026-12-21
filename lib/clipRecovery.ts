import type { SavedFile } from './save';

const KEY = 'unfinishedRecordings';
export interface Clip {
  index: number;
  name: string;
  downloadId: number;
}
export interface Recording {
  id: string;
  startedAt: string;
  clips: Clip[];
}

export function withClip(list: Recording[], id: string, startedAt: string, clip: Clip): Recording[] {
  const others = list.find(r => r.id === id)?.clips.filter(c => c.index !== clip.index) ?? [];
  const clips = [...others, clip].sort((a, b) => a.index - b.index);
  return [{ id, startedAt, clips }, ...list.filter(r => r.id !== id)].slice(0, 20);
}

async function read(): Promise<Recording[]> {
  return (await chrome.storage.local.get(KEY))[KEY] as Recording[] ?? [];
}

// Multiple recorder tabs and out-of-order clip completions share one bounded list.
function update(change: (list: Recording[]) => Recording[]) {
  return navigator.locks.request(KEY, async () => {
    const next = change(await read());
    if (next.length) await chrome.storage.local.set({ [KEY]: next });
    else await chrome.storage.local.remove(KEY);
  });
}

export function forgetRecording(id: string) {
  return update(list => list.filter(r => r.id !== id));
}

// Chrome releases this lock when the recorder document goes away, even on a crash.
export function markRecorderOpen(id: string) {
  void navigator.locks.request(KEY + id, () => new Promise<void>(resolve => {
    window.addEventListener('pagehide', () => resolve(), { once: true });
  })).catch(console.warn);
}

export async function unfinishedRecordings() {
  const list = await read();
  if (!list.length) return [];
  const { held } = await navigator.locks.query();
  return list.filter(r => !held?.some(lock => lock.name === KEY + r.id));
}

export async function rememberClip(id: string, startedAt: string, index: number, file: SavedFile) {
  // A failed metadata write must never cause the recorder to download a clip twice.
  try {
    const name = file.path.split('/').pop()!;
    await update(list => withClip(list, id, startedAt, { index, name, downloadId: file.downloadId }));
  } catch (error) {
    console.warn('Could not index saved clip', error);
  }
}

export async function available(downloadId: number): Promise<boolean> {
  try {
    const [item] = await chrome.downloads.search({ id: downloadId });
    return item?.state === 'complete' && item.exists && item.byExtensionId === chrome.runtime.id;
  } catch {
    return false;
  }
}
