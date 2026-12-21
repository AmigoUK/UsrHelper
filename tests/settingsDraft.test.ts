import { expect, it } from 'vitest';
import { defaultSettings } from '../lib/storage';
import { isDirty } from '../lib/settingsDraft';

const settings = defaultSettings();
const bubblePosition = { fx: 0, fy: 1 };
const saved = { settings, bubblePosition };
it('treats equal snapshots as clean', () => expect(isDirty(saved, structuredClone(saved))).toBe(false));
it('detects reporter changes', () => {
  const draft = structuredClone(saved);
  draft.settings.reporter.company = 'ACME';
  expect(isDirty(saved, draft)).toBe(true);
});
it('detects camera position changes', () => {
  expect(isDirty(saved, { settings, bubblePosition: { fx: 1, fy: 1 } })).toBe(true);
});
it('ignores object key order', () => {
  expect(isDirty(saved, { settings, bubblePosition: { fy: 1, fx: 0 } })).toBe(false);
});
it('treats missing and undefined fields alike', () => {
  const legacy = structuredClone(saved);
  delete legacy.settings.profiles[0].customerNo;
  const draft = structuredClone(legacy);
  draft.settings.profiles[0].customerNo = undefined;
  expect(isDirty(legacy, draft)).toBe(false);
});
