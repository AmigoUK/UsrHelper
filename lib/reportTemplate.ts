import en from './i18n/en.json';
import pl from './i18n/pl.json';
import type { Language } from './i18n';

export const MAX_TEMPLATE = 2000;
const presets = { en: en['options.template.preset'], pl: pl['options.template.preset'] };

/** Store plain text so shared projects keep their wording across UI languages.
 * Only remove a complete, unedited preset and its own separator. */
export function templateAction(text: string, lang: Language) {
  for (const preset of Object.values(presets)) {
    if (text === preset) return { remove: true, value: '' };
    const suffix = '\n\n' + preset;
    if (text.endsWith(suffix)) return { remove: true, value: text.slice(0, -suffix.length) };
  }
  const value = (text ? text + '\n\n' : '') + presets[lang];
  return { remove: false, value: value.length <= MAX_TEMPLATE ? value : null };
}

export function guidedLabels(template?: string) {
  return template && Object.values(presets).includes(template) ? template.split('\n\n') : undefined;
}

export function guidedText(labels: string[], answers: string[]) {
  return labels.flatMap((label, i) => answers[i]?.trim() ? [label + ' ' + answers[i]] : []).join('\n\n');
}

// Only drop the untouched built-in skeleton. Preserve free text and custom templates exactly.
export function exportDescription(value: string, template?: string) {
  return guidedLabels(template) && value === template ? '' : value;
}
