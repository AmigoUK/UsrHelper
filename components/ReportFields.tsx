import { fieldKeys, type Answers, type Field } from '@/lib/reportFields';
import { useT } from '@/lib/i18n';

export function ReportFields({ fields, answers, change }: {
  fields?: Field[];
  answers: Answers;
  change: (answers: Answers) => void;
}) {
  const { t } = useT();
  if (!fields?.length) return null;
  return <fieldset>
    <legend>{t('field.title')}</legend>
    {fieldKeys.map(key => fields.includes(key) && <label key={key}>
      {t('field.' + key)}
      <input value={answers[key] ?? ''} maxLength={80}
        onInput={e => change({ ...answers, [key]: e.currentTarget.value })} />
    </label>)}
  </fieldset>;
}
