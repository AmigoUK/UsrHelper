import { afterEach, expect, it, vi } from 'vitest';
import { ClipRecorder } from '../lib/recording';

class StubRecorder {
  static isTypeSupported() { return true; }
  static current: StubRecorder;
  state = 'inactive';
  ondataavailable!: (e: { data: Blob }) => void;
  onstop!: () => void;
  start() {
    StubRecorder.current = this;
    this.state = 'recording';
  }
  stop() { this.state = 'inactive'; }
  deliver() {
    this.ondataavailable({ data: new Blob(['video']) });
    this.onstop();
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(['split', 'limit', 'external'])('stop waits for final data during %s and publishes it once', async mode => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('MediaRecorder', StubRecorder);
  const onClip = vi.fn();
  const onLimit = vi.fn();
  const recorder = new ClipRecorder({} as MediaStream, {
    clipMs: 500, maxMs: mode === 'limit' ? 500 : 5000, onClip, onLimit,
  });
  recorder.start();
  const media = StubRecorder.current;
  if (mode === 'external') media.stop();
  else await vi.advanceTimersByTimeAsync(500);
  expect(media.state).toBe('inactive');
  const stopped = vi.fn();
  const pending = Promise.all([recorder.stop(), recorder.stop()]).then(stopped);
  await vi.advanceTimersByTimeAsync(1);
  expect(stopped).not.toHaveBeenCalled();
  media.deliver();
  await pending;
  expect(onClip).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), 1);
  expect(onLimit).toHaveBeenCalledTimes(mode === 'limit' ? 1 : 0);
  expect(StubRecorder.current).toBe(media);
});
