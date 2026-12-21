import { expect, it } from 'vitest';
import { contrastInk, DEFAULT_STYLE, readStyle } from '../lib/annotations/style';
import { buildProfileFile, parseProfileFile } from '../lib/profileFile';
import { defaultProfile } from '../lib/storage';

it('keeps legacy profiles optional and lines solid by default', () => {
  expect(buildProfileFile(defaultProfile('p')).profile).not.toHaveProperty('annotationStyle');
  expect(DEFAULT_STYLE.line).toBe('solid');
  expect(readStyle([])).toBeUndefined();
});

it('round trips project defaults without affecting the next profile', () => {
  const annotationStyle = { ...DEFAULT_STYLE, line: 'dotted', font: 'mono', outline: false, textSize: 42 } as const;
  const file = buildProfileFile({ ...defaultProfile('p'), annotationStyle });
  const result = parseProfileFile(JSON.stringify(file));
  expect(result.ok && result.profile.annotationStyle).toEqual(annotationStyle);
  expect(defaultProfile('q').annotationStyle).toBeUndefined();
});

it('allows only known values and bounded integers from shared files', () => {
  const file = buildProfileFile(defaultProfile('p'));
  Object.assign(file.profile, { annotationStyle: {
    font: '__proto__', color: 'url(https://example.invalid)', line: 'unknown', width: 1.2,
    stepSize: 9999, textSize: -1, outline: 'no', extra: 'drop',
  } });
  const result = parseProfileFile(JSON.stringify(file));
  expect(result.ok && result.profile.annotationStyle).toEqual(DEFAULT_STYLE);
});

it('chooses contrasting ink for pale and dark markers', () => {
  expect(contrastInk('#ffffff')).toBe('#000000');
  expect(contrastInk('#eab308')).toBe('#000000');
  expect(contrastInk('#0f172a')).toBe('#ffffff');
  expect(contrastInk('#2563eb')).toBe('#ffffff');
});
