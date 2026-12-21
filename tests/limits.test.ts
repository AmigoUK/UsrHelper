import { expect, it } from 'vitest';
import { assessSizes } from '../lib/limits';

it('counts final files, including just one ZIP, in decimal MB', () => {
  const limits = { fileMB: 1, totalMB: 2 };
  expect(assessSizes([1e6, 1e6], limits)).toEqual({ over: [false, false], total: 2e6, aboveTotal: false });
  expect(assessSizes([1e6 + 1, 1e6], limits)).toEqual({ over: [true, false], total: 2e6 + 1, aboveTotal: true });
  expect(assessSizes([2e6], limits)).toEqual({ over: [true], total: 2e6, aboveTotal: false });
});
it('never treats an unavailable file as zero', () => {
  for (const size of [null, -1, undefined]) {
    expect(assessSizes([2e6, size], { totalMB: 1 })).toEqual({ over: [false, false], total: undefined, aboveTotal: true });
  }
});
