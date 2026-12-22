import { it, expect } from 'vitest';
import { portal } from '../lib/desk';

it('limits portal links to plain HTTPS locations', () => {
  for (const url of ['http://qa.invalid', 'https://me:pwd@qa.invalid', 'https://qa.invalid/?token=x',
    'javascript:alert(1)', 'https://qa.invalid/#token', 'https://qa.invalid\\@other.invalid']) {
    expect(portal(url)).toBeUndefined();
  }
  expect(portal('https://QA.invalid/form/1')?.href).toBe('https://qa.invalid/form/1');
});

import { jiraTarget } from '../lib/desk';

it('keeps Jira mappings explicit and respects cleared defaults', () => {
  expect(jiraTarget(undefined, 'summary')).toBe('Summary');
  expect(jiraTarget({ summary: '' }, 'summary')).toBe('');
  expect(jiraTarget({ build: ' Wersja ' }, 'build')).toBe('Wersja');
  expect(jiraTarget({}, 'q1')).toBe('');
});

import { freshMail } from '../lib/desk';

it('hands a single mailbox the exact reviewed text or falls back without truncating', () => {
  const to = 'support+qa@example.invalid';
  const body = 'Łódź &cc=other@example.invalid';
  const url = new URL(freshMail(to, 'QA & #2', body)!);
  expect(url.pathname).toEqual(to);
  expect(url.searchParams.get('body')).toEqual(body);
  expect(url.searchParams.has('cc')).toBe(false);
  expect(freshMail(to, 'QA', 'ą'.repeat(2000))).toBeUndefined();
  expect(freshMail(to + ',x@qa.invalid', 'QA', body)).toBeUndefined();
  expect(freshMail(to, 'QA\nCC: x@qa.invalid', body)).toBeUndefined();
});

import { snapshot } from '../lib/settingsDraft';

it('ignores key order after Chrome serializes a project destination', () => {
  const form = { provider: 'jira', url: 'https://qa.invalid', jira: { summary: 'S', build: 'B' } };
  const stored = { jira: { build: 'B', summary: 'S' }, provider: 'jira', url: 'https://qa.invalid' };
  expect(snapshot(form)).toBe(snapshot(stored));
  expect(snapshot(form)).not.toBe(snapshot({ ...stored, url: 'https://other.invalid' }));
});
import { makeLink, matchesDesk } from '../lib/desk';

it('binds a ticket to the full destination and project, never just its number', () => {
  const desk = { provider: 'jira', url: 'https://qa.invalid/portal/1' } as const;
  const link = makeLink('one', desk, 'https://qa.invalid/ticket/123')!;
  expect(matchesDesk('one', desk, link)).toBe(true);
  expect(matchesDesk('two', desk, link)).toBe(false);
  expect(matchesDesk('one', { ...desk, provider: 'freshdesk' }, link)).toBe(false);
  expect(matchesDesk('one', { ...desk, url: 'https://qa.invalid/portal/2' }, link)).toBe(false);
  expect(makeLink('one', desk, 'https://qa.invalid.other.invalid/123')).toBeUndefined();
});
