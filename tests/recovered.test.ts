import { expect, it } from 'vitest';
import { recoveryParts, recoveredMetadata } from '../lib/recovered';
import { readReport } from '../lib/reader';
import { checkedJSON } from '../lib/exportCheck';

const session = { id: 'test', startedAt: '2026-12-21T12:00:00Z',
  clips: [3, 1, 2].map(index => ({ index, name: index + '.webm', downloadId: index })) };
it('keeps original part numbers, sorted names and start time, omitting lost fields', () => {
  const parts = recoveryParts(session, new Set([3, 1]));
  expect(parts.partial).toBe(true);
  const meta = readReport(checkedJSON(recoveredMetadata(session, parts, 'test', '0.49.0')));
  expect(meta.files).toEqual(['1.webm', '3.webm']);
  expect(meta.description).toContain('#3 · 3.webm');
  expect(meta.capturedAt).toBe(session.startedAt);
  expect(meta.moments).toBeUndefined();
  expect(meta.reporter).toBeUndefined();
});
it('checks gaps and refuses empty reports', () => {
  expect(recoveryParts(session, new Set([1, 2, 3])).partial).toBe(false);
  expect(recoveryParts({ ...session, clips: session.clips.slice(0, 2) }, new Set([1, 3])).partial).toBe(true);
  expect(() => recoveredMetadata(session, recoveryParts(session, new Set()), '', '0.49.0')).toThrow();
});
