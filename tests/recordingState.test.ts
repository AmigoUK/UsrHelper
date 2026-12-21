import { describe, expect, it } from 'vitest';
import {
  BADGE_DIM,
  BADGE_GREY,
  BADGE_RED,
  badgeFor,
  micFailure,
  elapsedAt,
  formatElapsed,
  type RecordingPhase,
  type RecordingState,
} from '../lib/recordingState';

const rec = (phase: RecordingPhase, elapsedMs = 0, updatedAt = 1000): RecordingState => ({
  phase,
  elapsedMs,
  updatedAt,
  recorderTabId: 7,
  mic: 'ready',
});

describe('recordingState', () => {
  it.each([
    ['NotFoundError', 'none'],
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotReadableError', 'unavailable'],
    ['AbortError', 'unavailable'],
  ])('describes microphone failure %s', (name, status) => {
    expect(micFailure(name)).toBe(status);
  });
  it('blinks red/dim while recording', () => {
    expect(badgeFor(rec('recording'), true)).toEqual({ text: 'REC', color: BADGE_RED });
    expect(badgeFor(rec('recording'), false)).toEqual({ text: 'REC', color: BADGE_DIM });
  });
  it('is steady grey while paused, whatever the blink phase', () => {
    expect(badgeFor(rec('paused'), true)).toEqual({ text: 'REC', color: BADGE_GREY });
    expect(badgeFor(rec('paused'), false)).toEqual({ text: 'REC', color: BADGE_GREY });
  });
  it('is empty during the countdown and when idle', () => {
    expect(badgeFor(rec('countdown'), true).text).toBe('');
    expect(badgeFor(null, true).text).toBe('');
  });
  it('advances elapsed only while recording', () => {
    expect(elapsedAt(rec('recording', 5000, 1000), 4000)).toBe(8000);
    expect(elapsedAt(rec('paused', 5000, 1000), 4000)).toBe(5000);
    expect(elapsedAt(rec('countdown', 0, 1000), 4000)).toBe(0);
  });
  it('formats mm:ss without capping minutes', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(61_999)).toBe('01:01');
    expect(formatElapsed(75 * 60_000 + 3000)).toBe('75:03');
  });
});
