import { loadLanguage, translate } from '@/lib/i18n';

const video = document.getElementById('cam') as HTMLVideoElement;
const msg = document.getElementById('msg') as HTMLDivElement;

function reportFailure(): void {
  void chrome.runtime.sendMessage({ type: 'camera:failed' }).catch(() => {});
}

function showUnavailable(): void {
  msg.textContent = translate('camera.unavailable');
  msg.style.display = 'flex';
  setTimeout(reportFailure, 4000);
}

/** The camera opens only inside the tab that currently hosts a recording's bubble. */
async function mayStart(): Promise<boolean> {
  try {
    return (await chrome.runtime.sendMessage({ type: 'camera:mayStart' })) === true;
  } catch {
    return false;
  }
}

async function start(): Promise<void> {
  await loadLanguage();
  if (!(await mayStart())) {
    reportFailure(); // removes the frame if it was shown by a stale request
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
    });
    video.srcObject = stream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        video.srcObject = null;
        showUnavailable();
      });
    }
  } catch {
    showUnavailable();
  }
}

void start();
