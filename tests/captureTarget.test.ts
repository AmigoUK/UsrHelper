import { describe, expect, it } from 'vitest';
import { hostTabFor, targetFromActive } from '../lib/captureTarget';

const web = (tabId: number, windowId: number) => ({ tabId, windowId, url: 'https://a.test/' });

describe('targetFromActive', () => {
  it('browser: keeps tab and window of the active tab', () => {
    expect(targetFromActive('browser', web(3, 1), 9)).toEqual({ surface: 'browser', tabId: 3, windowId: 1 });
  });
  it('omits tabId when the active tab is the recorder', () => {
    expect(targetFromActive('browser', web(9, 1), 9)).toEqual({ surface: 'browser', windowId: 1 });
  });
  it('omits tabId on a restricted page', () => {
    const active = { tabId: 3, windowId: 1, url: 'chrome://settings' };
    expect(targetFromActive('browser', active, 9)).toEqual({ surface: 'browser', windowId: 1 });
  });
  it('window: window id plus active tab', () => {
    expect(targetFromActive('window', web(3, 1), 9)).toEqual({ surface: 'window', tabId: 3, windowId: 1 });
  });
  it('monitor: surface plus active tab', () => {
    expect(targetFromActive('monitor', web(3, 1), 9)).toEqual({
      surface: 'monitor',
      tabId: 3,
      windowId: 1,
    });
  });
  it('handles no active tab', () => {
    expect(targetFromActive('monitor', null, 9)).toEqual({ surface: 'monitor' });
  });
});

describe('hostTabFor', () => {
  it('browser always keeps', () => {
    expect(hostTabFor({ surface: 'browser', tabId: 3, windowId: 1 }, web(4, 1), 9)).toBe('keep');
  });
  it('window: other window keeps, same window follows', () => {
    const target = { surface: 'window' as const, windowId: 1 };
    expect(hostTabFor(target, web(5, 2), 9)).toBe('keep');
    expect(hostTabFor(target, web(5, 1), 9)).toBe(5);
  });
  it('monitor follows the active tab', () => {
    expect(hostTabFor({ surface: 'monitor' }, web(5, 1), 9)).toBe(5);
  });
  it('focus left Chrome keeps', () => {
    expect(hostTabFor({ surface: 'monitor' }, null, 9)).toBe('keep');
  });
  it('recorder or restricted tab hosts nothing', () => {
    expect(hostTabFor({ surface: 'monitor' }, web(9, 1), 9)).toBeNull();
    expect(hostTabFor({ surface: 'monitor' }, { tabId: 5, windowId: 1, url: 'chrome://x' }, 9)).toBeNull();
  });
});
