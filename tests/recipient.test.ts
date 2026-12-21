import { afterEach, expect, it, vi } from 'vitest';
import { checkedRecipient } from '../lib/recipient';
import { defaultProfile } from '../lib/storage';

afterEach(() => vi.unstubAllGlobals());

it.each(['missing', 'changed again', 'read failed', 'cancel', 'approved', 'same'])('checks project before compose: %s', async scenario => {
  const original = defaultProfile('project');
  const current = { ...original, emailTo: ['new@example.invalid'] };
  const get = vi.fn().mockResolvedValueOnce({ settings: { profiles: [
    scenario === 'missing' ? defaultProfile('other') : scenario === 'same' ? original : current,
  ] } });
  if (scenario === 'read failed') get.mockRejectedValueOnce(new Error('offline'));
  else get.mockResolvedValueOnce({ settings: { profiles: [scenario === 'changed again' ? original : current] } });
  vi.stubGlobal('chrome', { storage: { sync: { get } } });
  const confirm = vi.fn(() => scenario !== 'cancel');
  vi.stubGlobal('window', { confirm, alert: vi.fn() });
  const result = await checkedRecipient(original, ['report.json']);
  expect(result).toEqual(scenario === 'approved' ? current : scenario === 'same' ? original : undefined);
  expect(confirm).toHaveBeenCalledTimes(['missing', 'same'].includes(scenario) ? 0 : 1);
});
