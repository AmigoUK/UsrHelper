export type RecordingPhase = 'countdown' | 'recording' | 'paused';

export type MicStatus = 'pending' | 'ready' | 'muted' | 'lost' | 'denied' | 'none' | 'unavailable' | 'skipped';

export function micFailure(name: string): MicStatus {
  if (name === 'NotFoundError') return 'none';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return 'unavailable';
}

/** Shared recording state; `elapsedMs` is the total at `updatedAt` (epoch ms). */
export interface RecordingState {
  mic: MicStatus;
  micMuted?: boolean;
  tabAudio?: import('./tabAudio').TabAudio;
  phase: RecordingPhase;
  elapsedMs: number;
  updatedAt: number;
  recorderTabId: number;
}

/** Key in chrome.storage.session. */
export const RECORDING_STATE_KEY = 'recordingState';

export const BADGE_RED = '#dc2626';
export const BADGE_DIM = '#7f1d1d';
export const BADGE_GREY = '#6b7280';

export function badgeFor(
  state: RecordingState | null,
  blinkOn: boolean,
): { text: string; color: string } {
  if (state?.phase === 'recording') return { text: 'REC', color: blinkOn ? BADGE_RED : BADGE_DIM };
  if (state?.phase === 'paused') return { text: 'REC', color: BADGE_GREY };
  return { text: '', color: BADGE_RED };
}

export function elapsedAt(state: RecordingState, now: number): number {
  return state.phase === 'recording' ? state.elapsedMs + (now - state.updatedAt) : state.elapsedMs;
}

export function formatElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
