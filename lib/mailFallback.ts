import { translate as t } from './i18n';
import type { MailtoInput } from './mailto';

export function manualMail(input: MailtoInput) {
  const dialog = document.createElement('dialog');
  const message = document.createElement('p');
  message.textContent = t('mailto.manual');
  const text = document.createElement('textarea');
  text.readOnly = true;
  text.rows = 12;
  text.style.width = 'min(540px, 75vw)';
  text.value = [t('popup.history.to') + ' ' + input.to.join(', '), 'CC: ' + input.cc.join(', '),
    input.subject, '', input.body].join('\n');
  const close = document.createElement('button');
  close.textContent = t('common.cancel');
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.append(message, text, document.createElement('br'), close);
  document.body.append(dialog);
  dialog.showModal();
  text.select();
}
