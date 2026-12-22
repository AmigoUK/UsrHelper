import { expect, it } from 'vitest';
import { canLink, unlinkMissing } from '../lib/retests';
import type { HistoryEntry } from '../lib/types';

it('allows either order but excludes other projects, cycles and missing reports', () => {
  const rows = ['a','b','c'].map((id,i) => ({id,profileId:i===2?'other':'default'} as HistoryEntry));
  expect(canLink(rows, rows[0], 'a')).toBe(false);
  expect(canLink(rows, rows[0], 'c')).toBe(false);
  expect(canLink(rows, rows[0], 'missing')).toBe(false);
  expect(canLink(rows, rows[0], 'b')).toBe(true);
  expect(canLink(rows, rows[1], 'a')).toBe(true);
  rows[1].retest = {originalId:'a',outcome:'fixed'};
  expect(canLink(rows, rows[0], 'b')).toBe(false);
  expect(unlinkMissing(rows.slice(1))[0].retest).toBeUndefined();
});
