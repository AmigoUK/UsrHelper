import { afterEach, expect, it, vi } from 'vitest';
import { saveTicket } from '../lib/storage';

afterEach(() => vi.unstubAllGlobals());
it('updates just the current reference and rejects stale or missing entries', async () => {
  let history = [{id:'new'}, {id:'a',ticket:'QA-217'}, {id:'b',ticket:'QA-217'}];
  vi.stubGlobal('navigator', {locks:{ request: (_: string, fn: () => unknown) => fn() }});
  vi.stubGlobal('chrome',{ storage:{ local:{
    get: async () => ({history: structuredClone(history)}),
    set: async (data: {history: typeof history}) => { history = data.history; },
  }}});
  expect(await saveTicket('gone', undefined, 'QA-1')).toBe(false);
  expect(await saveTicket('a', 'QA-216', 'QA-2')).toBe(false);
  expect(await saveTicket('a', 'QA-217', 'x'.repeat(65))).toBe(false);
  expect(await saveTicket('a', 'QA-217', '  #418 ')).toBe(true);
  expect(history[1].ticket).toBe('#418');
  expect(await saveTicket('a', '#418', '')).toBe(true);
  expect(history).toEqual([{id:'new'}, {id:'a'}, {id:'b',ticket:'QA-217'}]);
});
