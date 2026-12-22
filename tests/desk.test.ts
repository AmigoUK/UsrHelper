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
