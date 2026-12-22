import type { HistoryEntry } from './types';

export const outcomes = ['fixed', 'present', 'blocked'] as const;
export type Retest = { originalId: string; outcome: typeof outcomes[number] };

export function canLink(rows: HistoryEntry[], current: HistoryEntry, originalId: string): boolean {
  const visited = new Set([current.id]);
  let id = originalId;
  while (id && !visited.has(id)) {
    visited.add(id);
    const row = rows.find(r => r.id === id);
    if (!row?.profileId || row.profileId !== current.profileId) return false;
    if (!row.retest) return true;
    id = row.retest.originalId;
  }
  return false;
}

export function unlinkMissing(rows: HistoryEntry[]) {
  for (const row of rows) {
    if (row.retest && !rows.some(r => r.id === row.retest!.originalId)) delete row.retest;
  }
  return rows;
}
