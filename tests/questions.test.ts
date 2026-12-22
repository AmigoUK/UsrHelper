import { expect, it } from 'vitest';
import { prompts, withAnswers } from '../lib/questions';

it('matches duplicate labels by project and position and keeps only filled answers', () => {
  const labels = ['Wersja?', 'Wersja?', 'Empty', 'Fourth'];
  const saved = prompts('one', labels);
  expect(saved).toHaveLength(3);
  saved[1].value = 'Łódź';
  saved[2].value = '  ';
  expect(withAnswers('Free', 'one', labels, saved)).toBe('Free\n\nWersja? — Łódź');
  expect(withAnswers('', 'two', labels, saved)).toBe('');
  expect(withAnswers('', 'one', ['Wersja?', 'Changed'], saved)).toBe('');
  expect(withAnswers('', 'one', undefined, saved)).toBe('');
  expect(withAnswers('', 'one', labels, [])).toBe('');
  expect(saved[1].value).toBe('Łódź');
});
