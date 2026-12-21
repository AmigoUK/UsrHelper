import { it, expect } from 'vitest';
import { fieldConfig, reportAnswers, fieldLines } from '../lib/reportFields';
import { buildProfileFile, parseProfileFile } from '../lib/profileFile';
import { defaultProfile } from '../lib/storage';

it('round trips only enabled field names and ignores untrusted keys', () => {
  const file = buildProfileFile({ ...defaultProfile(), reportFields: ['severity', 'build'] });
  expect(file.profile.reportFields).toEqual(['severity', 'build']);
  const parsed = parseProfileFile(JSON.stringify(file));
  expect(parsed.ok && parsed.profile.reportFields).toEqual(['severity', 'build']);
  expect(fieldConfig(['other', 'severity', 'severity'])).toEqual({ reportFields: ['severity'] });
  expect(fieldConfig(undefined)).toEqual({});
});

it('leaves disabled and blank answers out of the report', () => {
  const answers = reportAnswers(['severity', 'build'], { severity: ' ', build: ' 123 ', frequency: 'private' });
  expect(answers).toEqual({ build: '123' });
  expect(fieldLines(answers, key => key)).toEqual(['field.build: 123']);
  expect(reportAnswers([], { build: '123' })).toBeUndefined();
});
