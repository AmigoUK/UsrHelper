import { useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { copyText } from '@/lib/clipboard';
import { freshMail } from '@/lib/desk';

export function FreshMail({ email, subject, body, files }: {
  email: string; subject: string; body: string; files: string[];
}) {
  const { t } = useT();
  const [title, edit] = useState(subject);
  const [approved, confirm] = useState(false);
  const [status, tell] = useState('');
  const href = freshMail(email, title, body);
  return <fieldset>
    <legend>Freshdesk</legend>
    <label>{t('fresh.subject')}<input maxLength={150} value={title}
      onInput={e => { edit(e.currentTarget.value); confirm(false); tell(''); }} /></label>
    <p>{t('fresh.files')}</p>
    {files.map((file, i) => <label key={i} style="display:block;overflow-wrap:anywhere">
      <input type="checkbox" /> <bdi>{file}</bdi>
    </label>)}
    <label style="display:block;margin:10px 0">
      <input type="checkbox" checked={approved} onChange={e => confirm(e.currentTarget.checked)} />
      {t('fresh.confirm')} <strong>{email}</strong>
    </label>
    {href ? <button disabled={!approved} onClick={() => {
      tell('fresh.fallback');
      window.location.href = href;
    }}>{t('fresh.open')}</button> : <p>{t('fresh.long')}</p>}
    <button onClick={async () => tell(await copyText([email, title, '', body].join('\n')) ? 'fresh.copied' : 'clipboard.error')}>
      {t('fresh.copy')}
    </button>
    {status && <p role="status">{t(status)}</p>}
  </fieldset>;
}
