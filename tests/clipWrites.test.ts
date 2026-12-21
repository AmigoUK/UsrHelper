import { expect, it, vi } from 'vitest';
import { ClipWrites } from '../lib/clipWrites';

const file = (index: number) => ({ downloadId: index, path: `part-${index}.webm` });

it('waits for all downloads and orders results by clip index, not write completion', async () => {
  let release!: () => void;
  const slow = new Promise<void>(resolve => { release = resolve; });
  const queue = new ClipWrites(async (_, index) => {
    if (index === 1) await slow;
    return file(index);
  });
  queue.add(new Blob(['one']), 1);
  queue.add(new Blob(['two']), 2);
  const done = vi.fn();
  const pending = queue.collect().then(done);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(done).not.toHaveBeenCalled();
  release();
  await pending;
  expect(done).toHaveBeenCalledWith({ files: [file(1), file(2)], failed: [] });
});

it('retries only the failed clip and reuses successful files', async () => {
  const attempts: number[] = [];
  const queue = new ClipWrites(async (blob, index) => {
    attempts.push(index);
    if (index === 2 && attempts.length === 2) throw new Error('interrupted');
    expect(await blob.text()).toBe(String(index));
    return file(index);
  });
  for (const index of [1, 2, 3]) queue.add(new Blob([String(index)]), index);
  expect(await queue.collect()).toEqual({ files: [file(1), file(3)], failed: [2] });
  expect(await queue.collect(true)).toEqual({ files: [file(1), file(2), file(3)], failed: [] });
  expect(attempts).toEqual([1, 2, 3, 2]);
});
