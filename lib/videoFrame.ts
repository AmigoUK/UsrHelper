import { putCapture, deleteCapture } from './captureStore';
import { validImageSize } from './imageImport';
import { formatElapsed } from './recordingState';

export function frameTime(seconds: number) {
  const ms = Math.round(seconds * 1000);
  return formatElapsed(ms) + '.' + String(ms % 1000).padStart(3, '0');
}

export async function editFrame(video: HTMLVideoElement, includeTime: boolean) {
  const { videoWidth: width, videoHeight: height, currentTime } = video;
  if (!video.paused || video.seeking || video.readyState < 2 || !validImageSize(width, height)) {
    throw Error('Frame unavailable');
  }
  // Sample before yielding. Never transfer the media URL or the recording report.
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')!.drawImage(video, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const id = crypto.randomUUID();
  await putCapture({
    id, blob, mode: 'import', frame: { caption: includeTime ? frameTime(currentTime) : '' },
    pageTitle: '', pageUrl: '', capturedAt: new Date().toISOString(), devicePixelRatio: 1,
    clickPath: [], consoleErrors: [],
  });
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('/editor.html?id=' + id) });
  } catch (error) {
    await deleteCapture(id);
    throw error;
  }
}
