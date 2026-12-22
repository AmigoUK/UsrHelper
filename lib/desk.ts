export const providers = { zendesk: 'Zendesk Support', jira: 'Jira Service Management Cloud', freshdesk: 'Freshdesk' };
export interface Desk {
  provider: keyof typeof providers;
  url: string;
  jira?: JiraMap;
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
      if (JSON.stringify(previous[id]) === JSON.stringify(next[id])) continue;
      if (JSON.stringify(previous[id]) !== JSON.stringify(current[id])) throw Error('stale');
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
