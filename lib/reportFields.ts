export const fieldKeys = ['severity', 'frequency', 'build'] as const;
export type Field = typeof fieldKeys[number];
export type Answers = Partial<Record<Field, string>>;

export function fieldConfig(value: unknown) {
  const fields = fieldKeys.filter(key => Array.isArray(value) && value.includes(key));
  return fields.length ? { reportFields: fields } : {};
}

export function reportAnswers(fields: readonly Field[] | undefined, answers: Answers) {
  const picked: Answers = {};
  for (const key of fieldKeys) {
    const value = answers[key]?.trim();
    if (fields?.includes(key) && value) picked[key] = value;
  }
  return Object.keys(picked).length ? picked : undefined;
}

export function fieldLines(answers: Answers | undefined, t: (key: string) => string) {
  return fieldKeys.filter(key => answers?.[key]).map(key => t('field.' + key) + ': ' + answers![key]);
}
