import { describe, expect, it } from 'vitest';
import { burnsCamera } from '../lib/cameraFallback';
import type { RecordingSession } from '../lib/messages';

const base: RecordingSession = {
  target: { surface: 'monitor', windowId: 1 },
  camera: true,
  recorderTabId: 1,
  hostTabId: 7,
};

describe('burnsCamera', () => {
  it('is off without a session', () => {
    expect(burnsCamera(undefined)).toBe(false);
  });

  it('is off when the camera is off', () => {
    expect(burnsCamera({ ...base, camera: false, hostTabId: null, cameraBlocked: true })).toBe(false);
  });

  it('is off while a page hosts the live bubble', () => {
    expect(burnsCamera(base)).toBe(false);
    expect(burnsCamera({ ...base, cameraBlocked: false })).toBe(false);
  });

  it('is on when no tab can host the bubble', () => {
    expect(burnsCamera({ ...base, hostTabId: null })).toBe(true);
  });

  it('is on when the host page blocks the camera', () => {
    expect(burnsCamera({ ...base, cameraBlocked: true })).toBe(true);
  });
});
