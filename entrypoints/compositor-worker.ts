/**
 * Compositing worker: draws each display VideoFrame onto an OffscreenCanvas,
 * overlays the timestamp, and emits composed frames.
 * Runs in a worker because the recorder tab is usually hidden while the user
 * demos their app — page rAF/timers are throttled there, workers are not.
 */

interface InitMessage {
  readable: ReadableStream<VideoFrame>;
  writable: WritableStream<VideoFrame>;
  timestamp: boolean;
}

let stopped = false;

export default defineUnlistedScript(() => {
  self.addEventListener('message', (event) => {
    const data = (event as MessageEvent).data;
    if (data?.type === 'stop') {
      stopped = true;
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
