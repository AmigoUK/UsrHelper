import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveBlob } from '../lib/save';

type Listener = (delta: { id: number; state?: { current: string } }) => void;

/** A minimal chrome.downloads stub: `state` is what search() reports for the download. */
function stubDownloads(state: string | undefined) {
  const listeners = new Set<Listener>();
  const downloads = {
    download: vi.fn(async () => 7),
    search: vi.fn(async ({ id }: { id: number }) => (state ? [{ id, state }] : [])),
    onChanged: {
      addListener: (l: Listener) => listeners.add(l),
      removeListener: (l: Listener) => listeners.delete(l),
    },
  };
  vi.stubGlobal('chrome', { downloads });
  return { downloads, listeners, emit: (delta: Parameters<Listener>[0]) => listeners.forEach((l) => l(delta)) };
}

const settle = <T>(p: Promise<T>, ms = 200) =>
  Promise.race([p.then((v) => ({ done: true as const, v })), new Promise<{ done: false }>((r) => setTimeout(() => r({ done: false }), ms))]);

beforeEach(() => {
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('saveBlob', () => {
  it('resolves when the download already finished before the listener was attached', async () => {
    const { listeners } = stubDownloads('complete');
    const result = await settle(saveBlob(new Blob(['x']), 'UsrHelper', 'a.webm'));
    expect(result.done).toBe(true);
    expect(listeners.size).toBe(0);
  });

  it('rejects when the download was already interrupted', async () => {
    const { listeners } = stubDownloads('interrupted');
    await expect(saveBlob(new Blob(['x']), 'UsrHelper', 'a.webm')).rejects.toThrow('interrupted');
    expect(listeners.size).toBe(0);
  });

  it('waits for the complete event while the download is in progress', async () => {
    const stub = stubDownloads('in_progress');
    const pending = saveBlob(new Blob(['x']), 'UsrHelper', 'a.webm');
    expect((await settle(pending, 50)).done).toBe(false);
    stub.emit({ id: 7, state: { current: 'complete' } });
    const result = await settle(pending);
    expect(result.done).toBe(true);
    expect(stub.listeners.size).toBe(0);
  });

  it('ignores events for other downloads', async () => {
    const stub = stubDownloads('in_progress');
    const pending = saveBlob(new Blob(['x']), 'UsrHelper', 'a.webm');
    await settle(pending, 20);
    stub.emit({ id: 8, state: { current: 'complete' } });
    expect((await settle(pending, 50)).done).toBe(false);
    stub.emit({ id: 7, state: { current: 'complete' } });
    expect((await settle(pending)).done).toBe(true);
  });
});
