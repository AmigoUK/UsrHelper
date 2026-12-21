/** Values outside the UI choices must never trigger deletion. */
export function retentionDays(value: unknown): 0 | 1 | 7 | 30 {
  return value === 1 || value === 7 || value === 30 ? value : 0;
}

export function expiredCapture(capturedAt: unknown, days: unknown, now: number): boolean {
  const ttl = retentionDays(days);
  if (!ttl || typeof capturedAt !== 'string') return false;
  const timestamp = Date.parse(capturedAt);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === capturedAt &&
    now - timestamp >= ttl * 86_400_000;
}

interface EditorTab {
  id?: number;
  url?: string;
  pendingUrl?: string;
}

/** Protect both sides of a navigation, including restored and duplicated tabs. */
export function openCaptureIds(tabs: EditorTab[], editorUrl: string, exceptTab?: number): Set<string> {
  const ids = new Set<string>();
  for (const tab of tabs) {
    if (exceptTab !== undefined && tab.id === exceptTab) continue;
    for (const url of [tab.url, tab.pendingUrl]) {
      if (!url?.startsWith(editorUrl + '?')) continue;
      const id = new URL(url).searchParams.get('id');
      if (id) ids.add(id);
    }
  }
  return ids;
}
