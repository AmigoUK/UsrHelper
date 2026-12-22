import { it, expect } from 'vitest';
import { portal } from '../lib/desk';

it('limits portal links to plain HTTPS locations', () => {
  for (const url of ['http://qa.invalid', 'https://me:pwd@qa.invalid', 'https://qa.invalid/?token=x',
    'javascript:alert(1)', 'https://qa.invalid/#token', 'https://qa.invalid\\@other.invalid']) {
    expect(portal(url)).toBeUndefined();
  }
  expect(portal('https://QA.invalid/form/1')?.href).toBe('https://qa.invalid/form/1');
});
