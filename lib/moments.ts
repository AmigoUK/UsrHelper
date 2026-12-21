import { formatElapsed } from './recordingState';
import type { ReportMetadata } from './types';

export function momentLines(meta: Pick<ReportMetadata, 'moments' | 'files'>, missing: string) {
  return (meta.moments ?? []).map(m => {
    const name = meta.files[m.clip - 1];
    const clip = name?.toLowerCase().endsWith('.webm') ? name : missing;
    return [formatElapsed(m.elapsedMs), clip, '+' + formatElapsed(m.offsetMs), m.label].filter(Boolean).join(' · ');
  });
}
