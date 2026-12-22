import { snapshot } from './settingsDraft';
import { MAILTO_MAX_LENGTH } from './mailto';
export const providers = { zendesk: 'Zendesk Support', jira: 'Jira Service Management Cloud', freshdesk: 'Freshdesk' };
export interface Desk {
  provider: keyof typeof providers;
  url: string;
  jira?: JiraMap;
  email?: string;
}
export type Desks = Record<string, Desk>;

export function portal(value: string) {
  if (typeof value !== "string" || !/^https:\/\//i.test(value) || /[\s\\\u0000-\u001f\u007f]/.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password && !url.search && !url.hash && !url.port) return url;
  } catch { /* incomplete input */ }
}

export async function loadDesks(): Promise<Desks> {
  return ((await chrome.storage.local.get('desks')).desks as Desks | undefined) ?? {};
}

export async function storeDesks(previous: Desks, next: Desks) {
  await navigator.locks.request('usrhelper-desks', async () => {
    const current = await loadDesks();
    for (const id of new Set([...Object.keys(previous), ...Object.keys(next)])) {
      if (snapshot(previous[id]) === snapshot(next[id])) continue;
      if (snapshot(previous[id]) !== snapshot(current[id])) throw Error('stale');
      if (next[id]) current[id] = next[id];
      else delete current[id];
    }
    await chrome.storage.local.set({ desks: current });
  });
}

export const jiraSources = ['summary', 'description', 'build', 'q1', 'q2', 'q3'] as const;
export type JiraSource = typeof jiraSources[number];
export type JiraMap = Partial<Record<JiraSource, string>>;

export function jiraTarget(mapping: JiraMap | undefined, key: JiraSource) {
  return (mapping?.[key] ?? ({ summary: 'Summary', description: 'Description' } as JiraMap)[key] ?? '').trim();
}

export function mailbox(value: string) {
  return value.length <= 254 && !value.includes('..') &&
    /^[a-z0-9_+-][a-z0-9_.+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
}

export function freshMail(email: string, subject: string, body: string) {
  if (!mailbox(email) || !subject.trim() || /[\r\n]/.test(subject) || body.length > MAILTO_MAX_LENGTH) return;
  const query = new URLSearchParams({ subject, body }).toString().replaceAll('+', '%20');
  const href = 'mailto:' + email + '?' + query;
  return href.length <= MAILTO_MAX_LENGTH ? href : undefined;
}

export interface TicketLink {
  project: string;
  provider: Desk['provider'];
  form: string;
  url: string;
}

export function makeLink(project: string, desk: Desk, value: string): TicketLink | undefined {
  const form = portal(desk.url);
  const url = portal(value);
  if (!form || !url || form.origin !== url.origin || url.href === form.href || url.pathname === '/') return;
  return { project, provider: desk.provider, form: form.href, url: url.href };
}

export function matchesDesk(project: string, desk: Desk, link: TicketLink) {
  const current = makeLink(project, desk, link.url);
  return !!current && current.project === link.project && current.provider === link.provider && current.form === link.form;
}
