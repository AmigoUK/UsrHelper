import { it, expect } from 'vitest';
import { frameTime, editFrame } from '../lib/videoFrame';

it('uses the actual playback position with millisecond precision', () => {
  expect(frameTime(59.9998)).toBe('01:00.000');
  expect(frameTime(1.009)).toBe('00:01.009');
});
it.each([{ paused: false }, { seeking: true }, { readyState: 1 }, { videoWidth: 20000 }])(
  'does not store a frame while unsafe or unavailable %o', async patch => {
    const video = { paused: true, seeking: false, readyState: 2, videoWidth: 640, videoHeight: 480, ...patch };
    await expect(editFrame(video as HTMLVideoElement, true)).rejects.toThrow('Frame unavailable');
  });
