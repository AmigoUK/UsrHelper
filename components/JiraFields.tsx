import { useState } from 'preact/hooks';
import { copyText } from '@/lib/clipboard';
import { jiraSources, jiraTarget, type JiraMap } from '@/lib/desk';
import { useT } from '@/lib/i18n';

export function JiraMapping({ mapping, questions, change }: {
  mapping?: JiraMap; questions?: string[]; change: (map: JiraMap) => void;
}) {
  const { t } = useT();
  return <fieldset>
    <legend>{t('jira.fields')}</legend>
    {jiraSources.map((key, i) => <label key={key}>
      {t('jira.' + key)} {questions?.[i - 3]}
      <input maxLength={80} value={mapping?.[key] ?? jiraTarget(undefined, key)}
        onInput={e => change({ ...mapping, [key]: e.currentTarget.value })} />
    </label>)}
  </fieldset>;
}

export function JiraFields({ mapping, summary, description, build }: {
  mapping?: JiraMap; summary: string; description: string; build?: string;
}) {
  const { t } = useT();
  const [message, notify] = useState('');
  return <fieldset>
    <legend>{t('jira.fields')}</legend>
    <p class="hint">{t('jira.manual')}</p>
    {jiraSources.map(key => {
      const target = jiraTarget(mapping, key);
      const question = key.startsWith('q');
      const value = key === 'summary' ? summary : key === 'description' ? description : key === 'build' ? build : '';
      return <div key={key} style="margin:8px 0;overflow-wrap:anywhere">
        <strong>{t('jira.' + key)} → {target || t('jira.unmapped')}</strong>
        {target && (question ? <div>{t('jira.select')}</div> : value ?
          <div>
            {key !== 'description' && <span>{value} </span>}
            <button onClick={async () => notify(await copyText(value) ? t('jira.copied') + ' ' + target : t('clipboard.error'))}>
              {t('jira.copy')} {target}
            </button>
          </div> : <div>{t('jira.missing')}</div>)}
      </div>;
    })}
    <span role="status">{message}</span>
  </fieldset>;
}
