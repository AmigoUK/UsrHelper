import { expect, it } from 'vitest';
import { ClipTimer } from '../lib/clipTimer';
import { momentLines } from '../lib/moments';

it('times markers against actual clip starts and excludes paused time', () => {
  const timer = new ClipTimer(60000, 180000, 0);
  timer.markClipStart(60500);
  timer.pause(61500);
  timer.resume(65500);
  const moment = timer.moment(66500, 2);
  expect(moment).toMatchObject({ clip: 2, offsetMs: 2000, elapsedMs: 62500 });
  const moments = [{ ...moment, label: 'price' }];
  expect(momentLines({ moments, files: ['a.webm', 'b.webm'] }, '?')).toEqual(['01:02 · b.webm · +00:02 · price']);
  expect(momentLines({ moments, files: ['a.webm', 'x.json'] }, '?')).toEqual(['01:02 · ? · +00:02 · price']);
});
