import { expect, it } from 'vitest';
import { guidedLabels, guidedText, exportDescription, templateAction, MAX_TEMPLATE } from '../lib/reportTemplate';
import { buildProfileFile, parseProfileFile } from '../lib/profileFile';
import { defaultProfile } from '../lib/storage';

const en = 'Steps:\n\nExpected:\n\nActual:';
const pl = 'Kroki do odtworzenia:\n\nOczekiwany wynik:\n\nRzeczywisty wynik:';

it.each([['en', en], ['pl', pl]] as const)('offers an editable %s preset only on request', (lang, preset) => {
  expect(defaultProfile().descriptionTemplate).toBe('');
  expect(templateAction('', lang)).toEqual({ remove: false, value: preset });
  expect(templateAction(preset, lang)).toEqual({ remove: true, value: '' });
});

it('preserves custom wording and whitespace across a language change', () => {
  const original = 'Customer reference:  \n';
  const added = templateAction(original, 'pl').value!;
  expect(added).toBe(original + '\n\n' + pl);
  expect(templateAction(added, 'en')).toEqual({ remove: true, value: original });
  expect(templateAction(added + ' edited', 'pl').remove).toBe(false);
});

it('never truncates existing text to fit a preset in an imported profile', () => {
  const prefix = 'x'.repeat(MAX_TEMPLATE - en.length - 2);
  const descriptionTemplate = templateAction(prefix, 'en').value!;
  const file = buildProfileFile({ ...defaultProfile(), descriptionTemplate });
  const result = parseProfileFile(JSON.stringify(file));
  expect(result.ok && result.profile.descriptionTemplate).toBe(prefix + '\n\n' + en);
  expect(templateAction(prefix + '!', 'en').value).toBeNull();
});

it('keeps customized descriptions intact and omits empty guided answers', () => {
  const preset = templateAction('', 'en').value!;
  expect(exportDescription(preset, preset)).toBe('');
  expect(guidedLabels('Note\n\n' + preset)).toBeUndefined();
  expect(exportDescription('my text', preset)).toBe('my text');
  expect(guidedText(guidedLabels(preset)!, ['a\nb', ' ', 'c'])).toBe('Steps: a\nb\n\nActual: c');
  expect(guidedText(guidedLabels(templateAction('', 'pl').value!)!, ['', '', 'wynik'])).toBe('Rzeczywisty wynik: wynik');
});
