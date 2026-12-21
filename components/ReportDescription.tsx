import { useRef, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { guidedLabels, guidedText, templateAction } from '@/lib/reportTemplate';

interface Props {
  value: string;
  template?: string;
  onChange: (text: string) => void;
}

export function ReportDescription({ value, template, onChange }: Props) {
  const { t, lang } = useT();
  const field = useRef<HTMLTextAreaElement>(null);
  const labels = guidedLabels(template);
  const [sections, setSections] = useState(['', '', '']);
  const [form, setForm] = useState(false);
  const completeText = labels ? guidedText(labels, sections) : '';
  const missing = labels?.filter((_, i) => !sections[i].trim());
  if (form && labels) return (
    <fieldset>
      <legend>{t('editor.description.label')}</legend>
      {labels.map((label, index) => <label key={index}>{label}
        <textarea rows={3} value={sections[index]} style="display:block;width:100%" onInput={e => {
          const next = [...sections];
          next[index] = e.currentTarget.value;
          setSections(next);
          onChange(guidedText(labels, next));
        }} />
      </label>)}
      {!!missing?.length && <p class="hint">{t('guided.missing')} {missing.map(s => s.slice(0, -1)).join(', ')}</p>}
      <button type="button" onClick={() => setForm(false)}>{t('options.template.freeText')}</button>
    </fieldset>
  );
  const guided = !!template && templateAction(template, lang).remove;
  return (
    <>
      <label for="report-description">{t('editor.description.label')}</label>
      <textarea
        ref={field}
        id="report-description"
        rows={guided ? 6 : 4}
        style="flex: 1; min-height: 120px; resize: vertical;"
        value={value}
        placeholder={t('editor.description.placeholder')}
        onInput={e => onChange(e.currentTarget.value)}
      />
      {labels && (value === template || value === completeText) &&
        <button type="button" onClick={() => {
          if (value === template) setSections(['', '', '']);
          setForm(true);
          if (value === template) onChange('');
        }}>{t('guided.start')}</button>}
      {guided && value === template && (
        <button type="button" onClick={() => {
          onChange('');
          field.current?.focus();
        }}>{t('options.template.freeText')}</button>
      )}
    </>
  );
}
