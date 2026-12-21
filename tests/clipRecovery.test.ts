import { afterEach, expect, it, vi } from 'vitest';
import { available, rememberClip, withClip, type Recording } from '../lib/clipRecovery';

const clip = (index: number) => ({ index, name: 'part-' + index + '.webm', downloadId: index });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps sessions separate even when started at the same time and clips complete in reverse order', () => {
  const first = withClip([], 'a', 'now', clip(2));
  const second = withClip(first, 'b', 'now', clip(3));
  const next = withClip(second, 'a', 'now', clip(1));
  expect(next.map(r => r.clips)).toEqual([[clip(1), clip(2)], [clip(3)]]);
  expect(first[0].clips).toEqual([clip(2)]);
});

it('replaces a retried clip without duplicates', () => {
  const retry = { ...clip(1), downloadId: 99 };
  expect(withClip(withClip([], 'a', 'now', clip(1)), 'a', 'now', retry)[0].clips).toEqual([retry]);
});

it('bounds local metadata to the twenty most recently updated sessions', () => {
  let list: Recording[] = [];
  for (let i = 0; i <= 20; i++) list = withClip(list, String(i), 'now', clip(1));
  expect(list).toHaveLength(20);
  expect(list[19].id).toBe('1');
});

it('a storage failure does not turn a finished download into a failed write', async () => {
  const set = vi.fn().mockRejectedValue(new Error('quota'));
  vi.stubGlobal('navigator', { locks: { request: (_: string, save: () => Promise<void>) => save() } });
  vi.stubGlobal('chrome', { storage: { local: { get: async () => ({}), set } } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await expect(rememberClip('a', 'now', 1, { path: 'private/part-1.webm', downloadId: 1 })).resolves.toBeUndefined();
  expect(set).toHaveBeenCalledWith({ unfinishedRecordings: [{ id: 'a', startedAt: 'now', clips: [clip(1)] }] });
});

it('rejects absent, interrupted, removed and unrelated downloads', async () => {
  const item = { state: 'complete', exists: true, byExtensionId: 'ours' };
  const search = vi.fn();
  vi.stubGlobal('chrome', { runtime: { id: 'ours' }, downloads: { search } });
  for (const result of [[], [{ ...item, exists: false }], [{ ...item, state: 'interrupted' }], [{ ...item, byExtensionId: 'other' }]]) {
    search.mockResolvedValueOnce(result);
    expect(await available(1)).toBe(false);
  }
  search.mockResolvedValueOnce([item]);
  expect(await available(1)).toBe(true);
});
