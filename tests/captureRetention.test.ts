import { expect, it } from 'vitest';
import { expiredCapture, openCaptureIds, retentionDays } from '../lib/captureRetention';
import { defaultSettings } from '../lib/storage';

const now = Date.UTC(2026, 11, 21);
const age = (days: number) => new Date(now - days * 86_400_000).toISOString();
const editor = 'chrome-extension://demo/editor.html';

it('requires explicit opt-in and ignores unknown retention values', () => {
  expect(defaultSettings().captureRetentionDays).toBe(0);
  for (const value of [undefined, null, -1, 0, 3, '1', true, NaN]) {
    expect(retentionDays(value)).toBe(0);
    expect(expiredCapture(age(90), value, now)).toBe(false);
  }
});

it.each([1, 7, 30])('expires at exactly %i full days', days => {
  expect(expiredCapture(age(days), days, now)).toBe(true);
  expect(expiredCapture(age(days), days, now - 1)).toBe(false);
});

it('keeps unknown and future timestamps', () => {
  for (const stamp of [undefined, null, 100, '2025', '2025-02-31T00:00:00.000Z', age(-1)]) {
    expect(expiredCapture(stamp, 1, now)).toBe(false);
  }
});

it('recognizes restored, duplicate and pending editor tabs on this extension only', () => {
  const tabs = [
    { id: 1, url: editor + '?id=old' },
    { id: 2, url: editor + '?id=old', pendingUrl: editor + '?id=next' },
    { id: 3, url: 'https://demo/editor.html?id=foreign' },
    { id: 4, url: editor + '.bak?id=wrong' },
    { id: 5, pendingUrl: editor + '?other=1&id=restored#preview' },
    { id: 6 },
  ];
  expect(openCaptureIds(tabs, editor, 1)).toEqual(new Set(['old', 'next', 'restored']));
  expect(openCaptureIds(tabs.slice(1), editor, 2)).toEqual(new Set(['restored']));
});
