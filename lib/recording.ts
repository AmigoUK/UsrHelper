import type { BubblePosition } from './bubblePosition';
import { ClipTimer } from './clipTimer';

export interface ClipRecorderOptions {
  clipMs: number;
  maxMs: number;
  /** Called with each finished clip, in order (index starts at 1). */
  onClip: (blob: Blob, index: number) => void;
  /** UI progress callback, ~1 Hz. */
  onTick?: (totalElapsedMs: number, clipIndex: number, paused: boolean) => void;
  /** Called when the total cap stops the recording. */
  onLimit?: () => void;
}

function pickMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) ?? '';
}

/**
 * Records a stream as a sequence of standalone .webm clips by restarting
 * MediaRecorder at clip boundaries. Pause/resume affects the active recorder
 * and the clip clock.
 */
export class ClipRecorder {
  private recorder: MediaRecorder | null = null;
  private clipFinished = Promise.resolve();
  private splitting = false;
  private timer: ClipTimer;
  private interval: number | undefined;
  private clipIndex = 1;
  private stopped = false;
  private readonly mimeType = pickMimeType();

  constructor(
    private readonly stream: MediaStream,
    private readonly options: ClipRecorderOptions,
  ) {
    this.timer = new ClipTimer(options.clipMs, options.maxMs, performance.now());
  }

  start(): void {
    this.startClipRecorder();
    this.interval = window.setInterval(() => this.tick(), 500);
  }

  pause(): void {
    if (this.stopped || this.timer.paused) return;
    this.recorder?.pause();
    this.timer.pause(performance.now());
    this.emitTick();
  }

  resume(): void {
    if (this.stopped || !this.timer.paused) return;
    this.recorder?.resume();
    this.timer.resume(performance.now());
    this.emitTick();
  }

  moment() {
    if (this.stopped || this.splitting || this.timer.paused || this.recorder?.state !== 'recording') return;
    return this.timer.moment(performance.now(), this.clipIndex);
  }

  get paused(): boolean {
    return this.timer.paused;
  }

  async stop(): Promise<void> {
    if (this.stopped) return this.clipFinished;
    this.stopped = true;
    if (this.interval !== undefined) clearInterval(this.interval);
    await this.finishClip();
  }

  private startClipRecorder(): void {
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(this.stream, this.mimeType ? { mimeType: this.mimeType } : undefined);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    // Register before starting: a track can end on its own. stop() can also
    // race a split after MediaRecorder is inactive but before its final data.
    this.clipFinished = new Promise<void>(resolve => {
      recorder.onstop = () => {
        if (chunks.length) {
          this.options.onClip(new Blob(chunks, { type: this.mimeType || 'video/webm' }), this.clipIndex++);
          chunks.length = 0;
        }
        resolve();
      };
    });
    recorder.start(1000);
    this.recorder = recorder;
    this.timer.markClipStart(performance.now());
  }

  private finishClip(): Promise<void> {
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    return this.clipFinished;
  }

  private tick(): void {
    if (this.stopped) return;
    const now = performance.now();
    this.emitTick();
    if (this.timer.shouldStop(now)) {
      void this.stop().then(() => this.options.onLimit?.());
      return;
    }
    if (!this.splitting && this.timer.shouldSplit(now)) {
      this.splitting = true;
      void this.finishClip().then(() => {
        this.splitting = false;
        if (!this.stopped) this.startClipRecorder();
      });
    }
  }

  private emitTick(): void {
    this.options.onTick?.(this.timer.totalElapsed(performance.now()), this.clipIndex, this.timer.paused);
  }
}

export interface CompositeOptions {
  timestamp: boolean;
}

export interface ComposedStream {
  stream: MediaStream;
  stop: () => void;
  composited: boolean;
  /**
   * Burns a camera track into the video at the given bubble position, or
   * stops drawing it (null). Used when no page can show the live camera bubble.
   * The first track given is read until the compositor stops: cancelling a
   * track processor's stream stalls the camera for every other page using it
   * (the live bubble included), so it is never cancelled, only hidden.
   */
  setCamera: (track: MediaStreamTrack | null, position?: BubblePosition) => void;
}

/**
 * Composes the display stream with an optional timestamp and an optional
 * camera circle, mixed with the given audio tracks. Compositing runs in a Web
 * Worker via MediaStreamTrackProcessor/Generator so it keeps producing frames
 * while the recorder tab is hidden (page rAF/timers are throttled in hidden
 * tabs, which previously froze the recording). Falls back to the raw display
 * stream when the Breakout Box API is unavailable.
 */
export function composeStreams(
  displayStream: MediaStream,
  audioTracks: MediaStreamTrack[],
  { timestamp }: CompositeOptions,
): ComposedStream {
  const displayTrack = displayStream.getVideoTracks()[0];
  if (
    typeof MediaStreamTrackProcessor === 'undefined' ||
    typeof MediaStreamTrackGenerator === 'undefined'
  ) {
    return {
      stream: new MediaStream([displayTrack, ...audioTracks]),
      stop: () => {},
      composited: false,
      setCamera: () => {},
    };
  }

  const processor = new MediaStreamTrackProcessor({ track: displayTrack });
  const generator = new MediaStreamTrackGenerator({ kind: 'video' });
  const worker = new Worker(chrome.runtime.getURL('/compositor-worker.js'));
  let cameraTrack: MediaStreamTrack | null = null;

  worker.postMessage({ readable: processor.readable, writable: generator.writable, timestamp }, [
    processor.readable,
    generator.writable,
  ]);

  return {
    stream: new MediaStream([generator, ...audioTracks]),
    stop: () => {
      worker.postMessage({ type: 'stop' });
      setTimeout(() => worker.terminate(), 500);
    },
    composited: true,
    setCamera: (track, position) => {
      if (!track) {
        worker.postMessage({ type: 'camera', show: false });
        return;
      }
      if (track !== cameraTrack) {
        cameraTrack = track;
        const readable = new MediaStreamTrackProcessor({ track }).readable;
        worker.postMessage({ type: 'camera', show: true, readable, position }, [readable]);
        return;
      }
      worker.postMessage({ type: 'camera', show: true, position });
    },
  };
}
