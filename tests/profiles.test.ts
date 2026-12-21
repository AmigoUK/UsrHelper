import { expect, it } from 'vitest';
import { consoleDomains, profileForUrl, reporterFor, resolveProfile } from '../lib/profiles';
import { defaultProfile, defaultSettings } from '../lib/storage';

const a = { ...defaultProfile('a'), domains: ['app.a.com'] };
const b = { ...defaultProfile('b'), domains: ['*.b.com'], customerNo: 'B-7' };
const s = { ...defaultSettings(), profiles: [a, b, { ...a, id: 'c' }], activeProfileId: 'b' };
const reporter = { ...s.reporter, company: 'ACME', customerNo: 'G-1' };

it('resolves a chosen profile', () => expect(resolveProfile(s, 'c').id).toBe('c'));
it.each(['gone', null, undefined])('uses the default for %s', id => {
  expect(resolveProfile(s, id)).toBe(b);
});
it('uses the first profile if the default disappeared', () => {
  expect(resolveProfile({ ...s, activeProfileId: 'gone' })).toBe(a);
});
it('picks the first matching profile', () => {
  expect(profileForUrl(s, 'https://app.a.com/x')).toBe('a');
});
it('matches wildcards', () => {
  expect(profileForUrl({ ...s, activeProfileId: 'a' }, 'https://x.b.com')).toBe('b');
});
it.each(['https://other.org/', undefined, 'invalid', 'chrome://newtab/'])('falls back for %s', url => {
  expect(profileForUrl(s, url)).toBe('b');
});
it('only overrides the customer number', () => {
  expect(reporterFor(reporter, b)).toEqual({ ...reporter, customerNo: 'B-7' });
  expect(reporter.customerNo).toBe('G-1');
  expect(reporterFor(undefined, b)).toBeUndefined();
});
it('keeps the general number without an override', () => {
  expect(reporterFor(reporter, a)).toBe(reporter);
  expect(reporterFor(reporter, { ...b, customerNo: '  ' })).toBe(reporter);
});
it('includes console domains from every profile', () => {
  expect(consoleDomains(s)).toEqual(['app.a.com', '*.b.com', 'app.a.com']);
});
