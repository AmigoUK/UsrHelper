import type { Recording } from './clipRecovery';
import type { ReportMetadata } from './types';

export function recoveryParts(record: Recording, downloads: Set<number>) {
  const ordered = [...record.clips].sort((a, b) => a.index - b.index);
  const present = ordered.filter(c => downloads.has(c.downloadId));
  return {
    present,
    partial: present.length !== ordered.length || present.some((clip, i) => clip.index !== i + 1),
    mapping: present.map(clip => '#' + clip.index + ' · ' + clip.name).join('\n'),
  };
}

export function recoveredMetadata(record: Recording, parts: ReturnType<typeof recoveryParts>,
  description: string, version: string): ReportMetadata {
  if (!parts.present.length) throw Error('No completed clips');
  return {
    kind: 'screencast', description: [description, parts.mapping].filter(Boolean).join('\n\n'),
    capturedAt: record.startedAt, files: parts.present.map(c => c.name), pageTitle: '', pageUrl: '',
    notes: [], consoleErrors: [], clickPath: [], extensionVersion: version,
  };
}
