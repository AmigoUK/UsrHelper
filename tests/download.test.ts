import { expect, it } from 'vitest';
import { completedPath } from '../lib/save';

it('uses the final basename without disclosing the Downloads location', () => {
  for (const path of ['C:\\User\\x (1).png', '/home/user/x (1).png']) {
    expect(completedPath('project/x.png', path)).toBe('project/x (1).png');
  }
  expect(completedPath('x.png')).toBe('x.png');
});
