import { FreshMail } from './FreshMail';
import { mailbox } from '@/lib/desk';
import { JiraFields, JiraMapping } from './JiraFields';
import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { copyText } from '@/lib/clipboard';
import { loadSettings } from '@/lib/storage';
import { loadDesks, portal, providers, type Desk } from '@/lib/desk';
import type { ReportMetadata } from '@/lib/types';

export function DeskSettings({ value, questions, change }: { value?: Desk; questions?: string[]; change: (value?: Desk) => void }) {
  const { t } = useT();
  return <fieldset>
    <legend>Help desk</legend>
    <label>{t('desk.provider')}
      <select value={value?.provider ?? ''} onChange={e => {
        const provider = e.currentTarget.value as Desk['provider'];
        change(provider ? { provider, url: '' } : undefined);
      }}>
        <option value="">—</option>
        {Object.entries(providers).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    {value && <>
      <label>{t('desk.address')}
        <input type="url" maxLength={500} placeholder="https://" value={value.url}
          onInput={e => change({ ...value, url: e.currentTarget.value.trim() })} />
      </label>
      {value.provider === 'freshdesk' && <label>{t('fresh.address')}
        <input type="email" value={value.email ?? ''} maxLength={254}
          onInput={e => change({ ...value, email: e.currentTarget.value.trim() || undefined })} />
        {value.email && !mailbox(value.email) && <span role="alert">{t('fresh.invalid')}</span>}
      </label>}
      {value.provider === 'jira' && <JiraMapping mapping={value.jira} questions={questions} change={jira => change({ ...value, jira })} />}
      <p class="hint">{t('desk.local')}</p>
      {!portal(value.url) && <p role="alert">{t('desk.invalid')}</p>}
    </>}
  </fieldset>;
}

type Choice = { id: string; name: string; desk: Desk };

export function PrepareTicket({ report, body }: { report: ReportMetadata; body: string }) {
  const { t } = useT();
  const [choices, setChoices] = useState<Choice[]>();
  const [id, select] = useState('');
  const [status, tell] = useState('');
  useEffect(() => {
    let revision = 0;
    function refresh() {
      const request = ++revision;
      select('');
      tell('');
      setChoices(undefined);
      Promise.all([loadSettings(), loadDesks()]).then(([settings, desks]) => {
        if (request !== revision) return;
        setChoices(settings.profiles.flatMap(({ id, name }) => {
          const desk = desks[id];
          return desk && Object.hasOwn(providers, desk.provider) && portal(desk.url) ? [{ id, name, desk }] : [];
        }));
      }).catch(() => { if (request === revision) setChoices([]); });
    }
    function changed(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if ((area === 'local' && changes.desks) || (area === 'sync' && changes.settings)) refresh();
    }
    refresh();
    chrome.storage.onChanged.addListener(changed);
    return () => { revision++; chrome.storage.onChanged.removeListener(changed); };
  }, []);
  const [active, open] = useState(false);
  const choice = choices?.find(c => c.id === id);
  const url = choice && portal(choice.desk.url);
  const subject = (report.pageTitle || t('mailto.subject.' + report.kind)).replace(/[\r\n]/g, ' ').slice(0, 150);
  if (!active) return <button onClick={() => open(true)}>{t('desk.prepare')}</button>;
  return <fieldset>
    <legend>{t('desk.prepare')}</legend>
    {choices?.length ? <label>{t('desk.project')}
      <select value={id} onChange={e => { select(e.currentTarget.value); tell(''); }}>
        <option value="">—</option>
        {choices.map(c => <option key={c.id} value={c.id}>{c.name} · {providers[c.desk.provider]}</option>)}
      </select>
    </label> : <button onClick={() => void chrome.runtime.openOptionsPage()}>{t('desk.setup')}</button>}
    {choice && url && <>
      <p style="overflow-wrap:anywhere"><strong>{url.host}</strong> {url.pathname}</p>
      <label>{t('desk.subject')}<input readOnly value={subject} /></label>
      <label>{t('desk.body')}<textarea readOnly rows={9} value={body} /></label>
      <p class="hint">{t('desk.notice')}</p>
      <button onClick={async () => tell(await copyText(subject + '\n\n' + body) ? 'reader.copied' : 'clipboard.error')}>{t('desk.copy')}</button>
      <button onClick={() => void chrome.tabs.create({ url: url.href })}>{t('desk.open')}</button>
      {choice.desk.provider === 'freshdesk' && choice.desk.email && mailbox(choice.desk.email) &&
        <FreshMail key={id} email={choice.desk.email} subject={subject} body={body} files={report.files} />}
      {choice.desk.provider === 'jira' && <JiraFields key={id} mapping={choice.desk.jira} summary={subject}
        description={body} build={report.fields?.build} />}
      {status && <p role="status">{t(status)}</p>}
    </>}
  </fieldset>;
}
