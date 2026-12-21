import { useRef } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { templateAction } from '@/lib/reportTemplate';

interface Props {
  value: string;
  template?: string;
  onChange: (text: string) => void;
}

export function ReportDescription({ value, template, onChange }: Props) {
  const { t, lang } = useT();
  const field = useRef<HTMLTextAreaElement>(null);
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
      {guided && value === template && (
        <button type="button" onClick={() => {
          onChange('');
          field.current?.focus();
        }}>{t('options.template.freeText')}</button>
      )}
    </>
  );
}
