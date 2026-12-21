/**
 * Compositing worker: draws each display VideoFrame onto an OffscreenCanvas,
 * overlays the timestamp and, when no page can show the live camera bubble,
 * the camera circle, and emits composed frames.
 * Runs in a worker because the recorder tab is usually hidden while the user
 * demos their app — page rAF/timers are throttled there, workers are not.
 */

import { DEFAULT_BUBBLE_POSITION, frameBubbleRect, type BubblePosition } from '@/lib/bubblePosition';

interface InitMessage {
  readable: ReadableStream<VideoFrame>;
  writable: WritableStream<VideoFrame>;
  timestamp: boolean;
}

let stopped = false;
/** The newest camera frame; null until the camera is burned in. */
let latestCamera: VideoFrame | null = null;
let cameraPosition: BubblePosition = DEFAULT_BUBBLE_POSITION;
/** Whether the camera is drawn right now. Its stream keeps being read either way (see setCamera). */
let cameraShown = false;

export default defineUnlistedScript(() => {
  self.addEventListener('message', (event) => {
    const data = (event as MessageEvent).data;
    if (data?.type === 'stop') {
      stopped = true;
      return;
    }
    if (data?.type === 'camera') {
      cameraShown = data.show === true;
      if (data.position) cameraPosition = data.position as BubblePosition;
      if (data.readable) void pumpCamera(data.readable as ReadableStream<VideoFrame>);
      return;
    }
    void run(data as InitMessage);
  });
});

async function run({ readable, writable, timestamp }: InitMessage): Promise<void> {
  const reader = readable.getReader();
  const writer = writable.getWriter();
  let canvas: OffscreenCanvas | null = null;
  let ctx: OffscreenCanvasRenderingContext2D | null = null;

  for (;;) {
    const { value: frame, done } = await reader.read();
    if (done || !frame) break;
    if (stopped) {
      frame.close();
      break;
    }
    const w = frame.displayWidth;
    const h = frame.displayHeight;
    if (!canvas || canvas.width !== w || canvas.height !== h) {
      canvas = new OffscreenCanvas(w, h);
      ctx = canvas.getContext('2d');
    }
    ctx!.drawImage(frame, 0, 0, w, h);
    drawCamera(ctx!, w, h);
    if (timestamp) drawClock(ctx!, w, h);

    const out = new VideoFrame(canvas, { timestamp: frame.timestamp });
    frame.close();
    try {
      await writer.write(out);
    } catch {
      out.close();
      break;
    }
  }
  reader.releaseLock();
  try {
    await writer.close();
  } catch {
    // Generator already stopped.
  }
  latestCamera?.close();
  latestCamera = null;
}

/** Keeps the newest camera frame. Never cancels the stream: that would stall the camera elsewhere. */
async function pumpCamera(readable: ReadableStream<VideoFrame>): Promise<void> {
  const reader = readable.getReader();
  for (;;) {
    const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true }));
    if (done || !value) break;
    latestCamera?.close();
    latestCamera = stopped ? null : value;
    if (stopped) value.close();
  }
}

function drawCamera(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): void {
  const cam = latestCamera;
  if (!cam || !cameraShown) return;
  const { left, top, size } = frameBubbleRect(cameraPosition, w, h);
  const r = size / 2;
  const cx = left + r;
  const cy = top + r;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const side = Math.min(cam.displayWidth, cam.displayHeight);
  ctx.drawImage(
    cam,
    (cam.displayWidth - side) / 2,
    (cam.displayHeight - side) / 2,
    side,
    side,
    left,
    top,
    size,
    size,
  );
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(3, size / 50);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

function drawClock(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): void {
  const text = new Date().toLocaleString();
  const fontSize = Math.max(14, Math.round(w / 100));
  ctx.font = `${fontSize}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  const pad = fontSize * 0.5;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.fillRect(w - tw - pad * 3, h - fontSize - pad * 2, tw + pad * 2, fontSize + pad * 1.4);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, w - pad * 2, h - pad);
}
